import prisma from '@/lib/prisma';
import { executeWithFallback } from '@/lib/ai/provider-manager';
import { posterDesignSchema, posterEditSchema, posterThemeSchema } from '@/lib/ai/schemas';
import { getVariationContext } from '@/lib/ai/variation-engine';
import { composePoster } from '@/lib/poster/composer/index.js';

function extractJsonObject(rawText) {
  const trimmed = (rawText || '').trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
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
      // Support flat update objects where AI placed changes at top-level next to id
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
}) {
  const assetList = (assets || []).map((a) => ({
    assetKey: a.id,
    assetType: a.assetType,
    fileName: a.fileName,
    aspectRatio: a.width && a.height ? Number((a.width / a.height).toFixed(2)) : 1,
  }));

  if (branding?.officialLogoUrl) {
    assetList.push({
      assetKey: 'official_college_logo',
      assetType: 'COLLEGE_LOGO',
      fileName: 'official-college-logo',
      aspectRatio: 1,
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

  const systemPrompt = `You are a senior institutional graphic designer for RIXA Poster Studio.
Your job is to output a single valid JSON object describing a fully editable, layered poster composition sized exactly ${dimensions.width}x${dimensions.height} px.

STRICT RULES:
1. Return ONLY valid JSON matching the exact schema. No markdown, no commentary.
2. NEVER invent, fabricate, or guess factual information (names, register numbers, company names, salary packages, dates, venues, event titles, awards) that was not supplied in posterDetails.
3. If an optional field is absent, omit it cleanly. If a core visual photo/logo was not uploaded, either omit it or place a labeled editable placeholder shape/text rather than inventing an image URL.
4. For any "image" element, its "assetKey" MUST exactly match one of the provided "assetKey" values in availableAssets (or "official_college_logo" / "department_logo" if present in availableAssets). NEVER generate URLs or replace a person's uploaded photo.
5. Respect visual hierarchy, safe margins (at least 36px from edges), zero overlapping text elements, high contrast between text and background, and crisp institutional alignment.
6. Order "elements" strictly back-to-front (background shapes first, cards/accents next, photos/logos next, text & badges on top).
7. Supported element types: "rect", "circle", "triangle", "line", "textbox", "image".
8. Supported fonts: "Plus Jakarta Sans", "Inter", "Montserrat", "Playfair Display", "Space Grotesk", "Poppins".
9. Minimize visual repetition: follow the variation engine recommendations and actively avoid repeating the recent designs listed.`;

  const userPrompt = JSON.stringify(
    {
      canvas: {
        width: dimensions.width,
        height: dimensions.height,
        orientation: dimensions.orientation,
        preset: dimensions.preset,
      },
      institutionBranding: {
        institutionName: branding?.institutionName || 'RIXA Group of Institutions',
        collegeHeader: branding?.collegeHeader || school.name,
        collegeFooter: branding?.collegeFooter || 'RIXA Poster Studio',
        brandColors: {
          rixaBlue: branding?.primaryColor || '#159BD0',
          rixaOrange: branding?.secondaryColor || '#F36C21',
          rixaGreen: branding?.accentColor || '#8DBB2B',
        },
        contactLine: [branding?.website, branding?.contactEmail, branding?.contactPhone]
          .filter(Boolean)
          .join(' • '),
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
      designPreferences: {
        style: preferences?.style || 'Modern',
        colorDirection: preferences?.colorDirection || 'RIXA Signature',
        additionalNotes: preferences?.notes || '',
      },
      previousDesignInstructions: previousInstructions || null,
      variationGuidance: {
        recommendedLayoutArchetype: variation.recommendedArchetype,
        recommendedPalette: variation.recommendedPalette,
        recommendedTypography: variation.recommendedTypography,
        recentDesignsToAvoidRepeating: variation.recentHistorySummary,
      },
      requiredOutputSchemaExample: {
        layoutArchetype: 'editorial_split',
        imagePlacement: 'right_card',
        backgroundStyle: 'clean_light',
        decorativeStyle: 'minimal_lines',
        colorPalette: {
          background: '#FFFFFF',
          surface: '#F7F9FB',
          primary: '#159BD0',
          secondary: '#20242A',
          accent: '#F36C21',
          textPrimary: '#20242A',
          textSecondary: '#707780',
        },
        typography: {
          headingFont: 'Plus Jakarta Sans',
          bodyFont: 'Inter',
        },
        metadata: {
          headline: 'Main poster headline',
          subheadline: 'Supporting subtitle',
          summary: 'Brief design rationale',
        },
        elements: [
          {
            id: 'bg_accent_bar',
            type: 'rect',
            role: 'header_band',
            left: 0,
            top: 0,
            width: dimensions.width,
            height: 140,
            fill: '#159BD0',
            rx: 0,
            ry: 0,
          },
          {
            id: 'headline_text',
            type: 'textbox',
            role: 'headline',
            left: 48,
            top: 190,
            width: 440,
            height: 120,
            text: 'CONGRATULATIONS',
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 44,
            fontWeight: '800',
            fill: '#20242A',
            textAlign: 'left',
            lineHeight: 1.15,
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
  });

  const aiResult = await executeWithFallback({
    systemPrompt,
    userPrompt,
    temperature: 0.72,
    preferredProvider,
  });

  let parsedDesign = null;
  let validationError = null;

  try {
    const rawObj = extractJsonObject(aiResult.rawText);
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
    });

    const retryObj = extractJsonObject(retryResult.rawText);
    const retryCheck = posterDesignSchema.safeParse(retryObj);
    if (!retryCheck.success) {
      const msg = retryCheck.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`AI generated an invalid poster layout structure (${msg}).`);
    }
    parsedDesign = retryCheck.data;
  }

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
       // only if user asks to add a new decorative shape, badge, background pattern, or text element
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
 * Asks the model for creative art direction (palette, layoutVariant, motif, dynamic badgeText, short tagline).
 * Layout, text, logos and photos are placed by the deterministic composer, so facts can never be altered by the model.
 * Returns null when no provider is configured or the output is invalid.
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
    colorDirection: preferences?.colorDirection || 'auto',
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
