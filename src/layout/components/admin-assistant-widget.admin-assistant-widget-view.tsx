'use client';
import { Bot, GripVertical, QrCode, Search, X } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { BUTTON_SIZE, quickLinks } from './admin-assistant-widget';

import type { useAdminAssistantWidgetController } from './admin-assistant-widget.admin-assistant-widget-controller';

type Model = ReturnType<typeof useAdminAssistantWidgetController>;

export function renderAdminAssistantWidget(model: Model) {
  const {
    pathname,
    open,
    setOpen,
    query,
    setQuery,
    position,
    panelRef,
    filteredMenu,
    startDrag,
    toggleOpen,
    openBarcode,
    panelMaxHeight,
    panelTop,
    panelLeft,
    panelRight,
  } = model;
  return (
    <div
      data-admin-assistant-anchor
      style={{
        left: position.x,
        top: position.y,
        position: 'fixed',
        zIndex: 1200,
        width: BUTTON_SIZE,
        height: BUTTON_SIZE,
        touchAction: 'none',
      }}
    >
      {open && (
        <div
          id="admin-assistant-panel"
          role="dialog"
          aria-labelledby="admin-assistant-title"
          ref={panelRef}
          style={{
            top: panelTop,
            left: panelLeft,
            right: panelRight,
            maxHeight: panelMaxHeight,
          }}
          className="fixed z-[1200] max-h-[calc(100dvh-16px)] w-[292px] max-w-[calc(100vw-16px)] overflow-auto rounded-lg border border-border bg-card text-card-foreground shadow-xl sm:w-[330px]"
        >
          <div
            onPointerDown={(event) => startDrag(event, true)}
            className="flex cursor-grab items-center gap-2 px-3 py-2 [touch-action:none]"
          >
            <GripVertical aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <h2 id="admin-assistant-title" className="min-w-0 flex-1 text-sm font-extrabold">
              دستیار پنل
            </h2>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8 shrink-0"
              onClick={() => setOpen(false)}
              aria-label="بستن دستیار"
            >
              <X aria-hidden="true" className="size-4" />
            </Button>
          </div>
          <Separator />
          <div className="space-y-3 p-3">
            <div className="grid grid-cols-2 gap-2">
              {quickLinks.map((item) => (
                <Button
                  key={item.href}
                  asChild
                  size="sm"
                  variant={pathname === item.href ? 'secondary' : 'outline'}
                  className="h-auto min-h-9 min-w-0 whitespace-normal px-2 py-1.5 leading-5"
                >
                  <Link href={item.href}>
                    {item.icon}
                    <span>{item.title}</span>
                  </Link>
                </Button>
              ))}
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full justify-start"
              onClick={openBarcode}
            >
              <QrCode aria-hidden="true" className="size-4" />
              باز کردن بارکدگیری
            </Button>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="جست‌وجوی بخش‌های پنل"
                aria-label="جست‌وجوی بخش‌های پنل"
                className="h-9 pe-9"
              />
            </div>
            <div className="space-y-1">
              {filteredMenu.map((item) => (
                <Button
                  key={item.href}
                  asChild
                  size="sm"
                  variant={pathname === item.href ? 'secondary' : 'ghost'}
                  className="h-auto min-h-9 w-full justify-start whitespace-normal text-right"
                >
                  <Link href={item.href}>
                    {item.icon ? (
                      <span className="flex shrink-0 items-center">{item.icon}</span>
                    ) : null}
                    <span className="min-w-0 flex-1 text-start">{item.title}</span>
                  </Link>
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}
      <Button
        type="button"
        size="icon"
        variant="default"
        onClick={toggleOpen}
        onPointerDown={startDrag}
        aria-label="دستیار پنل مدیریت"
        aria-expanded={open}
        aria-controls={open ? 'admin-assistant-panel' : undefined}
        title="دستیار پنل"
        className={cn(
          'size-[58px] cursor-grab rounded-full shadow-lg',
          open && 'ring-2 ring-ring/30',
        )}
      >
        <Bot aria-hidden="true" className="size-6" />
      </Button>
    </div>
  );
}
