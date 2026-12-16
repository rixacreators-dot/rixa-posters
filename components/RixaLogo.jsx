'use client';

export default function RixaLogo({
  size = 36,
  showText = true,
  subtitle = 'Poster Request Portal',
  dark = false,
}) {
  const titleColor = dark ? '#FFFFFF' : '#162230';
  const subColor = dark ? 'rgba(226, 232, 240, 0.78)' : '#5B6573';

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 11, userSelect: 'none' }}>
      <div
        style={{
          padding: dark ? '5px 8px' : '2px 4px',
          borderRadius: 10,
          background: 'rgba(255, 255, 255, 0.96)',
          boxShadow: dark
            ? '0 4px 12px rgba(0, 0, 0, 0.2)'
            : '0 2px 8px rgba(21, 155, 208, 0.1)',
          border: '1px solid rgba(229, 233, 239, 0.9)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <img
          src="/rixa-logo.png"
          alt="RIXA Posters"
          style={{
            height: size,
            width: 'auto',
            display: 'block',
            objectFit: 'contain',
          }}
        />
      </div>

      {showText && (
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
            <span
              style={{
                fontWeight: 800,
                fontSize: Math.max(16, Math.round(size * 0.46)),
                letterSpacing: '-0.02em',
                color: titleColor,
              }}
            >
              RIXA
            </span>
            <span
              style={{
                fontWeight: 800,
                fontSize: Math.max(15, Math.round(size * 0.42)),
                color: '#159BD0',
                letterSpacing: '-0.01em',
              }}
            >
              Posters
            </span>
          </div>
          {subtitle && (
            <span style={{ fontSize: 11, fontWeight: 600, color: subColor, marginTop: 2 }}>
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
