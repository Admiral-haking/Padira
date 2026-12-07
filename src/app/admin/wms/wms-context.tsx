'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Alert, Snackbar } from '@mui/material';

type Severity = 'success' | 'error' | 'info' | 'warning';
type Toast = { id: number; text: string; severity: Severity };

type WmsFeedback = {
  notify: (text: string, severity?: Severity) => void;
};

const WmsFeedbackContext = createContext<WmsFeedback | null>(null);

export function useWmsFeedback(): WmsFeedback {
  const ctx = useContext(WmsFeedbackContext);
  // Fall back to a no-op-with-console so components remain usable outside the provider.
  return ctx ?? { notify: (text) => console.warn('[wms] notify outside provider:', text) };
}

export function WmsFeedbackProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);

  const notify = useCallback((text: string, severity: Severity = 'info') => {
    setToast({ id: Date.now(), text, severity });
  }, []);

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <WmsFeedbackContext.Provider value={value}>
      {children}
      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={5000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        key={toast?.id}
      >
        {toast ? (
          <Alert
            severity={toast.severity}
            variant="filled"
            onClose={() => setToast(null)}
            sx={{ width: '100%' }}
          >
            {toast.text}
          </Alert>
        ) : undefined}
      </Snackbar>
    </WmsFeedbackContext.Provider>
  );
}
