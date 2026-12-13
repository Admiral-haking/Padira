import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

export type FinancialTab = 'statements' | 'journal' | 'expense' | 'settlement' | 'cash' | 'period';

type FinancialTabsProps = {
  value: FinancialTab;
  onChange: (value: FinancialTab) => void;
};

const tabs: Array<{ value: FinancialTab; label: string }> = [
  { value: 'statements', label: 'صورت‌های مالی' },
  { value: 'journal', label: 'دفتر روزنامه' },
  { value: 'expense', label: 'هزینه‌ها' },
  { value: 'settlement', label: 'تسویه‌ها' },
  { value: 'cash', label: 'بانک و صندوق' },
  { value: 'period', label: 'دوره مالی' },
];

export function FinancialTabs({ value, onChange }: FinancialTabsProps) {
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as FinancialTab)}>
      <div className="overflow-x-auto border-y px-4 py-2">
        <TabsList className="h-auto min-w-max flex-nowrap">
          {tabs.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
    </Tabs>
  );
}
