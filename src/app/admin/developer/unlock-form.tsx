'use client';

import { useActionState } from 'react';
import { LoaderCircle, LockKeyholeOpen } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { unlockDeveloperPages } from './actions';

interface UnlockFormProps {
  nextPath: string;
}

export default function UnlockForm({ nextPath }: UnlockFormProps) {
  const [state, formAction, pending] = useActionState(unlockDeveloperPages, { error: '' });

  return (
    <form action={formAction} className="max-w-[420px] space-y-4">
      <input type="hidden" name="next" value={nextPath} />
      <div className="space-y-2">
        <Label htmlFor="developer-password">رمز توسعه‌دهنده</Label>
        <Input
          id="developer-password"
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          aria-invalid={Boolean(state?.error)}
          aria-describedby={state?.error ? 'developer-password-error' : undefined}
          required
        />
        {state?.error ? (
          <Alert
            id="developer-password-error"
            role="alert"
            className="border-destructive/30 bg-destructive/10 text-destructive"
          >
            {state.error}
          </Alert>
        ) : null}
      </div>
      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <LockKeyholeOpen aria-hidden="true" className="size-4" />
        )}
        {pending ? 'در حال بررسی...' : 'باز کردن'}
      </Button>
      <p className="text-xs leading-6 text-muted-foreground">
        این دسترسی فقط برای همین مرورگر فعال می شود.
      </p>
    </form>
  );
}
