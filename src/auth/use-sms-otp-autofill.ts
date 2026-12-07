'use client';

import { useEffect } from 'react';

import { LOGIN_CODE_LENGTH, LOGIN_CODE_PATTERN } from './login-code-constants';

type SmsOtpCredential = {
  code?: string;
};

type SmsOtpCredentialRequestOptions = CredentialRequestOptions & {
  otp?: { transport: ['sms'] };
  signal?: AbortSignal;
};

function cleanOtpCode(value: string): string {
  return value.replace(/[^\d]/g, '').slice(0, LOGIN_CODE_LENGTH);
}

export function useSmsOtpAutofill({
  enabled,
  onCode,
}: {
  enabled: boolean;
  onCode: (code: string) => void;
}) {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || !('OTPCredential' in window)) {
      return;
    }

    const credentials = navigator.credentials;
    if (!credentials?.get) {
      return;
    }

    const controller = new AbortController();

    void credentials
      .get({
        otp: { transport: ['sms'] },
        signal: controller.signal,
      } as SmsOtpCredentialRequestOptions)
      .then((credential) => {
        const code = cleanOtpCode((credential as SmsOtpCredential | null)?.code ?? '');
        if (LOGIN_CODE_PATTERN.test(code)) {
          onCode(code);
        }
      })
      .catch(() => {
        // Browsers reject when the user ignores the prompt, navigates away, or
        // the SMS format is not Web OTP compatible. Manual entry still works.
      });

    return () => controller.abort();
  }, [enabled, onCode]);
}
