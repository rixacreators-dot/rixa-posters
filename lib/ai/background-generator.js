import prisma from '@/lib/prisma';
import { isCloudinaryConfigured, uploadBufferToCloudinary } from '@/lib/cloudinary';
import { executeImageEdit, executeImageGeneration } from '@/lib/ai/image-provider-manager';

function orientationToOpenAISize(orientation = 'portrait') {
  if (orientation === 'landscape') return '1536x1024';
  if (orientation === 'square') return '1024x1024';
  return '1024x1536';
}

function buildBackgroundPrompt({ purpose, audience, details, style, archetype, palette, instruction }) {
  const purposeName = String(purpose?.name || 'Institutional Poster');
  const audienceName = String(audience?.name || '');
  const topic =
    details?.eventName ||
    details?.competitionName ||
    details?.companyName ||
    details?.achievementTitle ||
    details?.mainHeading ||
    purposeName;

  const isDark =
    archetype?.id === 'cosmic_gala_prestige' ||
    palette?.background?.startsWith('#1') ||
    palette?.background?.startsWith('#0');

  let subjectScene =
    'clean luminous institutional poster backdrop with soft studio gradient depth, subtle geometric architectural glow, generous bright open center space';
  if (/sport|archery|athlet|tournament|championship/i.test(`${purposeName} ${topic} ${style}`)) {
    subjectScene =
      'dynamic sports achievement poster backdrop with sweeping purple and amber speed curves in corners, subtle atmospheric stadium bokeh and clean open studio space for foreground athlete portrait and bold typography';
  } else if (/placement|internship|corporate|expo|partner|conclave/i.test(`${purposeName} ${topic} ${style}`)) {
    subjectScene =
      'executive corporate university poster background with crisp studio sky-to-white gradient, subtle architectural glass skyline silhouette along bottom horizon, refined navy and gold corner ribbon curves, generous bright uncluttered canvas area';
  } else if (/hack|tech|ai|quantum|seminar|workshop/i.test(`${purposeName} ${topic} ${style}`)) {
    subjectScene =
      'modern tech innovation poster background with crisp studio lighting, delicate abstract circuit light waves along corners, balanced high-contrast open typography zone';
  } else if (/gala|alumni|fest|award|congrat|anniversary/i.test(`${purposeName} ${topic} ${style}`)) {
    subjectScene = isDark
      ? 'rich royal purple and luminous gold celebration backdrop with soft radial spotlight beams, golden bokeh sparkle near bottom edge, clean uncrowded upper and center stage'
      : 'bright celebratory university studio background with soft radiant radial glow, pastel-and-violet fluid corner waves, clean uncluttered area for portraits and headlines';
  }

  const colorHint = palette
    ? `Coordinate smoothly with primary color ${palette.primary}, secondary ${palette.secondary}, accent ${palette.accent}, background tone ${palette.background}.`
    : '';

  const customHint = instruction ? `Additional creative refinement: ${instruction}.` : '';

  return [
    `Create a publication-grade background artwork layer for a university ${purposeName} poster (${audienceName}).`,
    `Style: ${style || 'Modern'}, ${subjectScene}.`,
    colorHint,
    customHint,
    'Leave a clean white strip across the top ~10% for institutional logo placement.',
    'STRICT CRITICAL RULES: Do NOT draw any text, letters, numbers, words, watermarks, logos, badges, or human faces/people in this image. Background artwork only.',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Generates or restyles a text-free poster background artwork via AI image providers
 * (OpenAI primary -> Gemini fallback) and stores it in Cloudinary.
 * Never fails the caller hard on quota exhaustion: returns a clear warning object instead.
 */
export async function generateAndStorePosterBackground({
  purpose,
  audience,
  details,
  style,
  archetype,
  palette,
  dimensions,
  referenceAssetUrl = null,
  instruction = '',
  preferredProvider = null,
  userId,
}) {
  if (!isCloudinaryConfigured()) {
    return {
      asset: null,
      secureUrl: null,
      warning: 'Cloudinary is not configured; using editable vector gradient backdrop.',
    };
  }

  const size = orientationToOpenAISize(dimensions?.orientation);
  const prompt = buildBackgroundPrompt({
    purpose,
    audience,
    details,
    style,
    archetype,
    palette,
    instruction,
  });

  try {
    let generated;
    if (referenceAssetUrl && /^https?:\/\//i.test(referenceAssetUrl)) {
      const refRes = await fetch(referenceAssetUrl);
      if (refRes.ok) {
        const refBuffer = Buffer.from(await refRes.arrayBuffer());
        const refMime = refRes.headers.get('content-type') || 'image/png';
        generated = await executeImageEdit({
          imageBuffer: refBuffer,
          mimeType: refMime,
          prompt: `${prompt} Adapt the visual mood, lighting, and color harmony from this reference image without copying any text, logos, or faces from it.`,
          size,
          preferredProvider,
        });
      } else {
        generated = await executeImageGeneration({ prompt, size, preferredProvider });
      }
    } else {
      generated = await executeImageGeneration({ prompt, size, preferredProvider });
    }

    const cloud = await uploadBufferToCloudinary({
      buffer: generated.buffer,
      folder: 'rixa-poster-studio/ai-backgrounds',
      format: generated.format || 'png',
      mimeType: generated.mimeType || 'image/png',
    });

    let asset = null;
    if (userId) {
      asset = await prisma.uploadedAsset
        .create({
          data: {
            ownerId: userId,
            assetType: 'BACKGROUND',
            fileName: `ai-bg-${generated.provider}-${Date.now()}.png`,
            mimeType: 'image/png',
            fileSize: generated.buffer.length,
            width: cloud.width || 1024,
            height: cloud.height || 1536,
            cloudinaryPublicId: cloud.public_id,
            url: cloud.url,
            secureUrl: cloud.secure_url,
            isReusableBranding: false,
          },
        })
        .catch(() => null);
    }

    return {
      asset,
      secureUrl: cloud.secure_url,
      provider: generated.provider,
      model: generated.model,
      fallbackUsed: generated.fallbackUsed,
      warning: null,
    };
  } catch (err) {
    return {
      asset: null,
      secureUrl: null,
      provider: null,
      model: null,
      warning: err?.message || 'AI image background unavailable; using editable vector backdrop.',
    };
  }
}
