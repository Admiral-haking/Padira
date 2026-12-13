'use client';

import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type LinkDialogProps = {
  open: boolean;
  initialUrl?: string;
  onClose: () => void;
  onSubmit: (url: string) => void;
};

export function LinkDialog({ open, initialUrl, onClose, onSubmit }: LinkDialogProps) {
  const [url, setUrl] = useState(initialUrl ?? '');
  const titleId = useId();
  const descriptionId = useId();
  const inputId = useId();

  useEffect(() => {
    if (open) setUrl(initialUrl ?? '');
  }, [open, initialUrl]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(url.trim());
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogOverlay />
      <DialogContent aria-labelledby={titleId} aria-describedby={descriptionId} className="max-w-sm">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1">
            <DialogTitle id={titleId}>Add Link</DialogTitle>
            <DialogDescription id={descriptionId}>Paste the destination URL for the selected text.</DialogDescription>
          </div>
          <div className="space-y-2">
            <Label htmlFor={inputId}>URL</Label>
            <Input
              id={inputId}
              autoFocus
              placeholder="https://example.com"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              type="url"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit">Apply</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
