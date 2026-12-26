import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EMPTY_REPLACEMENT_FILTERS,
  getReplacementDefaults,
  getReplacementFilterOptions,
  type ReplacementFilters,
} from '../lib/exercises/replacementFilters';

type Candidate = Record<string, any>;

/** Prefill on each new replacement, including a late catalog load.
 * User-edited filters are never overwritten by background data refreshes. */
export const useReplacementFilters = (current: Candidate | null | undefined, candidates: Candidate[], isOpen: boolean) => {
  const currentKey = current ? String(current.exercise_id || current.id || current.exercise_name || current.name || '') : '';
  const defaultsKey = JSON.stringify(getReplacementDefaults(current, candidates));
  const [filters, setState] = useState<ReplacementFilters>({ ...EMPTY_REPLACEMENT_FILTERS });
  const contextRef = useRef({ key: '', open: false, dirty: false });
  const options = useMemo(() => getReplacementFilterOptions(candidates), [candidates]);

  useEffect(() => {
    if (!isOpen) {
      contextRef.current = { key: '', open: false, dirty: false };
      return;
    }
    const context = contextRef.current;
    if (!context.open || context.key !== currentKey) {
      contextRef.current = { key: currentKey, open: true, dirty: false };
    }
    if (!contextRef.current.dirty) setState(JSON.parse(defaultsKey) as ReplacementFilters);
  }, [isOpen, currentKey, defaultsKey]);

  const setFilters = useCallback((next: ReplacementFilters) => {
    contextRef.current.dirty = true;
    setState(next);
  }, []);
  const resetFilters = useCallback(() => {
    contextRef.current.dirty = true;
    setState({ ...EMPTY_REPLACEMENT_FILTERS });
  }, []);
  return { filters, setFilters, resetFilters, options };
};
