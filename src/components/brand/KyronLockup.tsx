import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  KYRON_LOCKUP_SIZES,
  KYRON_PLATE,
  KYRON_WORD_DARK,
  KYRON_WORD_LIGHT,
  type KyronLockupLayout,
  type KyronLockupSize,
  type KyronLockupTone,
  lockupInk,
  readSurfaceLuminance,
  resolveKyronTone,
} from './kyronLockup';

const SYMBOL_SRC = '/icons/kyron-symbol.svg';

interface KyronLockupProps {
  layout?: KyronLockupLayout;
  size?: KyronLockupSize;
  /** `auto` follows the surface behind the lockup. Share card passes `dark`. */
  tone?: KyronLockupTone;
  className?: string;
}

export function KyronLockup({
  layout = 'horizontal',
  size = 'md',
  tone = 'auto',
  className = '',
}: KyronLockupProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [surface, setSurface] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (tone !== 'auto') return;
    const next = readSurfaceLuminance(ref.current?.parentElement ?? null);
    setSurface(prev => (prev === next ? prev : next));
  }, [tone]);

  const resolved = resolveKyronTone(tone, surface);
  const spec = KYRON_LOCKUP_SIZES[size];
  const { box, mark } = lockupInk(size, resolved, layout);
  const dark = resolved === 'dark';
  const showWord = layout !== 'symbol';

  return (
    <span
      ref={ref}
      className={`kyron-lockup inline-flex shrink-0 items-center ${className}`}
      data-tone={resolved}
      data-layout={layout}
      data-size={size}
      style={{
        flexDirection: layout === 'stacked' ? 'column' : 'row',
        gap: layout === 'stacked' ? 12 : 10,
      }}
    >
      <span
        className="kyron-plate"
        data-plate={dark ? 'on' : 'off'}
        style={{
          width: box,
          height: box,
          minWidth: box,
          minHeight: box,
          borderRadius: dark ? '29%' : 0,
          background: dark ? KYRON_PLATE : 'transparent',
          display: 'grid',
          placeItems: 'center',
          flex: 'none',
        }}
      >
        <img
          src={SYMBOL_SRC}
          alt={showWord ? '' : 'Kyron'}
          width={mark}
          height={mark}
          decoding="async"
          style={{ width: mark, height: mark, objectFit: 'contain' }}
        />
      </span>
      {showWord && (
        <span
          className="kyron-word"
          style={{
            color: dark ? KYRON_WORD_DARK : KYRON_WORD_LIGHT,
            fontSize: spec.word,
            fontWeight: 800,
            letterSpacing: '-0.04em',
            lineHeight: 1,
            fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
          }}
        >
          Kyron
        </span>
      )}
    </span>
  );
}
