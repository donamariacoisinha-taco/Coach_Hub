// @vitest-environment jsdom
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { WindowedList } from './WindowedList';

afterEach(cleanup);

describe('lista em janela', () => {
  it('não monta os 1150 itens de uma vez', () => {
    const items = Array.from({ length: 1150 }, (_, index) => ({
      id: `ex-${index}`,
      name: `Exercício ${index}`,
    }));

    const { container } = render(
      <WindowedList
        items={items}
        estimateHeight={80}
        getKey={(item) => item.id}
        renderItem={(item) => <div>{item.name}</div>}
      />,
    );

    const mounted = container.querySelectorAll('[data-window-item]').length;
    expect(mounted).toBeGreaterThan(0);
    expect(mounted).toBeLessThan(40);
    expect(screen.getByText('Exercício 0')).toBeTruthy();
    expect(screen.queryByText('Exercício 1149')).toBeNull();
  });
});
