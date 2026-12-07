'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { Props } from './mega-menu';

/**
 * Grace period between leaving the trigger and the panel closing.
 *
 * The pointer has to cross a small gap to get from the button into the panel;
 * closing the instant it leaves either one would slam the menu shut mid-travel.
 */
const CLOSE_DELAY_MS = 180;

export function useMegaMenuController({ categories, brands = [] }: Props) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelClose = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  /**
   * Open on hover, and cancel any close that was already in flight.
   *
   * Previously the trigger opened the menu on `mouseenter` but only the panel
   * closed it on `mouseleave` — so hovering the button and moving away without
   * ever entering the panel left the menu stuck open until you clicked outside.
   */
  const openNow = useCallback(() => {
    cancelClose();
    setOpen(true);
  }, [cancelClose]);

  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null;
      setOpen(false);
    }, CLOSE_DELAY_MS);
  }, [cancelClose]);

  const closeNow = useCallback(() => {
    cancelClose();
    setOpen(false);
  }, [cancelClose]);

  useEffect(() => {
    if (!open) return undefined;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeNow();
    };

    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [closeNow, open]);

  // A pending timer that fires after unmount would set state on a dead component.
  useEffect(() => cancelClose, [cancelClose]);
  const roots = useMemo(() => categories.filter((item) => item.parentId === null), [categories]);
  const defaultSelected = roots[0]?._id ? `${roots[0]._id}` : '';
  const [selected, setSelected] = useState(defaultSelected);

  useEffect(() => {
    if (!roots.length) {
      if (selected) setSelected('');
      return;
    }

    if (!selected || !roots.some((item) => `${item._id}` === selected)) {
      setSelected(defaultSelected);
    }
  }, [defaultSelected, roots, selected]);

  const subs = useMemo(
    () => categories.filter((item) => `${item.parentId}` === selected),
    [categories, selected],
  );

  return {
    categories,
    brands,
    open,
    setOpen,
    openNow,
    closeNow,
    scheduleClose,
    cancelClose,
    roots,
    selected,
    setSelected,
    subs,
  };
}
