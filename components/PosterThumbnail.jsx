'use client';

/**
 * Renders a crisp miniature visual preview from a saved raster thumbnailUrl
 * or directly from editable Fabric.js canvasJson objects.
 */
// Fabric fills can be gradient objects; SVG preview falls back to the first stop colour.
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
      <rect x="0" y="0" width={width} height={height} fill={bg} />
      {objects.map((obj, idx) => {
        const type = String(obj.type || '').toLowerCase();
        const x = Number(obj.left) || 0;
        const y = Number(obj.top) || 0;
        const opacity = obj.opacity ?? 1;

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
              fill={fillOf(obj.fill, 'transparent')}
              stroke={obj.stroke || 'none'}
              strokeWidth={obj.strokeWidth || 0}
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
              fill={fillOf(obj.fill, '#159BD0')}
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
              opacity={opacity}
            >
              {lines.map((line, lIdx) => (
                <tspan key={lIdx} x={tx} dy={lIdx === 0 ? 0 : fontSize * 1.2}>
                  {line.slice(0, 42)}
                </tspan>
              ))}
            </text>
          );
        }

        if (type === 'path' && typeof obj.path === 'string') {
          const sx = Number(obj.scaleX) || 1;
          const sy = Number(obj.scaleY) || 1;
          return (
            <path
              key={idx}
              d={obj.path}
              transform={sx !== 1 || sy !== 1 ? `translate(${x} ${y}) scale(${sx} ${sy})` : undefined}
              fill={fillOf(obj.fill, 'none')}
              stroke={obj.stroke || 'none'}
              strokeWidth={obj.strokeWidth || 0}
              opacity={opacity}
            />
          );
        }

        if (type === 'image' && obj.src) {
          const w = Number(obj.rixaTargetWidth || obj.width || 180) * (Number(obj.scaleX) || 1);
          const h = Number(obj.rixaTargetHeight || obj.height || 180) * (Number(obj.scaleY) || 1);
          return (
            <image
              key={idx}
              href={obj.src}
              x={x}
              y={y}
              width={w}
              height={h}
              preserveAspectRatio="xMidYMid slice"
              opacity={opacity}
            />
          );
        }

        return null;
      })}
    </svg>
  );
}
