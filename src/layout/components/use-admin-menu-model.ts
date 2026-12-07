'use client';

import type { AuthUser } from '@/auth';
import { userHasPermission } from '@/auth/permissions';
import {
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { adminNavigationSectionFor, adminNavigationSectionForPath } from './admin-navigation';

export type AdminMenuItem = { title: string; href: string; icon: ReactNode };

type UseAdminMenuModelArgs = {
  user: AuthUser | null;
  pathname: string;
  menu: readonly AdminMenuItem[];
};

export function useAdminMenuModel({ user, pathname, menu }: UseAdminMenuModelArgs) {
  const [query, setQuery] = useState('');
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const activeSection = adminNavigationSectionForPath(pathname);

  useEffect(() => {
    setCollapsedSections((current) => ({ ...current, [activeSection]: false }));
  }, [activeSection]);

  const filteredMenu = useMemo(() => {
    const permittedMenu = menu.filter(
      (item) => item.href !== '/admin/accounting' || userHasPermission(user, 'accounting:read'),
    );
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return permittedMenu.filter((item) => item.title.toLocaleLowerCase().includes(normalizedQuery));
  }, [menu, query, user]);

  const menuItemsBySection = useMemo(() => {
    const grouped = new Map<string, AdminMenuItem[]>();
    for (const item of filteredMenu) {
      const section = adminNavigationSectionFor(item.href);
      const items = grouped.get(section) ?? [];
      items.push(item);
      grouped.set(section, items);
    }
    return grouped;
  }, [filteredMenu]);

  return {
    query,
    setQuery,
    collapsedSections,
    setCollapsedSections,
    filteredMenu,
    menuItemsBySection,
  } satisfies {
    query: string;
    setQuery: Dispatch<SetStateAction<string>>;
    collapsedSections: Record<string, boolean>;
    setCollapsedSections: Dispatch<SetStateAction<Record<string, boolean>>>;
    filteredMenu: AdminMenuItem[];
    menuItemsBySection: Map<string, AdminMenuItem[]>;
  };
}
