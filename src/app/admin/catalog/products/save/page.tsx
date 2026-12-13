import { buildAdminMetadata } from '@/lib/admin-metadata';
import ProductSaveClient from './product-save-client';

const CREATE_TITLE = 'ایجاد محصول جدید';
const EDIT_TITLE = 'ویرایش محصول';

type SearchParams = Record<string, string | string[] | undefined>;

function resolveParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

export async function generateMetadata({ searchParams }: { searchParams?: Promise<SearchParams> }) {
  const id = resolveParam((await searchParams)?.id);
  const title = id ? EDIT_TITLE : CREATE_TITLE;
  return buildAdminMetadata(title);
}

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <ProductSaveClient />
    </main>
  );
}
