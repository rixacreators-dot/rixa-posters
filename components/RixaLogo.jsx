'use client';

import { motion } from 'framer-motion';

export default function RixaLogo({
  size = 38,
  showText = true,
  subtitle = 'AI Poster Platform',
  dark = false,
}) {
  const titleColor = dark ? '#FFFFFF' : '#162230';
  const subColor = dark ? 'rgba(226, 232, 240, 0.78)' : '#5B6573';

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 11, userSelect: 'none' }}
    >
      <div
        style={{
          padding: dark ? '5px 8px' : '2px 4px',
          borderRadius: 12,
          background: dark ? 'rgba(255, 255, 255, 0.96)' : 'rgba(255, 255, 255, 0.92)',
          boxShadow: dark
            ? '0 4px 14px rgba(0, 0, 0, 0.22)'
            : '0 2px 10px rgba(21, 155, 208, 0.12)',
          border: '1px solid rgba(229, 233, 239, 0.85)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <img
          src="/rixa-logo.png"
          alt="Rixa Posters"
          style={{
            height: size,
            width: 'auto',
            display: 'block',
            objectFit: 'contain',
          }}
        />
      </div>

      {showText && (
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.12 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
            <span
              style={{
                fontWeight: 800,
                fontSize: Math.max(16, Math.round(size * 0.46)),
                letterSpacing: '-0.02em',
                color: titleColor,
              }}
            >
              Rixa
            </span>
            <span
              style={{
                fontWeight: 800,
                fontSize: Math.max(15, Math.round(size * 0.42)),
                background: 'linear-gradient(90deg, #159BD0 0%, #F36C21 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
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
    </motion.div>
  );
}
