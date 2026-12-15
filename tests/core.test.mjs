import test from 'node:test';
import assert from 'node:assert/strict';
import { posterDesignSchema, posterEditSchema } from '../lib/ai/schemas.js';
import {
  buildAssetUrlMap,
  designSpecToFabricJson,
  applyAiPatchToFabricJson,
} from '../lib/poster/fabric-converter.js';
import { sanitizeSvgContent } from '../lib/cloudinary.js';
import { resolveDimensions } from '../lib/poster/dimensions.js';
import { composePoster } from '../lib/poster/composer/index.js';

test('resolveDimensions defaults to A4 Portrait and clamps custom dimensions', () => {
  const def = resolveDimensions({});
  assert.equal(def.preset, 'a4_portrait');
  assert.equal(def.width, 794);
  assert.equal(def.height, 1123);

  const custom = resolveDimensions({ preset: 'custom', width: 100, height: 9999 });
  assert.equal(custom.width, 400);
  assert.equal(custom.height, 2400);
});

test('posterDesignSchema validates structured AI design and converts to Fabric JSON with real asset URLs', () => {
  const sampleDesign = {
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
      headline: 'Placement Achievement',
      subheadline: 'School of Quantum Science',
      summary: 'Clean editorial layout',
    },
    elements: [
      {
        id: 'header_band',
        type: 'rect',
        role: 'header_band',
        left: 0,
        top: 0,
        width: 794,
        height: 140,
        fill: '#159BD0',
      },
      {
        id: 'headline_txt',
        type: 'textbox',
        role: 'headline',
        left: 48,
        top: 200,
        width: 400,
        height: 100,
        text: 'CONGRATULATIONS',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 40,
        fill: '#20242A',
      },
      {
        id: 'student_photo_el',
        type: 'image',
        role: 'student_photo',
        left: 480,
        top: 200,
        width: 240,
        height: 280,
        assetKey: 'asset_123',
      },
    ],
  };

  const parsed = posterDesignSchema.parse(sampleDesign);
  const urlMap = buildAssetUrlMap({
    assets: [{ id: 'asset_123', secureUrl: 'https://res.cloudinary.com/demo/image/upload/student.jpg' }],
  });
  const fabricJson = designSpecToFabricJson({
    design: parsed,
    dimensions: { width: 794, height: 1123 },
    assetUrlMap: urlMap,
  });

  assert.equal(fabricJson.objects.length, 3);
  assert.equal(fabricJson.objects[2].type, 'Image');
  assert.equal(
    fabricJson.objects[2].src,
    'https://res.cloudinary.com/demo/image/upload/student.jpg'
  );
  assert.equal(fabricJson.objects[2].crossOrigin, 'anonymous');
});

test('applyAiPatchToFabricJson updates targeted element without regenerating unrelated objects', () => {
  const existingCanvas = {
    version: '7.0.0',
    width: 794,
    height: 1123,
    background: '#FFFFFF',
    objects: [
      { type: 'Textbox', rixaId: 'headline_1', text: 'CONGRATULATIONS', fontSize: 36, fill: '#20242A' },
      { type: 'Image', rixaId: 'photo_1', src: 'https://res.cloudinary.com/demo/student.jpg', left: 100 },
    ],
  };

  const patch = posterEditSchema.parse({
    summary: 'Moved photo right and enlarged headline',
    updates: [
      { id: 'headline_1', changes: { fontSize: 52, fill: '#159BD0' } },
      { id: 'photo_1', changes: { left: 460 } },
    ],
  });

  const updated = applyAiPatchToFabricJson(existingCanvas, patch);
  assert.equal(updated.objects[0].fontSize, 52);
  assert.equal(updated.objects[0].fill, '#159BD0');
  assert.equal(updated.objects[0].text, 'CONGRATULATIONS');
  assert.equal(updated.objects[1].left, 460);
  assert.equal(updated.objects[1].src, 'https://res.cloudinary.com/demo/student.jpg');
});

test('sanitizeSvgContent strips scripts and event handlers from SVG uploads', () => {
  const dirty = '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>evil()</script><rect width="10" height="10"/></svg>';
  const clean = sanitizeSvgContent(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('onload='), false);
  assert.equal(clean.includes('<rect'), true);
});

const composerBase = {
  branding: { institutionName: 'RIXA Group of Institutions', website: 'www.rixa.edu', address: 'Rixa Campus' },
  school: { name: 'School of Quantum Science' },
  department: { name: 'Computer Science' },
  assets: [],
};

