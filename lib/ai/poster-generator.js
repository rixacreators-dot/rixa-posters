import prisma from '@/lib/prisma';
import { executeWithFallback } from '@/lib/ai/provider-manager';
import { posterDesignSchema, posterEditSchema, posterThemeSchema } from '@/lib/ai/schemas';
import { getVariationContext } from '@/lib/ai/variation-engine';
import { generateAndStorePosterBackground } from '@/lib/ai/background-generator';
import { composePoster } from '@/lib/poster/composer/index.js';
import { resolveBrandingWithDefaults } from '@/lib/poster/branding-defaults';

function extractJsonObject(rawText) {
  const trimmed = (rawText || '').trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

function normalizeCandidateDesign(rawObj, { variation, purpose, details } = {}) {
  const unwrapped =
    rawObj?.poster ||
    rawObj?.design ||
    rawObj?.posterDesign ||
    rawObj;
  if (!unwrapped || typeof unwrapped !== 'object') return unwrapped;
  const out = { ...unwrapped };

  const arch = variation?.recommendedArchetype;
  const pal = variation?.recommendedPalette;
  const typo = variation?.recommendedTypography;

  if (!out.layoutArchetype && arch?.id) out.layoutArchetype = arch.id;
  if (!out.imagePlacement && arch?.imagePlacement) out.imagePlacement = arch.imagePlacement;
  if (!out.backgroundStyle && arch?.backgroundStyle) out.backgroundStyle = arch.backgroundStyle;
  if (!out.decorativeStyle && arch?.decorativeStyle) out.decorativeStyle = arch.decorativeStyle;
  if (!out.colorPalette && pal) {
    out.colorPalette = {
      background: pal.background,
      surface: pal.surface,
      primary: pal.primary,
      secondary: pal.secondary,
      accent: pal.accent,
      textPrimary: pal.textPrimary,
      textSecondary: pal.textSecondary,
    };
  }
  if (!out.typography && typo) {
    out.typography = {
      headingFont: typo.headingFont,
      bodyFont: typo.bodyFont,
    };
  }
  if (!out.metadata) {
    out.metadata = {
      headline:
        details?.eventName ||
        details?.mainHeading ||
        details?.studentName ||
        details?.facultyName ||
        details?.teamName ||
        purpose?.name ||
        'Institutional Poster',
      subheadline: purpose?.name || '',
      summary: `AI generated ${out.layoutArchetype || 'custom'} composition`,
    };
  }

  const TYPE_ALIASES = {
    text: 'textbox',
    'i-text': 'textbox',
    heading: 'textbox',
    label: 'textbox',
    rectangle: 'rect',
    rounded_rect: 'rect',
    card: 'rect',
    badge: 'rect',
    ribbon: 'rect',
    pill: 'rect',
    ellipse: 'circle',
    dot: 'circle',
    svg: 'path',
    wave: 'path',
    swoosh: 'path',
    curve: 'path',
  };

  if (Array.isArray(out.elements)) {
    out.elements = out.elements
      .filter((el) => el && typeof el === 'object')
      .slice(0, 75)
      .map((el, idx) => {
        const rawType = String(el.type || 'rect').toLowerCase().trim();
        let mappedType = TYPE_ALIASES[rawType] || rawType;
        if (!['rect', 'circle', 'triangle', 'line', 'path', 'textbox', 'image'].includes(mappedType)) {
          if (el.assetKey) mappedType = 'image';
          else if (el.path) mappedType = 'path';
          else if (el.text) mappedType = 'textbox';
          else mappedType = 'rect';
        }
        const leftVal = el.left ?? el.x ?? 0;
        const topVal = el.top ?? el.y ?? 0;
        const widthVal = el.width ?? el.w;
        const heightVal = el.height ?? el.h;
        return {
          ...el,
          id: el.id || `el_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          type: mappedType,
          role: el.role || 'element',
          left: Number.isFinite(Number(leftVal)) ? Number(leftVal) : 0,
          top: Number.isFinite(Number(topVal)) ? Number(topVal) : 0,
          width: widthVal !== undefined ? Math.max(2, Math.min(4000, Number(widthVal) || 100)) : undefined,
          height: heightVal !== undefined ? Math.max(2, Math.min(4000, Number(heightVal) || 100)) : undefined,
          fontSize: el.fontSize !== undefined ? Math.max(8, Math.min(200, Number(el.fontSize) || 24)) : undefined,
          fill: el.fill ?? el.color ?? '#159BD0',
          stroke: el.stroke ?? el.strokeColor ?? '',
        };
      });
  }
  return out;
}

function normalizeEditCandidate(rawObj) {
  const obj = rawObj?.patch && typeof rawObj.patch === 'object' ? rawObj.patch : rawObj;
  if (!obj || typeof obj !== 'object') return obj;
  const normalized = { ...obj };
  if (!normalized.backgroundColor && typeof normalized.background === 'string') {
    normalized.backgroundColor = normalized.background;
  }
  if (!normalized.summary) {
    normalized.summary = 'Applied AI poster adjustments';
  }
  if (Array.isArray(normalized.updates)) {
    normalized.updates = normalized.updates.map((u) => {
      if (!u || typeof u !== 'object') return u;
      if (!u.changes && u.id) {
        const { id, ...rest } = u;
        return { id, changes: rest };
      }
      return u;
    });
  }
  if (Array.isArray(normalized.additions)) {
    normalized.additions = normalized.additions.map((item, idx) => {
      if (!item || typeof item !== 'object') return item;
      return {
        ...item,
        id: item.id || `ai_add_${Date.now()}_${idx}`,
        type: item.type ? String(item.type).toLowerCase() : 'rect',
        role: item.role || 'decorative',
        left: item.left ?? 0,
        top: item.top ?? 0,
      };
    });
  }
  return normalized;
}

/**
 * Guarantees every AI-generated poster preserves the official RGU header banner,
 * every user-uploaded asset, and safe canvas text boundaries.
 */
export function ensureEssentialPosterElements({
  design,
  dimensions,
  assets = [],
  branding = null,
  backdropUrl = null,
}) {
  const W = Number(dimensions?.width) || 794;
  const H = Number(dimensions?.height) || 1123;
  const resolvedBranding = resolveBrandingWithDefaults(branding);
  const elements = Array.isArray(design?.elements) ? [...design.elements] : [];

  // 1. Clamp textboxes safely inside canvas bounds so copy never overflows off edges
  for (const el of elements) {
    if (el.type === 'textbox') {
      if (el.left < 16) el.left = 16;
      if (el.left > W - 80) el.left = Math.max(16, W - 240);
      const maxWidth = Math.max(80, W - el.left - 16);
      if ((el.width || 0) > maxWidth) {
        el.width = maxWidth;
      }
      if (el.top < 0) el.top = 12;
      if (el.top > H - 28) el.top = H - 36;
    }

    // Upgrade cutout PNG person photos so transparent silhouettes blend seamlessly without boxy borders
    if (el.type === 'image' && el.assetKey) {
      const matched = (assets || []).find((a) => a?.id === el.assetKey);
      const isPersonCutout =
        matched &&
        ['STUDENT_PHOTO', 'STAFF_PHOTO', 'GROUP_PHOTO'].includes(matched.assetType) &&
        matched.mimeType === 'image/png';
      if (isPersonCutout) {
        el.clipShape = 'none';
        el.imageFit = 'contain';
        el.shadow = el.shadow || {
          color: 'rgba(15, 23, 42, 0.25)',
          blur: 28,
          offsetX: 0,
          offsetY: 10,
        };
      }
    }
  }

  // 1b. Attach AI-generated full-bleed subject-matched background layer cleanly at back when present
  if (backdropUrl && !elements.some((el) => el.assetKey === 'ai_generated_backdrop')) {
    const aiBackdrop = {
      id: 'canvas_ai_backdrop',
      type: 'image',
      role: 'background_image',
      assetKey: 'ai_generated_backdrop',
      imageFit: 'cover',
      clipShape: 'none',
      left: 0,
      top: 0,
      width: W,
      height: H,
      opacity: 0.94,
    };
    const insertAt = elements[0]?.id === 'canvas_gradient_bg' ? 1 : 0;
    elements.splice(insertAt, 0, aiBackdrop);
  }

  // 2. Ensure the official institutional header banner (official_college_logo) is present & readable at top
  const hasHeaderImg = elements.some(
    (el) => el.type === 'image' && el.assetKey === 'official_college_logo'
  );
  if (!hasHeaderImg && resolvedBranding.officialLogoUrl) {
    const headerHeight = Math.round(Math.min(104, Math.max(78, H * 0.088)));
    // Shift non-background top items slightly if they sit inside the top header strip
    const overlapsHeader = elements.some(
      (el) =>
        el.role !== 'background' &&
        el.type !== 'rect' &&
        (el.top || 0) < headerHeight + 8
    );
    if (overlapsHeader) {
      for (const el of elements) {
        if (el.role !== 'background' && el.id !== 'canvas_gradient_bg') {
          el.top = Math.min(H - 60, (el.top || 0) + headerHeight * 0.45);
        }
      }
    }

    const headerBg = {
      id: 'official_header_bg',
      type: 'rect',
      role: 'header_band',
      left: 0,
      top: 0,
      width: W,
      height: headerHeight,
      fill: '#FFFFFF',
      rx: 0,
      ry: 0,
      opacity: 1,
    };
    const headerImg = {
      id: 'official_header_banner',
      type: 'image',
      role: 'institution_header',
      assetKey: 'official_college_logo',
      imageFit: 'contain',
      clipShape: 'none',
      left: 24,
      top: 8,
      width: W - 48,
      height: headerHeight - 16,
      opacity: 1,
    };

    // Place header right after any full-canvas background rect/paths
    let insertIdx = 0;
    while (
      insertIdx < elements.length &&
      (elements[insertIdx].role === 'background' || elements[insertIdx].id === 'canvas_gradient_bg')
    ) {
      insertIdx += 1;
    }
    elements.splice(insertIdx, 0, headerBg, headerImg);
  }

  // 3. Guarantee every uploaded user asset was placed on the canvas
  const usedKeys = new Set(
    elements.filter((el) => el.type === 'image' && el.assetKey).map((el) => el.assetKey)
  );
  const missingAssets = (assets || []).filter((a) => a?.id && !usedKeys.has(a.id));

  missingAssets.forEach((asset, idx) => {
    if (asset.assetType === 'BACKGROUND') {
      elements.unshift({
        id: `uploaded_bg_${idx}`,
        type: 'image',
        role: 'background_image',
        assetKey: asset.id,
        imageFit: 'cover',
        clipShape: 'none',
        left: 0,
        top: 0,
        width: W,
        height: H,
        opacity: 0.22,
      });
      return;
    }

    const isLogoOrSig = ['COMPANY_LOGO', 'COLLEGE_LOGO', 'DEPARTMENT_LOGO', 'SIGNATURE'].includes(
      asset.assetType
    );
    const isCutoutPerson =
      ['STUDENT_PHOTO', 'STAFF_PHOTO', 'GROUP_PHOTO'].includes(asset.assetType) &&
      asset.mimeType === 'image/png';
    const w = isLogoOrSig ? Math.round(W * 0.2) : Math.round(W * 0.4);
    const h = isLogoOrSig ? Math.round(W * 0.1) : Math.round(H * 0.42);
    const left = isLogoOrSig ? Math.round(W - w - 36 - idx * 24) : Math.round(W * 0.06);
    const top = isLogoOrSig ? Math.round(H - 135) : Math.round(H * 0.28);

    elements.push({
      id: `uploaded_asset_${asset.assetType.toLowerCase()}_${idx}`,
      type: 'image',
      role: asset.assetType.toLowerCase(),
      assetKey: asset.id,
      imageFit: isLogoOrSig || isCutoutPerson ? 'contain' : 'cover',
      clipShape: isLogoOrSig || isCutoutPerson ? 'none' : 'rounded',
      shadow: isCutoutPerson
        ? { color: 'rgba(15, 23, 42, 0.25)', blur: 28, offsetX: 0, offsetY: 10 }
        : undefined,
      left,
      top,
      width: w,
      height: h,
      opacity: 1,
    });
  });

  return {
    ...design,
    elements: elements.slice(0, 75),
  };
}

function buildGenerationPrompts({
  school,
  department,
  audience,
  purpose,
  details,
  assets,
  branding,
  dimensions,
  preferences,
  variation,
  previousInstructions,
  hasAiBackdrop = false,
  hasReferenceImage = false,
}) {
  const resolvedBranding = resolveBrandingWithDefaults(branding);
  const assetList = (assets || []).map((a) => ({
    assetKey: a.id,
    assetType: a.assetType,
    fileName: a.fileName,
    isCutoutPng:
      a.mimeType === 'image/png' &&
      ['STUDENT_PHOTO', 'STAFF_PHOTO', 'GROUP_PHOTO'].includes(a.assetType),
    aspectRatio: a.width && a.height ? Number((a.width / a.height).toFixed(2)) : 1,
  }));

  if (resolvedBranding.officialLogoUrl) {
    assetList.push({
      assetKey: 'official_college_logo',
      assetType: 'OFFICIAL_HEADER_BANNER',
      fileName: 'rgu-official-header-banner.png',
      aspectRatio: 5.02,
      note: 'Wide horizontal institutional header banner (RATHINAM + RGU + NAAC GRADE A++). MUST be placed cleanly at the top inside a white header strip.',
    });
  }
  if (department?.logoUrl) {
    assetList.push({
      assetKey: 'department_logo',
      assetType: 'DEPARTMENT_LOGO',
      fileName: 'department-logo',
      aspectRatio: 1,
    });
  }

  const W = dimensions.width;
  const H = dimensions.height;
  const arch = variation.recommendedArchetype;
  const pal = variation.recommendedPalette;
  const typo = variation.recommendedTypography;

  const systemPrompt = `You are a Principal Creative Director designing publication-grade, print-ready institutional posters for Rathinam Global University (RGU) / RIXA Poster Studio.
Output ONE valid JSON object representing a complete multi-layered, 100% editable poster canvas sized exactly ${W}x${H} px.

VISUAL QUALITY BAR (REFERENCE POSTERS):
Your layouts must rival agency-crafted university posters — NEVER plain stacked rectangles! Use dynamic compositions:
- Rich linear gradients on backgrounds, banner ribbons, badges, and footer swooshes using {"type":"linear","direction":"diagonal","colors":["#hex1","#hex2"]}
- Sweeping curved SVG "path" layers (waves, diagonal corner polygons, fluid backdrop curves, bottom swooshes) with local path coordinates starting near (0,0) and bounded inside (width, height)
- Tilted banner ribbons & parallelogram badges using small angles (e.g. angle: -2 or 2 or -3) with high-contrast bold uppercase text on top
- Mixed editorial typography: Display heading ("${typo.headingFont}"), clean body ("${typo.bodyFont}"), and optional warm script ("Dancing Script") for invitation/theme lines
- Rounded capsule bars & multi-column structured cards (Date | Time | Venue capsule bar, Coordinator | Convenor | Presided By cards)
- Prominent photo framing with clipShape ("rounded", "circle", or "arch") and subtle shadows

MANDATORY STRUCTURAL RULES:
1. Return ONLY raw valid JSON matching posterDesignSchema. No markdown fences or prose.
2. TARGET 18 TO 40 LAYERED ELEMENTS ordered strictly back-to-front (background swooshes/patterns first -> header strip + official header logo -> cards/ribbons -> uploaded photos/logos -> headlines/details/badges -> footer bar & footer text).
3. OFFICIAL HEADER BANNER (ALWAYS REQUIRED): Place a crisp white top strip rect {type:"rect", left:0, top:0, width:${W}, height:92, fill:"#FFFFFF"} and inside it place {type:"image", assetKey:"official_college_logo", left:24, top:8, width:${W - 48}, height:76, imageFit:"contain", clipShape:"none"}. Follow directly below (top ~98..148) with "${school.name}" & "${department.name}" in clear hierarchy.
4. USE ALL SUPPLIED FACTS ONLY: Every non-empty value in posterDetails (names, company, package, eventName, theme, date, time, venue, coordinator, convenor, presidedBy, instructions, etc.) MUST appear cleanly on the canvas. NEVER invent names, awards, packages, dates, or venues not provided. If an optional field is absent, omit it cleanly.
5. USE EVERY UPLOADED ASSET: Every entry in availableAssets MUST be placed via {type:"image", assetKey:"..."} — NEVER fabricate image URLs or replace a person's uploaded photograph.
   - CRITICAL FOR TRANSPARENT PERSON CUTOUTS (isCutoutPng: true): The person's background has ALREADY been removed into a crisp transparent PNG! Place them prominently (e.g. left spotlight hero ~340x430 or right hero) with imageFit:"contain", clipShape:"none" (DO NOT put a solid white box or clip inside a tiny square!), and soft depth shadow so they blend seamlessly over curves & backgrounds like the reference achievement posters!
   - If no person photo is provided, build bold typographic & geometric poster art instead of empty broken boxes.
${hasAiBackdrop ? '   - A full-bleed AI-generated text-free backdrop artwork layer (canvas_ai_backdrop) will sit behind your elements; keep backgrounds slightly translucent (opacity 0.85-0.92) or crisp high-contrast card surfaces behind small body copy so readability stays 10/10.' : ''}
${hasReferenceImage ? '   - A user Reference Image is attached visually; absorb its artistic mood, palette energy, and visual balance while NEVER copying text or foreign logos from it.' : ''}
6. HIGH CONTRAST & NO OVERLAP: Ensure strong contrast between every textbox's fill color and the background/card behind it (#FFFFFF on dark ribbons/backgrounds; dark ink on light cards). Never overlap two textboxes at the same Y zone. Keep all textboxes >=20px from left/right canvas edges and size each textbox width generously so multi-word headings wrap cleanly inside cards.
7. FOOTER BAR: End near y=${H - 54} with a rich full-width footer band + crisp single-line institutional footer text ("${resolvedBranding.collegeFooter}").
8. ANTI-REPETITION MANDATE: You MUST strictly build the assigned layoutArchetype ("${arch.id}") and palette ("${pal.name}") below — NEVER repeat the pale blue blob + center arch layout or any archetype listed in recentDesignsToAvoidRepeating.`;

  const userPrompt = JSON.stringify(
    {
      canvas: {
        width: W,
        height: H,
        orientation: dimensions.orientation,
        preset: dimensions.preset,
      },
      assignedCreativeDirection: {
        layoutArchetype: arch.id,
        archetypeName: arch.label,
        archetypeBlueprint: arch.guidance,
        imagePlacement: arch.imagePlacement,
        backgroundStyle: arch.backgroundStyle,
        decorativeStyle: arch.decorativeStyle,
        colorPalette: pal,
        typography: typo,
        designStyleRequested: preferences?.style || 'Modern',
        additionalCreativeNotes: preferences?.notes || '',
      },
      institutionBranding: {
        institutionName: resolvedBranding.institutionName,
        collegeHeader: resolvedBranding.collegeHeader,
        collegeFooter: resolvedBranding.collegeFooter,
        address: resolvedBranding.address,
        website: resolvedBranding.website,
      },
      context: {
        schoolName: school.name,
        departmentName: department.name,
        audience: audience.name,
        purpose: purpose.name,
        purposeDescription: purpose.description || '',
      },
      posterDetails: details || {},
      availableAssets: assetList,
      previousDesignInstructions: previousInstructions || null,
      recentDesignsToAvoidRepeating: variation.recentHistorySummary,
      svgPathAndGradientExamples: {
        linearGradientExample: {
          type: 'linear',
          direction: 'diagonal',
          colors: [pal.primary, pal.secondary],
        },
        topWavePathExample: `M 0 0 L ${W} 0 L ${W} 140 Q ${Math.round(W * 0.5)} 220 0 120 Z`,
        bottomWavePathExample: `M 0 60 Q ${Math.round(W * 0.45)} -30 ${W} 50 L ${W} 150 L 0 150 Z`,
        diagonalCornerPathExample: `M 0 0 L ${Math.round(W * 0.45)} 0 L 0 ${Math.round(H * 0.24)} Z`,
      },
      requiredOutputStructureExample: {
        layoutArchetype: arch.id,
        imagePlacement: arch.imagePlacement,
        backgroundStyle: arch.backgroundStyle,
        decorativeStyle: arch.decorativeStyle,
        backgroundFill: pal.backgroundFill || pal.background,
        colorPalette: {
          background: pal.background,
          surface: pal.surface,
          primary: pal.primary,
          secondary: pal.secondary,
          accent: pal.accent,
          textPrimary: pal.textPrimary,
          textSecondary: pal.textSecondary,
        },
        typography: {
          headingFont: typo.headingFont,
          bodyFont: typo.bodyFont,
        },
        metadata: {
          headline: 'Main display title',
          subheadline: 'Department or ribbon subtitle',
          summary: 'Short rationale for layout choices',
        },
        elements: [
          {
            id: 'header_bg',
            type: 'rect',
            role: 'header_band',
            left: 0,
            top: 0,
            width: W,
            height: 92,
            fill: '#FFFFFF',
          },
          {
            id: 'official_header_banner',
            type: 'image',
            role: 'institution_header',
            left: 24,
            top: 8,
            width: W - 48,
            height: 76,
            assetKey: 'official_college_logo',
            imageFit: 'contain',
            clipShape: 'none',
          },
          {
            id: 'top_wave',
            type: 'path',
            role: 'decorative_wave',
            left: 0,
            top: 92,
            width: W,
            height: 160,
            path: `M 0 0 L ${W} 0 L ${W} 110 Q ${Math.round(W * 0.5)} 175 0 95 Z`,
            fill: { type: 'linear', direction: 'diagonal', colors: [pal.primary, pal.secondary] },
            opacity: 0.9,
          },
          {
            id: 'main_headline',
            type: 'textbox',
            role: 'headline',
            left: 48,
            top: 260,
            width: W - 96,
            height: 110,
            text: 'EVENT OR ACHIEVEMENT TITLE',
            fontFamily: typo.headingFont,
            fontSize: 48,
            fontWeight: '800',
            fill: pal.textPrimary,
            textAlign: 'center',
            lineHeight: 1.12,
          },
        ],
      },
    },
    null,
    2
  );

  return { systemPrompt, userPrompt };
}

export async function generatePosterDesign({
  school,
  department,
  audience,
  purpose,
  details,
  assets,
  branding,
  dimensions,
  preferences,
  previousInstructions = null,
  regenerateSeed = 0,
  preferredProvider = null,
  referenceImageUrl = null,
  generateAiBackground = true,
  existingBackdrop = null,
  userId = null,
}) {
  const variation = await getVariationContext({
    schoolId: school.id,
    departmentId: department.id,
    audienceSlug: audience.slug,
    purposeSlug: purpose.slug,
    preferredStyle: preferences?.style,
    preferredColorDirection: preferences?.colorDirection,
    regenerateSeed,
  });

  const { systemPrompt, userPrompt } = buildGenerationPrompts({
    school,
    department,
    audience,
    purpose,
    details,
    assets,
    branding,
    dimensions,
    preferences,
    variation,
    previousInstructions,
    hasAiBackdrop: Boolean(generateAiBackground || existingBackdrop?.secureUrl),
    hasReferenceImage: Boolean(referenceImageUrl),
  });

  const layoutPromise = executeWithFallback({
    systemPrompt,
    userPrompt,
    imageUrls: referenceImageUrl ? [referenceImageUrl] : [],
    temperature: 0.78,
    preferredProvider,
    timeoutMs: 34000,
  });

  const backgroundPromise = existingBackdrop
    ? Promise.resolve(existingBackdrop)
    : generateAiBackground
    ? generateAndStorePosterBackground({
        purpose,
        audience,
        details,
        style: preferences?.style,
        archetype: variation.recommendedArchetype,
        palette: variation.recommendedPalette,
        dimensions,
        referenceAssetUrl: referenceImageUrl,
        instruction: preferences?.notes || '',
        preferredProvider,
        userId,
      })
    : Promise.resolve(null);

  const [aiResult, backgroundResult] = await Promise.all([layoutPromise, backgroundPromise]);

  let parsedDesign = null;
  let validationError = null;

  try {
    const rawObj = normalizeCandidateDesign(extractJsonObject(aiResult.rawText), {
      variation,
      purpose,
      details,
    });
    const check = posterDesignSchema.safeParse(rawObj);
    if (check.success) {
      parsedDesign = check.data;
    } else {
      validationError = check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    }
  } catch (err) {
    validationError = err.message;
  }

  // Structured correction pass if AI returned invalid JSON or failed Zod schema
  if (!parsedDesign) {
    const correctionPrompt = `Your previous JSON response failed schema validation with error: ${validationError}.
Return ONLY a valid corrected JSON object matching posterDesignSchema with all required fields (layoutArchetype, imagePlacement, backgroundStyle, decorativeStyle, colorPalette, typography, metadata, elements).
Previous output snippet: ${String(aiResult.rawText || '').slice(0, 2500)}`;

    const retryResult = await executeWithFallback({
      systemPrompt,
      userPrompt: correctionPrompt,
      temperature: 0.2,
      preferredProvider: aiResult.provider,
      timeoutMs: 22000,
    });

    const retryObj = normalizeCandidateDesign(extractJsonObject(retryResult.rawText), {
      variation,
      purpose,
      details,
    });
    const retryCheck = posterDesignSchema.safeParse(retryObj);
    if (!retryCheck.success) {
      const msg = retryCheck.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`AI generated an invalid poster layout structure (${msg}).`);
    }
    parsedDesign = retryCheck.data;
  }

  // Enforce official header banner, transparent person cutouts, AI backdrop, and safe margins
  parsedDesign = ensureEssentialPosterElements({
    design: parsedDesign,
    dimensions,
    assets,
    branding,
    backdropUrl: backgroundResult?.secureUrl || null,
  });

  // Record design history for anti-repetition tracking
  await prisma.designHistory
    .create({
      data: {
        schoolId: school.id,
        departmentId: department.id,
        audienceSlug: audience.slug,
        purposeSlug: purpose.slug,
        layoutArchetype: parsedDesign.layoutArchetype,
        colorPalette: parsedDesign.colorPalette,
        typographyCombo: parsedDesign.typography,
        imagePlacement: parsedDesign.imagePlacement,
        backgroundStyle: parsedDesign.backgroundStyle,
        decorativeStyle: parsedDesign.decorativeStyle,
        variationScore: variation.variationScore,
        aiProvider: aiResult.provider,
      },
    })
    .catch(() => {});

  return {
    design: parsedDesign,
    provider: aiResult.provider,
    model: aiResult.model,
    fallbackUsed: aiResult.fallbackUsed,
    variationScore: variation.variationScore,
    backgroundResult,
  };
}

export async function editPosterWithAi({
  instruction,
  canvasSummary,
  dimensions,
  branding,
  preferredProvider = null,
}) {
  const systemPrompt = `You are an expert Canva-like poster design assistant for RIXA Poster Studio.
The user wants to modify an EXISTING poster on a ${dimensions.width}x${dimensions.height} canvas.

CRITICAL RULES:
1. NEVER regenerate the entire poster. Modify ONLY the elements relevant to the user's instruction.
2. Preserve all existing text content, uploaded photographs, logos, and manual user modifications unless explicitly asked to change them.
3. Return ONLY valid JSON matching posterEditSchema:
   {
     "summary": "short human summary of what changed",
     "backgroundColor": "#hex (only include if background color should change)",
     "updates": [
       { "id": "existing_element_id", "changes": { "left": ..., "top": ..., "fill": ..., "fontSize": ..., ... } }
     ],
     "additions": [
       // only if user asks to add a new decorative shape, badge, path, or text element
     ],
     "deletions": [] // array of existing element ids ONLY if user asks to remove something
   }
4. Every element id in "updates" and "deletions" MUST match an id from the provided elements list.
5. Never invent personal names, logos, or factual details.`;

  const userPrompt = JSON.stringify(
    {
      instruction,
      canvas: {
        width: dimensions.width,
        height: dimensions.height,
        backgroundColor: canvasSummary.backgroundColor,
      },
      rixaBrandColors: {
        blue: branding?.primaryColor || '#159BD0',
        orange: branding?.secondaryColor || '#F36C21',
        green: branding?.accentColor || '#8DBB2B',
      },
      elements: canvasSummary.elements,
    },
    null,
    2
  );

  const aiResult = await executeWithFallback({
    systemPrompt,
    userPrompt,
    temperature: 0.35,
    preferredProvider,
    timeoutMs: 18000,
  });

  let parsedPatch = null;
  let validationError = null;

  try {
    const rawObj = normalizeEditCandidate(extractJsonObject(aiResult.rawText));
    const check = posterEditSchema.safeParse(rawObj);
    if (check.success) {
      parsedPatch = check.data;
    } else {
      validationError = check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    }
  } catch (err) {
    validationError = err.message;
  }

  if (!parsedPatch) {
    const retryResult = await executeWithFallback({
      systemPrompt,
      userPrompt: `Fix JSON schema validation error (${validationError}) and return valid posterEditSchema JSON.\nOriginal instruction: ${instruction}`,
      temperature: 0.15,
      preferredProvider: aiResult.provider,
      timeoutMs: 15000,
    });
    const retryObj = normalizeEditCandidate(extractJsonObject(retryResult.rawText));
    const retryCheck = posterEditSchema.safeParse(retryObj);
    if (!retryCheck.success) {
      const msg = retryCheck.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`AI edit response could not be validated (${msg}). Your existing poster was preserved.`);
    }
    parsedPatch = retryCheck.data;
  }

  return {
    patch: parsedPatch,
    provider: aiResult.provider,
    model: aiResult.model,
    fallbackUsed: aiResult.fallbackUsed,
  };
}

/**
 * Legacy helper retained only for explicit POSTER_COMPOSER=deterministic override.
 */
export async function generateThemeAndCopy({
  school,
  department,
  audience,
  purpose,
  details,
  branding,
  dimensions,
  preferences,
  variation,
  preferredProvider = null,
}) {
  const systemPrompt = `You are a creative art director for Rixa Posters (an institutional college design studio).
Return ONLY valid JSON:
{
  "primary": "#hex",
  "secondary": "#hex",
  "accent": "#hex",
  "highlight": "#hex",
  "ink": "#hex (high-contrast text color against canvas)",
  "motif": "corporate|heritage|campus|celebration",
  "layoutVariant": "arch_spotlight|editorial_split|cinematic_hero|bold_diagonal|swiss_minimal|festive_ribbon",
  "decorativeDensity": "minimal|balanced|rich",
  "badgeText": "<=28 chars uppercase ribbon label matching the purpose, e.g. CAREER MILESTONE or TECH SUMMIT",
  "tagline": "<=65 chars optional uplifting tagline",
  "support": ""
}
RULES:
1. All colours must be 6-digit hex codes starting with # and strongly coordinated with RIXA brand palette and the requested design style.
2. Match layoutVariant to style: Cinematic -> cinematic_hero; Minimal -> swiss_minimal; Creative -> bold_diagonal; Festive -> festive_ribbon; Corporate/Professional -> editorial_split; Academic/Modern -> arch_spotlight or editorial_split. If landscape orientation, prefer editorial_split.
3. NEVER include personal names, company names, packages, dates, or factual claims in badgeText or tagline. Keep them inspirational and generic.`;

  const userPrompt = JSON.stringify({
    brandColors: {
      primary: branding?.primaryColor || '#159BD0',
      secondary: branding?.secondaryColor || '#F36C21',
      accent: branding?.accentColor || '#8DBB2B',
    },
    school: school?.name,
    department: department?.name,
    purpose: purpose.name,
    audience: audience.name,
    orientation: dimensions?.orientation || 'portrait',
    style: preferences?.style || 'Modern',
    creativeNotes: preferences?.notes || '',
    avoidRepeating: variation?.avoidArchetypes || [],
    topicHint: details?.eventName || details?.competitionName || details?.companyName || '',
  });
  try {
    const res = await executeWithFallback({
      systemPrompt,
      userPrompt,
      temperature: 0.7,
      preferredProvider,
    });
    const check = posterThemeSchema.safeParse(extractJsonObject(res.rawText));
    return check.success ? { theme: check.data, provider: res.provider, model: res.model, fallbackUsed: res.fallbackUsed } : null;
  } catch {
    return null;
  }
}

export async function composeRichPoster({ school, department, audience, purpose, details, assets, branding, dimensions, preferences, regenerateSeed = 0, preferredProvider = null }) {
  const variation = await getVariationContext({
    schoolId: school.id,
    departmentId: department.id,
    audienceSlug: audience.slug,
    purposeSlug: purpose.slug,
    preferredStyle: preferences?.style,
    preferredColorDirection: preferences?.colorDirection,
    regenerateSeed,
  });
  const ai = await generateThemeAndCopy({
    school,
    department,
    audience,
    purpose,
    details,
    branding,
    dimensions,
    preferences,
    variation,
    preferredProvider,
  });
  const seed = Number(regenerateSeed || 0) + Math.floor((variation.variationScore || 1) * 10);
  const canvasJson = composePoster({
    purpose,
    details,
    assets,
    branding,
    school,
    department,
    dimensions,
    preferences,
    aiTheme: ai?.theme || null,
    seed,
  });
  await prisma.designHistory
    .create({
      data: {
        schoolId: school.id,
        departmentId: department.id,
        audienceSlug: audience.slug,
        purposeSlug: purpose.slug,
        layoutArchetype: canvasJson.meta.layoutArchetype,
        colorPalette: canvasJson.meta.colorPalette,
        typographyCombo: canvasJson.meta.typography,
        imagePlacement: 'arch_center',
        backgroundStyle: 'tinted_gradient_splash',
        decorativeStyle: canvasJson.meta.motif,
        variationScore: variation.variationScore,
        aiProvider: ai?.provider || 'composer',
      },
    })
    .catch(() => {});
  return {
    canvasJson,
    headline: canvasJson.meta.headline,
    provider: ai?.provider || 'composer',
    model: ai?.model || 'deterministic',
    fallbackUsed: ai?.fallbackUsed || false,
    variationScore: variation.variationScore,
  };
}
