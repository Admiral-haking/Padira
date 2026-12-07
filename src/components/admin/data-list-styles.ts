import type { SxProps, Theme } from '@mui/material';

/**
 * One list that becomes a table from tablet/desktop screens and remains cards
 * everywhere else.
 *
 * The four list pages each solved "a wide table on a 375px phone" differently,
 * and three of the four solved it badly:
 *
 *   products — 9 columns, no min-width, so the browser squeezed a 699px table
 *              into a 311px container: 261px-tall rows and a 63px-wide title.
 *   tracking — `minWidth: 1024` and nothing else, i.e. sideways scroll per row.
 *   orders   — a CSS-grid list that duplicated the customer/amount markup, once
 *              for `xs` and once for `md`, so the same text sat in the DOM twice.
 *   variants — the right idea (grid rows below md) but the mobile labels were
 *              written by hand inside each cell, so "موجودی اصلی" printed twice:
 *              once as the mobile label, once as the TextField's own label.
 *
 * The switch happens in CSS on a single DOM tree, not via `useMediaQuery`: a JS
 * breakpoint would render the desktop table on the server and swap after hydration,
 * which is a visible reflow on every load. One tree also means the row's text
 * exists exactly once, so screen readers and Ctrl+F see one copy.
 *
 * Cells carry `data-role`, which is what drives their placement in the mobile
 * card. Labels come from the column definition and are emitted by the renderer,
 * so a column can never disagree with its own header.
 */

export interface DataListStyleOptions {
  /** Desktop table min-width. Below md the list stays card-based. */
  minWidth: number;
  /** Mobile card field columns. Two fits most; one for wide editors. */
  mobileFieldColumns: 1 | 2;
  stickyHeader?: boolean;
}

