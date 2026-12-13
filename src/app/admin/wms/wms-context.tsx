'use client';

import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { toast } from 'sonner';

type Severity = 'success' | 'error' | 'info' | 'warning';

type WmsFeedback = {
  notify: (text: string, severity?: Severity) => void;
};

const WmsFeedbackContext = createContext<WmsFeedback | null>(null);

export function useWmsFeedback(): WmsFeedback {
  const ctx = useContext(WmsFeedbackContext);
  // Keep the components usable outside the admin provider during isolated rendering.
  return ctx ?? { notify: (text) => console.warn('[wms] notify outside provider:', text) };
}

export function WmsFeedbackProvider({ children }: { children: ReactNode }) {
  const notify = useCallback((text: string, severity: Severity = 'info') => {
    toast[severity](text);
  }, []);

  const value = useMemo(() => ({ notify }), [notify]);

  return <WmsFeedbackContext.Provider value={value}>{children}</WmsFeedbackContext.Provider>;
}
