'use client';

import type { ReactNode } from 'react';
import { HelpCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { adminClasses, adminShadcnClasses } from './admin-shadcn-bridge';

/** Shared responsive frame for Padira's admin pages. */
export interface AdminPageProps {
  children: ReactNode;
  maxWidth?: 'lg' | 'xl' | false;
}

export function AdminPage({ children, maxWidth = 'xl' }: AdminPageProps) {
  const widthClass =
    maxWidth === false ? 'max-w-none' : maxWidth === 'lg' ? 'max-w-6xl' : 'max-w-[1440px]';
  return (
    <div className={adminClasses('mx-auto w-full px-3 py-5 sm:px-4 md:px-6 md:py-7', widthClass)}>
      <div className="min-w-0 space-y-4 md:space-y-5">{children}</div>
    </div>
  );
}

export interface AdminPageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  helpLabel?: string;
}

export function AdminPageHeader({
  title,
  subtitle,
  icon,
  actions,
  helpLabel,
}: AdminPageHeaderProps) {
  const resolvedHelpLabel = helpLabel || `راهنمای ${title}`;
  return (
    <header className="flex min-w-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-center gap-3">
        {icon ? (
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground [&_svg]:size-5"
          >
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          <h1 className="text-[1.15rem] font-extrabold leading-snug sm:text-[1.3rem] md:text-[1.45rem]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 text-sm leading-7 text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0"
          aria-label={resolvedHelpLabel}
          onClick={() => window.dispatchEvent(new CustomEvent('site-help:open'))}
        >
          <HelpCircle />
        </Button>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export interface AdminCardProps {
  children: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  disablePadding?: boolean;
  tone?: 'default' | 'warning';
}

export function AdminCard({
  children,
  title,
  description,
  actions,
  disablePadding = false,
  tone = 'default',
}: AdminCardProps) {
  const warned = tone === 'warning';
  const helpLabel = `راهنمای ${typeof title === 'string' ? title : 'این بخش'}`;
  return (
    <Card
      data-ui="admin-card"
      className={adminClasses(
        adminShadcnClasses.card,
        'min-w-0 overflow-hidden rounded-xl p-0',
        warned && 'border-warning/40 bg-warning/5',
      )}
    >
      {title || actions ? (
        <div className="flex flex-col justify-between gap-2 border-b px-4 py-3 sm:flex-row sm:items-center md:px-5">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1">
              {title ? <h2 className="font-bold">{title}</h2> : null}
              {title ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={helpLabel}
                  onClick={() => window.dispatchEvent(new CustomEvent('site-help:open'))}
                >
                  <HelpCircle />
                </Button>
              ) : null}
            </div>
            {description ? (
              <p className="mt-1 text-xs leading-6 text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={disablePadding ? 'min-w-0' : 'min-w-0 p-4 md:p-5'}>{children}</div>
    </Card>
  );
}

export interface AdminEmptyStateProps {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}

export function AdminEmptyState({ title, description, icon, action }: AdminEmptyStateProps) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 px-4 py-10 text-center md:py-14">
      {icon ? <span className="text-muted-foreground [&_svg]:size-10">{icon}</span> : null}
      <h2 className="font-bold">{title}</h2>
      {description ? (
        <p className="max-w-[420px] text-sm leading-7 text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