export function dataListSx({
  minWidth,
  mobileFieldColumns,
  stickyHeader = true,
}: DataListStyleOptions): SxProps<Theme> {
  const fieldSpan = mobileFieldColumns === 1 ? '1 / -1' : 'auto';

  return {
    width: '100%',
    display: { xs: 'block', md: 'table' },
    tableLayout: { md: 'fixed' },
    borderCollapse: 'collapse',
    // The table min-width must not apply below md, or card layouts inherit it
    // and reintroduce the sideways scroll they exist to remove.
    minWidth: { xs: 0, md: minWidth },

    '& .admin-head': { display: { xs: 'none', md: 'table-header-group' } },
    '& .admin-head th': {
      boxSizing: 'border-box',
      position: stickyHeader ? 'sticky' : 'static',
      top: 0,
      zIndex: 2,
      bgcolor: 'background.paper',
      borderBottom: '1px solid',
      borderColor: 'divider',
      px: 0.875,
      py: 1.25,
      textAlign: 'start',
      whiteSpace: 'normal',
      overflowWrap: 'anywhere',
      fontSize: 11.5,
      fontWeight: 800,
      color: 'text.secondary',
    },

    '& .admin-head th[data-role="actions"]': {
      insetInlineEnd: 0,
      zIndex: 3,
    },

    '& .admin-body': {
      display: { xs: 'grid', md: 'table-row-group' },
      gap: { xs: 1.25, md: 0 },
      p: { xs: 1.25, md: 0 },
    },

    '& .admin-row': {
      display: { xs: 'grid', md: 'table-row' },
      gridTemplateColumns: {
        xs: 'minmax(0, 1fr)',
        // Sole purpose of the sm step: two 1fr columns at 600px+ are roomy enough
        // that a short value like "۲۱" sits alone on a 280px line.
        sm: `repeat(${mobileFieldColumns === 1 ? 2 : 3}, minmax(0, 1fr))`,
        md: 'none',
      },
      gap: { xs: 1.25, md: 0 },
      alignItems: 'start',
      // Anchors the mobile card's selection checkbox; see `data-role="select"`.
      position: { xs: 'relative', md: 'static' },
      p: { xs: 1.5, md: 0 },
      borderRadius: { xs: 1, md: 0 },
      border: { xs: '1px solid', md: 0 },
      borderColor: { xs: 'divider', md: 'transparent' },
      bgcolor: 'background.paper',
      '&:hover': { bgcolor: { md: 'action.hover' } },
    },

    '& .admin-row[data-tone="critical"]': {
      borderColor: { xs: 'rgba(var(--mui-palette-error-mainChannel) / 0.4)', md: 'transparent' },
      bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.06)',
      '&:hover': { bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.1)' },
    },

    '& .admin-cell': {
      boxSizing: 'border-box',
      display: { xs: 'block', md: 'table-cell' },
      minWidth: 0,
      overflowWrap: 'anywhere',
      px: { xs: 0, md: 0.875 },
      py: { xs: 0, md: 1 },
      borderBottom: { xs: 0, md: '1px solid' },
      borderColor: 'divider',
      verticalAlign: 'top',
      // A long chip, link or editor must be allowed to shrink inside its
      // mobile grid track instead of forcing the neighbouring field over it.
      '& > *': { minWidth: 0, maxWidth: '100%' },
      '& .MuiStack-root': { minWidth: 0, maxWidth: '100%' },
      '& .MuiTextField-root, & .MuiFormControl-root': { maxWidth: '100%' },
      '& .MuiButton-root': { maxWidth: '100%', whiteSpace: 'normal', overflowWrap: 'anywhere' },
    },

    // Field placement inside the mobile card. Desktop ignores all of it: the
    // cells are table-cells there and grid placement does not apply.
    '& .admin-cell[data-role="title"]': {
      gridColumn: '1 / -1',
      // Clears the absolutely-positioned checkbox in the card's top corner.
      // Spelled out rather than an `pe`-style shorthand: MUI's spacing aliases
      // cover the physical sides only, so `pe` would be passed through as an
      // unknown CSS property and silently dropped.
      paddingInlineEnd: { xs: 0, md: '10px' },
    },
    '& .admin-row[data-selectable="true"] .admin-cell[data-role="title"]': {
      paddingInlineEnd: { xs: '36px', md: '10px' },
    },
    '& .admin-cell[data-role="actions"]': {
      position: { md: 'sticky' },
      insetInlineEnd: { md: 0 },
      zIndex: { md: 1 },
      bgcolor: 'inherit',

      gridColumn: '1 / -1',
      justifySelf: { xs: 'stretch', md: 'auto' },
      mt: { xs: 0.5, md: 0 },
      pt: { xs: 1.25, md: 1.25 },
      borderTop: { xs: '1px solid', md: 0 },
      borderTopColor: 'divider',
      '& > .MuiStack-root': {
        width: '100%',
        flexWrap: 'wrap',
        rowGap: 0.5,
        columnGap: 0.5,
      },
      '& .MuiIconButton-root': { width: 40, height: 40, flexShrink: 0 },
    },
    // Pinned to the card corner rather than given a grid slot: as a grid item it
    // consumed an entire row for one 20px control, adding ~50px to every card.
    '& .admin-cell[data-role="select"]': {
      position: { xs: 'absolute', md: 'static' },
      insetInlineEnd: { xs: '4px', md: 'auto' },
      top: { xs: '4px', md: 'auto' },
      width: { xs: 'auto', md: 44 },
      px: 0,
      py: { xs: 0, md: 1 },
    },
    '& .admin-cell[data-role="default"]': { gridColumn: { xs: fieldSpan, md: 'auto' } },
    '& .admin-cell[data-role="wide"]': { gridColumn: '1 / -1' },
    // Metadata remains available on mobile with the same labels as other fields.
    '& .admin-cell[data-role="meta"]': { gridColumn: { xs: fieldSpan, md: 'auto' } },

    // Expanded panel under a row. On mobile the parent `tbody` is a grid, so it
    // is a grid item spanning the full width; on desktop it is a real table row.
    '& .admin-detail-row': { display: { xs: 'block', md: 'table-row' } },
    '& .admin-detail-cell': {
      display: { xs: 'block', md: 'table-cell' },
      minWidth: 0,
      p: { xs: 1.25, md: 2 },
      bgcolor: 'action.hover',
      borderRadius: { xs: 1, md: 0 },
      border: { xs: '1px solid', md: 0 },
      borderColor: 'divider',
      borderBottom: { md: '1px solid' },
      borderBottomColor: { md: 'divider' },
    },

    '& .admin-cell-label': {
      display: { xs: 'block', md: 'none' },
      mb: 0.5,
      fontSize: 11,
      fontWeight: 800,
      lineHeight: 1.6,
      color: 'text.secondary',
    },

    '& .MuiChip-root': { maxWidth: '100%' },
    '& .MuiChip-label': { minWidth: 0, overflowWrap: 'anywhere' },

    '& .admin-cell[data-align="end"]': { textAlign: { md: 'end' } },
    '& .admin-cell[data-align="center"]': { textAlign: { md: 'center' } },
  };
}
