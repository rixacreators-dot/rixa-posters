'use client';

import { useEffect, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';

const STAGES_BY_MODE = {
  generate: [
    { threshold: 18, label: 'Checking design history to eliminate layout repetition...' },
    { threshold: 40, label: 'Attaching official institutional header banner & details...' },
    { threshold: 72, label: 'AI designing complete editable poster layout, shapes & typography...' },
    { threshold: 95, label: 'Placing photos, validating layers & opening studio canvas...' },
  ],
  edit: [
    { threshold: 30, label: 'Analyzing canvas layers & your AI instruction...' },
    { threshold: 76, label: 'AI computing targeted visual refinements...' },
    { threshold: 95, label: 'Applying updates to editable Fabric canvas...' },
  ],
  variation: [
    { threshold: 32, label: 'Scanning recent designs to avoid archetype repetition...' },
    { threshold: 76, label: 'AI crafting a brand-new multi-layer layout variation...' },
    { threshold: 95, label: 'Saving version snapshot & reloading canvas...' },
  ],
};

function AiProgressBarInner({ mode = 'generate', compact = false, customLabel = '' }) {
  const [percent, setPercent] = useState(12);

  useEffect(() => {
    const intervalMs = mode === 'edit' ? 280 : 420;
    const timer = setInterval(() => {
      setPercent((prev) => {
        if (prev >= 94) return 94;
        const step = prev < 35 ? 6 : prev < 70 ? 4 : 2;
        return Math.min(94, prev + step);
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [mode]);

  const stages = STAGES_BY_MODE[mode] || STAGES_BY_MODE.generate;
  const activeStage = stages.find((s) => percent <= s.threshold) || stages[stages.length - 1];
  const label = customLabel || activeStage.label;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        padding: compact ? '10px 14px' : '16px 18px',
        borderRadius: compact ? 10 : 14,
        background: 'linear-gradient(135deg, rgba(21,155,208,0.10) 0%, rgba(243,108,33,0.08) 100%)',
        border: '1px solid rgba(21, 155, 208, 0.30)',
        display: 'grid',
        gap: compact ? 7 : 10,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          fontSize: compact ? 12 : 13,
          fontWeight: 700,
          color: '#0D2D4E',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Loader2
            size={compact ? 14 : 16}
            color="#159BD0"
            style={{ animation: 'rixa-spin 1s linear infinite', flexShrink: 0 }}
          />
          <span>{label}</span>
        </span>
        <span
          style={{
            fontSize: compact ? 11 : 12,
            fontWeight: 800,
            color: '#159BD0',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            flexShrink: 0,
          }}
        >
          <Sparkles size={12} color="#F36C21" />
          {percent}%
        </span>
      </div>

      <div
        style={{
          width: '100%',
          height: compact ? 6 : 8,
          borderRadius: 999,
          background: 'rgba(15, 23, 42, 0.08)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${percent}%`,
            height: '100%',
            borderRadius: 999,
            background: 'linear-gradient(90deg, #159BD0 0%, #F36C21 55%, #8DBB2B 100%)',
            transition: 'width 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
      </div>

      <style jsx>{`
        @keyframes rixa-spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}

export default function AiProgressBar({
  active = false,
  mode = 'generate',
  compact = false,
  customLabel = '',
}) {
  if (!active) return null;
  return <AiProgressBarInner mode={mode} compact={compact} customLabel={customLabel} />;
}
