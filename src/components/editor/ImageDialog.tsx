'use client';

import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type ImageDialogProps = {
  open: boolean;
  initialSrc?: string;
  initialAlt?: string;
  onClose: () => void;
  onSubmit: (options: { src: string; alt?: string }) => void;
};

export function ImageDialog({ open, initialSrc, initialAlt, onClose, onSubmit }: ImageDialogProps) {
  const [src, setSrc] = useState(initialSrc ?? '');
  const [alt, setAlt] = useState(initialAlt ?? '');
  const titleId = useId();
  const descriptionId = useId();
  const srcId = useId();
  const altId = useId();

  useEffect(() => {
    if (open) {
      setSrc(initialSrc ?? '');
      setAlt(initialAlt ?? '');
    }
  }, [open, initialSrc, initialAlt]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedSrc = src.trim();
    if (!trimmedSrc) return;
    onSubmit({ src: trimmedSrc, alt: alt.trim() || undefined });
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogOverlay />
      <DialogContent aria-labelledby={titleId} aria-describedby={descriptionId} className="max-w-md">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1">
            <DialogTitle id={titleId}>Insert Image</DialogTitle>
            <DialogDescription id={descriptionId}>Add an image by URL and provide optional alternative text.</DialogDescription>
          </div>
          <div className="space-y-2">
            <Label htmlFor={srcId}>Image URL</Label>
            <Input
              id={srcId}
              autoFocus
              placeholder="https://example.com/image.jpg"
              value={src}
              onChange={(event) => setSrc(event.target.value)}
              type="url"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={altId}>Alt text</Label>
            <Input
              id={altId}
              placeholder="Describe the image"
              value={alt}
              onChange={(event) => setAlt(event.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!src.trim()}>Insert</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
