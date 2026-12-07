'use client';

import dynamic from 'next/dynamic';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

const LoginDialogContent = dynamic(() => import('./login-dialog-content'), {
  ssr: false,
  loading: () => null,
});

export type LoginDialogContextValue = {
  /** Open the login modal; runs onSuccess after a successful login. */
  openLogin: (onSuccess?: () => void) => void;
};

export const LoginDialogContext = createContext<LoginDialogContextValue | null>(null);

export function useLoginDialog(): LoginDialogContextValue {
  const ctx = useContext(LoginDialogContext);
  if (!ctx) throw new Error('useLoginDialog must be used within LoginDialogProvider');
  return ctx;
}

export function LoginDialogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const onSuccessRef = useRef<(() => void) | null>(null);

  const openLogin = useCallback((onSuccess?: () => void) => {
    onSuccessRef.current = onSuccess ?? null;
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    onSuccessRef.current = null;
    setOpen(false);
  }, []);

  const handleSuccess = useCallback(() => {
    const callback = onSuccessRef.current;
    onSuccessRef.current = null;
    setOpen(false);
    callback?.();
  }, []);

  const value = useMemo(() => ({ openLogin }), [openLogin]);

  return (
    <LoginDialogContext.Provider value={value}>
      {children}
      {open ? <LoginDialogContent open={open} onClose={close} onSuccess={handleSuccess} /> : null}
    </LoginDialogContext.Provider>
  );
}
