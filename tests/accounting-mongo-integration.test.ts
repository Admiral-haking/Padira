import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  createAndPostExpense,
  ensureDefaultChart,
  financialStatements,
  postJournal,
  reverseJournal,
} from '@/services/accounting/financialService';

const run = process.env.ACCOUNTING_INTEGRATION === '1' ? describe : describe.skip;

run('accounting MongoDB integration', () => {
  beforeAll(async () => {
    await ensureDefaultChart();
    await mongoose.connection.dropDatabase();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('posts, reports and reverses balanced journals against MongoDB', async () => {
    const accounts = await ensureDefaultChart();
    expect(accounts.length).toBeGreaterThan(10);
    const journal = await postJournal({
      date: new Date('2026-01-01T00:00:00Z'),
      description: 'integration sale',
      lines: [
        { accountCode: '1102', debit: 1_000 },
        { accountCode: '4101', credit: 1_000 },
      ],
    });
    let statements = await financialStatements();
    expect(statements.profitAndLoss.revenue).toBe(1_000);
    await reverseJournal(String(journal._id));
    statements = await financialStatements();
    expect(statements.profitAndLoss.revenue).toBe(0);
  }, 30_000);

  it('creates an expense and its journal atomically at the service boundary', async () => {
    await createAndPostExpense({
      title: 'اجاره',
      category: 'عملیاتی',
      amount: 250,
      date: new Date('2026-01-02T00:00:00Z'),
    });
    const statements = await financialStatements();
    expect(statements.profitAndLoss.expense).toBe(250);
  }, 30_000);
});
