'use client';

import { useEffect } from 'react';

declare global {
  interface Window {
    gsap?: {
      context: (
        callback: () => void,
        scope?: Element | null,
      ) => {
        revert: () => void;
      };
      fromTo: (
        targets: string | Element | Element[] | NodeListOf<Element>,
        fromVars: Record<string, unknown>,
        toVars: Record<string, unknown>,
      ) => void;
      set: (
        targets: string | Element | Element[] | NodeListOf<Element>,
        vars: Record<string, unknown>,
      ) => void;
    };
  }
}

const GSAP_SRC = 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js';
let gsapLoader: Promise<void> | null = null;

function loadGsap() {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.gsap) return Promise.resolve();
  if (gsapLoader) return gsapLoader;

  gsapLoader = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSAP_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', reject, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GSAP_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = reject;
    document.head.appendChild(script);
  });

  return gsapLoader;
}

export default function StoreGsapAnimations() {
  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    let cleanup: (() => void) | undefined;

    loadGsap()
      .then(() => {
        const gsap = window.gsap;
        if (!gsap) return;

        const context = gsap.context(() => {
          gsap.fromTo(
            '[data-store-animate="hero"]',
            { autoAlpha: 0, y: 18 },
            { autoAlpha: 1, y: 0, duration: 0.72, ease: 'power3.out' },
          );
          gsap.fromTo(
            '[data-store-animate="hero-media"]',
            { autoAlpha: 0, scale: 0.96, y: 16 },
            { autoAlpha: 1, scale: 1, y: 0, duration: 0.82, delay: 0.08, ease: 'power3.out' },
          );
          gsap.fromTo(
            '[data-store-animate="sticker"]',
            { autoAlpha: 0, y: 12, scale: 0.96 },
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.46,
              stagger: 0.07,
              delay: 0.18,
              ease: 'back.out(1.45)',
            },
          );
          gsap.fromTo(
            '[data-store-animate="category-card"], [data-store-animate="product-card"]',
            { autoAlpha: 0, y: 18 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.5,
              stagger: 0.035,
              delay: 0.12,
              ease: 'power2.out',
            },
          );
        }, document.body);
        cleanup = () => context.revert();
      })
      .catch(() => undefined);

    return () => cleanup?.();
  }, []);

  return null;
}
