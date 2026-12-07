import type { Components, Theme } from '@mui/material/styles';

/** Shared table rules scoped to the admin theme, including dialogs. */
export const adminTableComponents: Components<Theme> = {
  MuiTableContainer: {
    defaultProps: {
      tabIndex: 0,
      role: 'region',
      'aria-label': 'جدول اطلاعات؛ برای دیدن همهٔ ستون‌ها افقی پیمایش کنید',
    },
    styleOverrides: {
      root: {
        minWidth: 0,
        maxWidth: '100%',
        overflowX: 'auto',
        overflowY: 'visible',
        WebkitOverflowScrolling: 'touch',
        overscrollBehaviorX: 'contain',
        border: '1px solid',
        borderColor: 'var(--mui-palette-divider)',
        borderRadius: 8,
        '&:focus-visible': { outline: '2px solid', outlineOffset: -2 },
        '@media print': {
          overflow: 'visible',
        },
      },
    },
  },
  MuiTable: {
    styleOverrides: {
      root: {
        minWidth: 0,
        width: '100%',
        tableLayout: 'fixed',
        '@media print': { minWidth: 0 },
      },
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: {
        verticalAlign: 'top',
        whiteSpace: 'normal',
        overflowWrap: 'anywhere',
        lineHeight: 1.8,
        padding: '8px 10px',
        fontSize: '0.8125rem',
        fontVariantNumeric: 'tabular-nums',
        '&[align="center"]': { textAlign: 'center' },
        '&[align="right"]': { textAlign: 'right' },
        '&[padding="checkbox"]': {
          width: 44,
          paddingLeft: 6,
          paddingRight: 6,
        },
        '& .MuiTypography-root': { overflowWrap: 'anywhere' },
        '& .MuiTypography-noWrap': {
          whiteSpace: 'normal',
          overflow: 'visible',
          textOverflow: 'clip',
        },
        '& .MuiChip-root': { maxWidth: '100%', height: 'auto', minHeight: 24 },
        '& .MuiChip-label': {
          whiteSpace: 'normal',
          overflowWrap: 'anywhere',
          lineHeight: 1.5,
          paddingTop: 2,
          paddingBottom: 2,
        },
        '& .MuiButton-root': {
          minHeight: 32,
          paddingLeft: 10,
          paddingRight: 10,
          fontSize: '0.75rem',
          whiteSpace: 'normal',
          lineHeight: 1.5,
        },
      },
      head: {
        paddingTop: 7,
        paddingBottom: 7,
        fontSize: '0.75rem',
        lineHeight: 1.6,
        backgroundColor: 'var(--mui-palette-background-paper)',
      },
    },
  },
};
