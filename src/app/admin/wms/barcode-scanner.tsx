'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, CircleStop } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { normalizeBarcodeInput } from '@/utils/barcode-input';

type Props = {
  onDetected: (code: string) => void;
  /** Debounce identical reads so one barcode in frame doesn't fire repeatedly. */
  cooldownMs?: number;
};

type DetectorLike = { detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>> };

/**
 * Camera barcode scanner built on the native BarcodeDetector API (Chromium/Android).
 * Degrades gracefully with a clear message where the API is unavailable.
 */
export default function BarcodeScanner({ onDetected, cooldownMs = 1500 }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supported = typeof window !== 'undefined' && 'BarcodeDetector' in window;

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let cancelled = false;
    let detector: DetectorLike | null = null;

    async function start() {
      try {
        const DetectorCtor = (
          window as unknown as { BarcodeDetector: new (o?: unknown) => DetectorLike }
        ).BarcodeDetector;
        detector = new DetectorCtor({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a', 'upc_e'],
        });
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const tick = async () => {
          if (cancelled || !detector || !videoRef.current) return;
          try {
            const results = await detector.detect(videoRef.current);
            const hit = normalizeBarcodeInput(results[0]?.rawValue);
            const now = Date.now();
            if (hit && (hit !== lastRef.current.code || now - lastRef.current.at > cooldownMs)) {
              lastRef.current = { code: hit, at: now };
              onDetected(hit);
            }
          } catch {
            /* transient decode error; keep scanning */
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (startError) {
        setError(startError instanceof Error ? startError.message : 'دسترسی به دوربین ممکن نشد.');
        setActive(false);
      }
    }
    void start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [active, cooldownMs, onDetected]);

  if (!supported) {
    return (
      <Alert className="border-blue-300 bg-blue-50 text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
        اسکنر دوربین در این مرورگر پشتیبانی نمی‌شود؛ از فیلد بارکد یا اسکنر سخت‌افزاری استفاده کنید.
      </Alert>
    );
  }

  return (
    <div className="space-y-3">
      <Button
        variant={active ? 'destructive' : 'default'}
        onClick={() => {
          setError(null);
          setActive((value) => !value);
        }}
      >
        {active ? <CircleStop className="size-4" /> : <Camera className="size-4" />}
        {active ? 'توقف اسکنر دوربین' : 'اسکن با دوربین'}
      </Button>
      {error ? <Alert className="border-destructive/40 text-destructive">{error}</Alert> : null}
      {active ? (
        <div className="relative max-w-[360px] overflow-hidden rounded-lg border-2 border-primary">
          <video ref={videoRef} muted playsInline className="block w-full" />
          <p className="absolute bottom-1 start-2 text-xs text-white drop-shadow">
            بارکد را مقابل دوربین بگیرید
          </p>
        </div>
      ) : null}
    </div>
  );
}
