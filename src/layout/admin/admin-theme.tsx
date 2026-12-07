'use client';

import { useMemo, type ReactNode } from 'react';
import { ThemeProvider, createTheme, useTheme } from '@mui/material/styles';
import { adminTableComponents } from './admin-table-theme';

/**
 * Scoped visual polish for the admin panel only.
 *
 * It extends the app's existing theme (inheriting palette, RTL, fonts) and adds
 * consistent component defaults — the admin panel uses the same hairline
 * surfaces, corner rhythm and motion rules as the storefront. Keeping this in
 * one scoped theme prevents individual admin pages from inventing their own
 * card and dialog language.
 */
export default function AdminTheme({ children }: { children: ReactNode }) {
  const parent = useTheme();

  const theme = useMemo(
    () =>
      createTheme(parent, {
        components: {
          ...adminTableComponents,
          MuiButtonBase: {
            styleOverrides: {
              root: {
                '&:focus-visible': {
                  outline: '2px solid var(--mui-palette-primary-main)',
                  outlineOffset: 2,
                },
              },
            },
          },
          MuiPaper: {
            styleOverrides: {
              root: {
                borderRadius: 8,
              },
            },
          },
          MuiCard: {
            defaultProps: { elevation: 0 },
            styleOverrides: {
              root: {
                borderRadius: 8,
                boxShadow: 'none',
                border: '1px solid var(--mui-palette-divider)',
              },
            },
          },
          MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: {
              root: {
                borderRadius: 8,
                textTransform: 'none',
                fontWeight: 700,
              },
            },
          },
          MuiChip: {
            styleOverrides: {
              root: { borderRadius: 999, fontWeight: 600 },
            },
          },
          MuiDialog: {
            styleOverrides: {
              container: { padding: 8 },
              paper: {
                margin: 8,
                maxHeight: 'calc(100% - 16px)',
                borderRadius: 8,
                overflow: 'hidden',
                '@media (max-width:600px)': {
                  margin: 0,
                  width: '100%',
                  maxWidth: '100%',
                  maxHeight: '100%',
                  borderRadius: '8px 8px 0 0',
                  alignSelf: 'flex-end',
                },
              },
            },
          },
          MuiDialogTitle: {
            styleOverrides: {
              root: {
                padding: '14px 52px 12px 16px',
                fontWeight: 700,
                minWidth: 0,
                overflowWrap: 'anywhere',
              },
            },
          },
          MuiDialogContent: {
            styleOverrides: {
              root: {
                padding: '16px',
                minWidth: 0,
                minHeight: 0,
                overflowX: 'hidden',
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                '&.MuiDialogContent-dividers': { paddingTop: 16 },
              },
            },
          },
          MuiDialogActions: {
            styleOverrides: {
              root: {
                gap: 8,
                flexWrap: 'wrap',
                padding: '12px 16px 16px',
                '& > :not(style) ~ :not(style)': { marginLeft: 0, marginRight: 0 },
                '@media (max-width:600px)': {
                  '& .MuiButton-root': { flex: '1 1 150px' },
                },
              },
            },
          },
          MuiTableHead: {
            styleOverrides: {
              root: { '& th': { fontWeight: 700 } },
            },
          },
        },
      }),
    [parent],
  );

  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
