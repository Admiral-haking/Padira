import ContextHelpButton from '@/components/help/context-help-button';

type CheckoutPageHeaderProps = {
  title: string;
  hint?: string;
};

export function CheckoutPageHeader({ title, hint }: CheckoutPageHeaderProps) {
  return (
    <header className="mb-2 space-y-1">
      <div className="flex items-center gap-2">
        <h1
          id="checkout-step-title"
          tabIndex={-1}
          className="scroll-mt-24 text-xl font-black outline-none md:text-2xl"
          style={{ scrollMarginTop: 'calc(var(--top-promo-height, 0px) + 76px)' }}
        >
          {title}
        </h1>
        <ContextHelpButton label={title} />
      </div>
      {hint ? <p className="hidden text-sm text-muted-foreground sm:block">{hint}</p> : null}
    </header>
  );
}
