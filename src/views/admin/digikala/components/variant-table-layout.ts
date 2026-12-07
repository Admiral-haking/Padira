import type { SxProps, Theme } from '@mui/material/styles';

export const dgkVariantTableSx: SxProps<Theme> = {
  width: '100%',
  minWidth: 0,
  tableLayout: 'fixed',
  '@media (max-width: 899.95px)': {
    display: 'block',
    '& thead': { display: 'none' },
    '& tbody': { display: 'grid', gap: 1 },
    '& tr': {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: 0.75,
      p: 1.25,
      borderBottom: 1,
      borderColor: 'divider',
      bgcolor: 'background.paper',
    },
    '& td': {
      display: 'flex',
      flexDirection: 'column',
      gap: 0.35,
      minWidth: 0,
      border: 0,
      p: 0.75,
      '&::before': {
        content: 'attr(data-label)',
        color: 'text.secondary',
        fontSize: '0.7rem',
        fontWeight: 700,
      },
    },
    '& td:first-of-type, & td:nth-of-type(3)': { gridColumn: '1 / -1' },
    '& td:first-of-type::before': { content: 'none' },
  },
  '& th, & td': {
    px: { xs: 0.75, sm: 1.25 },
    py: { xs: 1.25, sm: 1.75 },
    fontSize: { xs: '0.78rem', sm: '0.875rem' },
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    wordBreak: 'break-word',
    verticalAlign: 'top',
  },
};
