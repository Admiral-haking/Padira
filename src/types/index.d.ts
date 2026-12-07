export type UserRole = 'admin' | 'manager' | 'staff' | 'customer';

export type Permission =
  | 'users:read'
  | 'users:write'
  | 'media:read'
  | 'media:write'
  | 'media:read:all'
  | 'products:read'
  | 'products:write'
  | 'orders:read'
  | 'orders:write'
  | 'accounting:read'
  | 'accounting:write'
  | 'accounting:admin'
  | 'holoo:read'
  | 'holoo:write'
  | 'promotions:write'
  | 'catalog:publish'
  | 'wms:read'
  | 'wms:write'
  | 'wms:admin'
  | 'integrations:admin'
  | 'voice:read'
  | 'voice:call'
  | 'voice:recordings'
  | 'voice:manage'
  | 'voice:routing'
  | 'ai:commerce:read'
  | 'ai:commerce:write';

export type MediaScope = 'avatar' | 'attachment' | 'gallery';

export type MediaKind = 'image' | 'file';

export interface AvatarVariantIds {
  originalId: string;
  mobileId: string;
  thumbId: string;
  groupId: string;
}
