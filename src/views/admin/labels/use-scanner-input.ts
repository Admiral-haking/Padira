'use client';

import { useEffect, useRef } from 'react';
import { normalizeBarcodeInput } from '@/utils/barcode-input';

type Options = {
  enabled: boolean;
  onScan: (code: string) => void;
  /** Ignore short bursts — a stray keypress is not a scan. */
  minLength?: number;
  /** Max gap between characters that still counts as one scan burst. */
  maxGapMs?: number;
};

const EDITABLE = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Global listener for keyboard-wedge (HID) barcode guns — the way nearly every
 * shop scanner is wired. They "type" the code far faster than a human and end
 * with Enter, so the burst is identified by inter-key timing rather than by
 * focus, which lets the operator scan without clicking into a field first.
 *
 * Typing inside a real input is left alone, so the rest of the page keeps
 * working while the station is armed.
 */
export function useScannerInput({ enabled, onScan, minLength = 3, maxGapMs = 60 }: Options) {
  const bufferRef = useRef('');
  const lastKeyAtRef = useRef(0);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!enabled) return;

    function handleKeyDown(event: KeyboardEvent) {
      // A focused field submits its own value; letting the global buffer fire too
      // would register every manual scan twice.
      const target = event.target as HTMLElement | null;
      if (target && (EDITABLE.has(target.tagName) || target.isContentEditable)) return;

      const now = Date.now();
      if (now - lastKeyAtRef.current > maxGapMs) bufferRef.current = '';
      lastKeyAtRef.current = now;

      if (event.key === 'Enter') {
        const code = normalizeBarcodeInput(bufferRef.current);
        bufferRef.current = '';
        if (code.length >= minLength) {
          event.preventDefault();
          onScanRef.current(code);
        }
        return;
      }

      if (event.key.length === 1) bufferRef.current += event.key;
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [enabled, maxGapMs, minLength]);
}
