'use client';

import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { CameraAltRounded, StopCircleRounded } from '@mui/icons-material';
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
      <Alert severity="info" variant="outlined">
        اسکنر دوربین در این مرورگر پشتیبانی نمی‌شود؛ از فیلد بارکد یا اسکنر سخت‌افزاری استفاده کنید.
      </Alert>
    );
  }

  return (
    <Stack spacing={1}>
      <Button
        variant={active ? 'outlined' : 'contained'}
        color={active ? 'error' : 'primary'}
        startIcon={active ? <StopCircleRounded /> : <CameraAltRounded />}
        onClick={() => {
          setError(null);
          setActive((value) => !value);
        }}
      >
        {active ? 'توقف اسکنر دوربین' : 'اسکن با دوربین'}
      </Button>
      {error && <Alert severity="error">{error}</Alert>}
      {active && (
        <Box
          sx={{
            position: 'relative',
            borderRadius: 1,
            overflow: 'hidden',
            border: '2px solid',
            borderColor: 'primary.main',
            maxWidth: 360,
          }}
        >
          <video ref={videoRef} muted playsInline style={{ width: '100%', display: 'block' }} />
          <Typography
            variant="caption"
            sx={{ position: 'absolute', bottom: 4, insetInlineStart: 8, color: 'common.white' }}
          >
            بارکد را مقابل دوربین بگیرید
          </Typography>
        </Box>
      )}
    </Stack>
  );
}
