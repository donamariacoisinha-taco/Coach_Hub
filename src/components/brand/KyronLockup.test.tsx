// @vitest-environment jsdom
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KyronLockup } from './KyronLockup';
import {
  KYRON_PLATE,
  KYRON_RAIL_SYMBOL_MIN,
  KYRON_SYMBOL_MIN,
  KYRON_WORD_DARK,
  KYRON_WORD_LIGHT,
  darkMarkPx,
  lockupInk,
  parseCssColor,
  resolveKyronTone,
} from './kyronLockup';

afterEach(cleanup);

function rgb(hex: string): string {
  const n = hex.replace('#', '');
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

describe('resolveKyronTone', () => {
  it('keeps an explicit tone', () => {
    expect(resolveKyronTone('dark', 1)).toBe('dark');
    expect(resolveKyronTone('light', 0.01)).toBe('light');
  });

  it('uses the plate only on a dark surface', () => {
    expect(resolveKyronTone('auto', 0.01)).toBe('dark');
    expect(resolveKyronTone('auto', 0.95)).toBe('light');
    expect(resolveKyronTone('auto', null)).toBe('light');
  });
});

describe('lockupInk', () => {
  it('matches the mockup sizes and keeps small marks readable', () => {
    expect(lockupInk('sm', 'light', 'horizontal')).toEqual({ box: 32, mark: 32 });
    expect(lockupInk('md', 'light', 'horizontal')).toEqual({ box: 40, mark: 40 });
    expect(lockupInk('sm', 'dark', 'horizontal').box).toBe(40);
    expect(lockupInk('md', 'dark', 'horizontal').box).toBe(48);
    expect(lockupInk('sm', 'dark', 'horizontal').mark).toBe(darkMarkPx(40));
    expect(lockupInk('md', 'dark', 'horizontal').mark).toBe(darkMarkPx(48));

    const rail = lockupInk('rail', 'dark', 'symbol');
    expect(rail.mark).toBeGreaterThanOrEqual(KYRON_RAIL_SYMBOL_MIN);
    expect(lockupInk('sm', 'dark', 'symbol').mark).toBeGreaterThanOrEqual(KYRON_SYMBOL_MIN);
    expect(lockupInk('md', 'light', 'symbol').mark).toBeGreaterThanOrEqual(KYRON_SYMBOL_MIN);
  });
});

describe('KyronLockup', () => {
  it('renders the horizontal wordmark in navy on a light tone', () => {
    render(<KyronLockup layout="horizontal" size="md" tone="light" />);
    const word = screen.getByText('Kyron');
    expect(word.style.color).toBe(rgb(KYRON_WORD_LIGHT));
    const root = word.closest('.kyron-lockup') as HTMLElement;
    expect(root.dataset.tone).toBe('light');
    expect(root.dataset.layout).toBe('horizontal');
    const plate = root.querySelector('.kyron-plate') as HTMLElement;
    expect(plate.style.background).toBe('transparent');
    expect(plate.style.width).toBe('40px');
    expect(root.querySelector('img')?.getAttribute('alt')).toBe('');
  });

  it('puts the symbol on the light plate and the word in mist when dark', () => {
    render(<KyronLockup layout="horizontal" size="md" tone="dark" />);
    expect(screen.getByText('Kyron').style.color).toBe(rgb(KYRON_WORD_DARK));
    const plate = document.querySelector('.kyron-plate') as HTMLElement;
    expect(plate.dataset.plate).toBe('on');
    expect(plate.style.background).toBe(rgb(KYRON_PLATE));
    expect(plate.style.width).toBe('48px');
    expect(plate.style.borderRadius).toBe('29%');
    const img = plate.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('/icons/kyron-symbol.svg');
    expect(img.style.width).toBe('36px');
  });

  it('stacks the symbol above the name', () => {
    render(<KyronLockup layout="stacked" size="xl" tone="light" />);
    const root = screen.getByText('Kyron').closest('.kyron-lockup') as HTMLElement;
    expect(root.dataset.layout).toBe('stacked');
    expect(root.style.flexDirection).toBe('column');
    expect((root.querySelector('img') as HTMLElement).style.width).toBe('96px');
  });

  it('uses the symbol alone in the rail, with a name for assistive tech', () => {
    render(<KyronLockup layout="symbol" size="rail" tone="light" />);
    expect(screen.queryByText('Kyron')).toBeNull();
    const img = screen.getByRole('img', { name: 'Kyron' });
    expect((img as HTMLElement).style.width).toBe('40px');
  });

  it('follows a dark ancestor when the tone is automatic', () => {
    render(
      <div style={{ backgroundColor: '#0E1218' }}>
        <KyronLockup layout="horizontal" size="sm" />
      </div>,
    );
    const root = screen.getByText('Kyron').closest('.kyron-lockup') as HTMLElement;
    expect(root.dataset.tone).toBe('dark');
    expect((root.querySelector('.kyron-plate') as HTMLElement).style.background).toBe(rgb(KYRON_PLATE));
  });

  it('stays bare on a light ancestor', () => {
    render(
      <div style={{ backgroundColor: '#F8FAFC' }}>
        <KyronLockup layout="horizontal" size="sm" />
      </div>,
    );
    const root = screen.getByText('Kyron').closest('.kyron-lockup') as HTMLElement;
    expect(root.dataset.tone).toBe('light');
    expect(parseCssColor('rgb(14, 18, 24)')?.r).toBe(14);
  });
});
