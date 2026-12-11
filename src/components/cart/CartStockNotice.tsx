type CartStockNoticeProps = {
  severity: 'error' | 'warning';
  text: string;
};

export function CartStockNotice({ severity, text }: CartStockNoticeProps) {
  return (
    <span
      className={`mt-1 block text-xs font-bold leading-5 ${severity === 'error' ? 'text-destructive' : 'text-amber-700 dark:text-amber-400'}`}
    >
      {text}
    </span>
  );
}