function allText(json) {
  return json.objects.filter((o) => o.type === 'Textbox').map((o) => o.text).join('\n');
}

for (const dims of [{ width: 794, height: 1123 }, { width: 864, height: 1080 }, { width: 900, height: 900 }]) {
  test(`composer placement ${dims.width}x${dims.height}: exact text, in-bounds, rich`, () => {
    const json = composePoster({
      ...composerBase,
      purpose: { slug: 'placement-achievement', name: 'Placement' },
      details: { studentName: 'Subha', companyName: 'Google', designation: 'Software Engineer', package: '20 LPA' },
      dimensions: dims,
    });
    const text = allText(json).toUpperCase();
    for (const t of ['SUBHA', 'GOOGLE', 'SOFTWARE ENGINEER', '20 LPA', 'CONGRATULATIONS']) assert.ok(text.includes(t), t);
    assert.ok(json.objects.length > 40);
    for (const o of json.objects.filter((x) => x.type === 'Textbox')) {
      assert.ok(o.left >= 0 && o.left + o.width <= dims.width + 1, `${o.text} horizontal`);
      assert.ok(o.top >= 0 && o.top < dims.height, `${o.text} vertical`);
    }
  });
}

test('composer handles long names, missing optional fields and event/generic recipes', () => {
  const long = composePoster({
    ...composerBase,
    purpose: { slug: 'placement-achievement', name: 'Placement' },
    details: { studentName: 'Venkatachalapathy Subramaniam Ramanathan', companyName: 'Tata Consultancy Services Limited Digital' },
    dimensions: { width: 794, height: 1123 },
  });
  assert.ok(allText(long).includes('Venkatachalapathy'.toUpperCase()));
  assert.ok(!allText(long).includes('PACKAGE'));
  const ev = composePoster({
    ...composerBase,
    purpose: { slug: 'event-announcement', name: 'Event' },
    details: { eventName: 'Bharatiya Bhasha Utsav 2026', date: '11th December, 2026', coordinator: 'Mr. Rm. Chockalingam' },
    dimensions: { width: 794, height: 1123 },
  });
  assert.ok(allText(ev).includes('11th December, 2026'));
  const gen = composePoster({
    ...composerBase,
    purpose: { slug: 'competition-winner', name: 'Competition Winner' },
    details: { studentName: 'Aarav Sharma', competitionName: 'Smart India Hackathon' },
    dimensions: { width: 794, height: 1123 },
  });
  assert.ok(allText(gen).includes('Smart India Hackathon'));
});

test('composer renders distinct style modes (Cinematic dark, Minimal, Creative, Landscape split)', () => {
  const cinematic = composePoster({
    ...composerBase,
    purpose: { slug: 'placement-achievement', name: 'Placement' },
    details: { studentName: 'Priya Nair', companyName: 'NVIDIA', designation: 'AI Engineer' },
    dimensions: { width: 794, height: 1123 },
    preferences: { style: 'Cinematic', colorDirection: 'auto' },
  });
  assert.equal(cinematic.meta.layoutVariant, 'cinematic_hero');
  assert.equal(cinematic.background, '#071426');

  const landscape = composePoster({
    ...composerBase,
    purpose: { slug: 'placement-achievement', name: 'Placement' },
    details: { studentName: 'Karthik Rao', companyName: 'Amazon', designation: 'SDE' },
    dimensions: { width: 1123, height: 794 },
    preferences: { style: 'Corporate', colorDirection: 'Blue' },
  });
  assert.equal(landscape.meta.layoutVariant, 'editorial_split');
  for (const o of landscape.objects.filter((x) => x.type === 'Textbox')) {
    assert.ok(o.left >= 0 && o.left + o.width <= 1124, `${o.text} horizontal bounds`);
    assert.ok(o.top >= 0 && o.top < 794, `${o.text} vertical bounds`);
  }

  const minimal = composePoster({
    ...composerBase,
    purpose: { slug: 'official-notice', name: 'Official Notice' },
    details: { mainHeading: 'Winter Hackathon Registration', supportingContent: 'Open to all branches' },
    dimensions: { width: 794, height: 1123 },
    preferences: { style: 'Minimal', colorDirection: 'auto' },
  });
  assert.equal(minimal.meta.layoutVariant, 'swiss_minimal');
});
