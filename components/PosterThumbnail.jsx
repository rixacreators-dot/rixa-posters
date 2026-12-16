'use client';

/**
 * Renders a crisp miniature visual preview from a saved raster thumbnailUrl
 * or directly from editable Fabric.js canvasJson objects (including linear gradients,
 * SVG path curves/ribbons, and clipped photos).
 */
const fillOf = (f, fb) => (typeof f === 'string' ? f : f?.colorStops?.[0]?.color || fb);

export default function PosterThumbnail({ canvasJson, thumbnailUrl, dimensions, alt = 'Poster preview' }) {
  if (thumbnailUrl) {
    return (
      <img
        src={thumbnailUrl}
        alt={alt}
        loading="lazy"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
          background: '#F0F4F8',
        }}
      />
    );
  }

  const width = Number(canvasJson?.width || dimensions?.width || 794);
  const height = Number(canvasJson?.height || dimensions?.height || 1123);
  const bg = fillOf(canvasJson?.background, '#FFFFFF');
  const objects = Array.isArray(canvasJson?.objects) ? canvasJson.objects : [];

  const gradDefs = [];
  const clipDefs = [];

  objects.forEach((obj, idx) => {
    if (obj.fill && typeof obj.fill === 'object' && Array.isArray(obj.fill.colorStops)) {
      const c = obj.fill.coords || { x1: 0, y1: 0, x2: width, y2: height };
      gradDefs.push({
        id: `grad_${idx}`,
        coords: c,
        stops: obj.fill.colorStops,
      });
    }
    const type = String(obj.type || '').toLowerCase();
    const clip = obj.rixaBox?.clip || obj.rixaClipShape;
    if (type === 'image' && clip && clip !== 'none') {
      const x = Number(obj.left) || 0;
      const y = Number(obj.top) || 0;
      const w = Number(obj.rixaBox?.w || obj.rixaTargetWidth || obj.width || 180) * (Number(obj.scaleX) || 1);
      const h = Number(obj.rixaBox?.h || obj.rixaTargetHeight || obj.height || 180) * (Number(obj.scaleY) || 1);
      clipDefs.push({ id: `clip_${idx}`, clip, x, y, w, h });
    }
  });

  const resolvedFill = (obj, idx, fallback) => {
    if (obj.fill && typeof obj.fill === 'object' && Array.isArray(obj.fill.colorStops)) {
      return `url(#grad_${idx})`;
    }
    return fillOf(obj.fill, fallback);
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        background: '#F0F4F8',
      }}
      role="img"
      aria-label={alt}
    >
      <defs>
        {gradDefs.map((g) => (
          <linearGradient
            key={g.id}
            id={g.id}
            gradientUnits="userSpaceOnUse"
            x1={g.coords.x1 || 0}
            y1={g.coords.y1 || 0}
            x2={g.coords.x2 ?? width}
            y2={g.coords.y2 ?? height}
          >
            {g.stops.map((s, sIdx) => (
              <stop key={sIdx} offset={`${Math.round((s.offset ?? 0) * 100)}%`} stopColor={s.color} />
            ))}
          </linearGradient>
        ))}
        {clipDefs.map((c) => {
          if (c.clip === 'circle') {
            const r = Math.min(c.w, c.h) / 2;
            return (
              <clipPath key={c.id} id={c.id}>
                <circle cx={c.x + c.w / 2} cy={c.y + c.h / 2} r={r} />
              </clipPath>
            );
          }
          if (c.clip === 'arch') {
            const d = `M ${c.x} ${c.y + c.h} V ${c.y + c.w / 2} A ${c.w / 2} ${c.w / 2} 0 0 1 ${c.x + c.w} ${c.y + c.w / 2} V ${c.y + c.h} Z`;
            return (
              <clipPath key={c.id} id={c.id}>
                <path d={d} />
              </clipPath>
            );
          }
          return (
            <clipPath key={c.id} id={c.id}>
              <rect x={c.x} y={c.y} width={c.w} height={c.h} rx={22} ry={22} />
            </clipPath>
          );
        })}
      </defs>

      <rect x="0" y="0" width={width} height={height} fill={bg} />
      {objects.map((obj, idx) => {
        const type = String(obj.type || '').toLowerCase();
        const x = Number(obj.left) || 0;
        const y = Number(obj.top) || 0;
        const opacity = obj.opacity ?? 1;
        const angle = Number(obj.angle) || 0;
        const rot = angle ? `rotate(${angle} ${x} ${y})` : undefined;

        if (type === 'rect') {
          return (
            <rect
              key={idx}
              x={x}
              y={y}
              width={(Number(obj.width) || 60) * (Number(obj.scaleX) || 1)}
              height={(Number(obj.height) || 60) * (Number(obj.scaleY) || 1)}
              rx={obj.rx || 0}
              ry={obj.ry || obj.rx || 0}
              fill={resolvedFill(obj, idx, 'transparent')}
              stroke={obj.stroke || 'none'}
              strokeWidth={obj.strokeWidth || 0}
              transform={rot}
              opacity={opacity}
            />
          );
        }

        if (type === 'circle') {
          const r = (Number(obj.radius) || 30) * (Number(obj.scaleX) || 1);
          return (
            <circle
              key={idx}
              cx={x + r}
              cy={y + r}
              r={r}
              fill={resolvedFill(obj, idx, '#159BD0')}
              stroke={obj.stroke || 'none'}
              strokeWidth={obj.strokeWidth || 0}
              opacity={opacity}
            />
          );
        }

        if (type === 'textbox' || type === 'i-text' || type === 'text') {
          const fontSize = Math.max(12, Number(obj.fontSize) || 20);
          const boxWidth = (Number(obj.width) || 300) * (Number(obj.scaleX) || 1);
          const textAnchor =
            obj.textAlign === 'center' ? 'middle' : obj.textAlign === 'right' ? 'end' : 'start';
          const tx =
            obj.textAlign === 'center'
              ? x + boxWidth / 2
              : obj.textAlign === 'right'
              ? x + boxWidth
              : x;
          const lines = String(obj.text || '').split('\n').slice(0, 3);

          return (
            <text
              key={idx}
              x={tx}
              y={y + fontSize}
              fill={fillOf(obj.fill, '#20242A')}
              fontSize={fontSize}
              fontWeight={obj.fontWeight || '600'}
              textAnchor={textAnchor}
              transform={rot}
              opacity={opacity}
            >
              {lines.map((line, lIdx) => (
                <tspan key={lIdx} x={tx} dy={lIdx === 0 ? 0 : fontSize * 1.2}>
                  {line.slice(0, 48)}
                </tspan>
              ))}
            </text>
          );
        }

        if (type === 'path' && typeof obj.path === 'string') {
          const sx = Number(obj.scaleX) || 1;
          const sy = Number(obj.scaleY) || 1;
          const needsTranslate = obj.rixaPathSpace === 'local' || sx !== 1 || sy !== 1 || angle;
          const tr = needsTranslate
            ? `translate(${x} ${y}) ${angle ? `rotate(${angle}) ` : ''}scale(${sx} ${sy})`
            : undefined;
          return (
            <path
              key={idx}
              d={obj.path}
              transform={tr}
              fill={resolvedFill(obj, idx, 'none')}
              stroke={obj.stroke || 'none'}
              strokeWidth={obj.strokeWidth || 0}
              opacity={opacity}
            />
          );
        }

        if (type === 'image' && obj.src) {
          const w = Number(obj.rixaBox?.w || obj.rixaTargetWidth || obj.width || 180) * (Number(obj.scaleX) || 1);
          const h = Number(obj.rixaBox?.h || obj.rixaTargetHeight || obj.height || 180) * (Number(obj.scaleY) || 1);
          const fit = obj.rixaBox?.fit || obj.rixaImageFit || 'cover';
          const clip = obj.rixaBox?.clip || obj.rixaClipShape;
          return (
            <image
              key={idx}
              href={obj.src}
              x={x}
              y={y}
              width={w}
              height={h}
              preserveAspectRatio={fit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice'}
              clipPath={clip && clip !== 'none' ? `url(#clip_${idx})` : undefined}
              opacity={opacity}
            />
          );
        }

        return null;
      })}
    </svg>
  );
}
