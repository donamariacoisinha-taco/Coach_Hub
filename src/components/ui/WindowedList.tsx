import React, { useEffect, useRef, useState } from 'react';

interface WindowedListProps<T> {
  items: T[];
  estimateHeight: number;
  getKey: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => React.ReactNode;
  overscan?: number;
  gap?: number;
  className?: string;
}

function findScrollParent(node: HTMLElement | null): HTMLElement | Window {
  let current = node?.parentElement ?? null;
  while (current && current !== document.body) {
    const overflowY = getComputedStyle(current).overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && current.clientHeight >= 80) {
      return current;
    }
    current = current.parentElement;
  }
  return window;
}

function readRange(
  list: HTMLElement,
  itemHeight: number,
  count: number,
  overscan: number,
): { start: number; end: number } {
  const fallbackCount = Math.min(count, 24);
  if (count === 0 || itemHeight <= 0) return { start: 0, end: 0 };

  const scrollParent = findScrollParent(list);
  const listRect = list.getBoundingClientRect();
  const viewTop = scrollParent === window ? 0 : (scrollParent as HTMLElement).getBoundingClientRect().top;
  const viewBottom = scrollParent === window
    ? (window.innerHeight || 0)
    : (scrollParent as HTMLElement).getBoundingClientRect().bottom;
  const viewSpan = viewBottom - viewTop;

  // jsdom e o primeiro frame podem medir 0. Mostra um bloco inicial em vez de lista vazia.
  if (viewSpan < itemHeight) return { start: 0, end: fallbackCount };

  const hiddenAbove = viewTop - listRect.top;
  const start = Math.max(0, Math.floor(hiddenAbove / itemHeight) - overscan);
  const end = Math.min(count, Math.ceil((hiddenAbove + viewSpan) / itemHeight) + overscan);
  return { start, end: Math.max(start, Math.min(count, Math.max(end, start + 1))) };
}

function measureStride(list: HTMLElement, gap: number): number | null {
  const nodes = list.querySelectorAll<HTMLElement>('[data-window-item]');
  if (nodes.length >= 2) {
    const stride = nodes[1].getBoundingClientRect().top - nodes[0].getBoundingClientRect().top;
    if (stride > 8) return stride;
  }
  if (nodes.length === 1) {
    const height = nodes[0].getBoundingClientRect().height + gap;
    if (height > 8) return height;
  }
  return null;
}

/**
 * Desenha só a janela visível da lista. O catálogo passa de mil itens;
 * montar todos de uma vez criava milhares de nós e atrasava a abertura.
 */
export function WindowedList<T>({
  items,
  estimateHeight,
  getKey,
  renderItem,
  overscan = 6,
  gap = 0,
  className,
}: WindowedListProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);
  const itemHeightRef = useRef(estimateHeight);
  const [itemHeight, setItemHeight] = useState(estimateHeight);
  const [range, setRange] = useState(() => ({ start: 0, end: Math.min(items.length, 24) }));

  useEffect(() => {
    itemHeightRef.current = estimateHeight;
    setItemHeight(estimateHeight);
  }, [estimateHeight]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const update = () => {
      const measured = measureStride(list, gap);
      if (measured && Math.abs(measured - itemHeightRef.current) > 1) {
        itemHeightRef.current = measured;
        setItemHeight(measured);
      }
      const next = readRange(list, itemHeightRef.current, items.length, overscan);
      setRange((current) => (
        current.start === next.start && current.end === next.end ? current : next
      ));
    };

    let boundParent: HTMLElement | Window | null = null;
    const unbindScroll = () => {
      boundParent?.removeEventListener('scroll', update);
      boundParent = null;
    };
    const bindScroll = () => {
      const parent = findScrollParent(list);
      if (parent === boundParent) return;
      unbindScroll();
      boundParent = parent;
      parent.addEventListener('scroll', update, { passive: true });
    };

    const tick = () => {
      bindScroll();
      update();
    };

    tick();
    const frame = requestAnimationFrame(tick);
    window.addEventListener('resize', tick);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(tick) : null;
    observer?.observe(list);
    const initialParent = findScrollParent(list);
    if (initialParent !== window) observer?.observe(initialParent as HTMLElement);

    return () => {
      cancelAnimationFrame(frame);
      unbindScroll();
      window.removeEventListener('resize', tick);
      observer?.disconnect();
    };
  }, [items.length, overscan, gap]);

  const start = Math.min(range.start, items.length);
  const end = Math.min(Math.max(range.end, start), items.length);
  const visible = items.slice(start, end);

  return (
    <div ref={listRef} className={className}>
      {start > 0 && <div style={{ height: start * itemHeight }} aria-hidden="true" />}
      {visible.map((item, offset) => {
        const index = start + offset;
        return (
          <div key={getKey(item, index)} data-window-item="" style={gap ? { marginBottom: gap } : undefined}>
            {renderItem(item, index)}
          </div>
        );
      })}
      {end < items.length && <div style={{ height: (items.length - end) * itemHeight }} aria-hidden="true" />}
    </div>
  );
}
