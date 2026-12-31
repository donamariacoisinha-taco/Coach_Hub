// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Home } from 'lucide-react';
import { NavItem } from './NavItem';

afterEach(cleanup);

describe('NavItem accessibility', () => {
  it('exposes the current page and keyboard focusable button without submitting a form', () => {
    const activate = vi.fn();
    const submit = vi.fn();
    const { rerender } = render(<form onSubmit={submit}><NavItem id="dashboard" icon={Home} label="Feed" showLabel isActive onClick={activate}/></form>);
    const button = screen.getByRole('button', { name: 'Feed' });
    expect(button.getAttribute('aria-current')).toBe('page');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    button.focus();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(activate).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
    rerender(<form onSubmit={submit}><NavItem id="dashboard" icon={Home} label="Feed" showLabel isActive={false} onClick={activate}/></form>);
    expect(screen.getByRole('button', { name: 'Feed' }).hasAttribute('aria-current')).toBe(false);
  });
});
