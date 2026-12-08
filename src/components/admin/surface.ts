/**
 * The admin list-page toolkit, in one import.
 *
 * Pages should reach for these rather than restating card chrome, Persian
 * number formatting or a responsive table strategy — those are the three things
 * the four list pages each reinvented, and the reason they stopped looking like
 * one product.
 */

export {
  ADMIN_CARD_RADIUS,
  ADMIN_GAP,
  ADMIN_PAGE_BLOCK_PADDING,
  ADMIN_PAGE_PADDING,
  ADMIN_TABLE_BREAKPOINT,
  adminCardPadding,
  adminCardSx,
  adminReadoutSx,
  adminFullTextSx,
  faNumber,
  faPercent,
  faToman,
} from './admin-tokens';

export {
  AdminCard,
  AdminEmptyState,
  AdminPage,
  AdminPageHeader,
  type AdminCardProps,
  type AdminEmptyStateProps,
  type AdminPageHeaderProps,
  type AdminPageProps,
} from './page-shell';

export { default as AdminDataList } from './data-list';
export type {
  AdminDataListProps,
  DataColumn,
  DataColumnRole,
  DataListSelection,
} from './data-list';

export { default as StatTile, type StatTileProps } from './stat-tile';
export { default as StatusBadge, type StatusBadgeProps, type StatusTone } from './status-badge';
export {
  AdminBulkBar,
  AdminFilterPanel,
  type AdminBulkBarProps,
  type AdminFilterPanelProps,
} from './toolbars';

export {
  AdminShadcnBridge,
  adminClasses,
  adminShadcnClasses,
  type AdminShadcnBridgeProps,
} from './admin-shadcn-bridge';
