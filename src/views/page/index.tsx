import { Card, CardContent } from '@/components/ui/card';
import type { PageDocument } from '@/business/model-access/content/Page';
import { sanitizeRichHtml } from '@/utils/sanitize-html';

type SerializableDate = Date | string | null | undefined;

type PageViewProps = {
  page: Pick<PageDocument, 'title' | 'content' | 'publishedAt' | 'updatedAt'> & {
    createdAt?: SerializableDate;
  };
  jsonLd?: unknown;
};

const DATE_FORMATTER = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'long',
});

const TIME_FORMATTER = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'long',
  timeStyle: 'short',
});

function toDate(value: SerializableDate): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.valueOf()) ? null : value;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf()) ? null : parsed;
}

function formatDate(value: SerializableDate, withTime = false): string | null {
  const date = toDate(value);
  if (!date) return null;
  return withTime ? TIME_FORMATTER.format(date) : DATE_FORMATTER.format(date);
}

function serializeJsonLd(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

const richContentClassName = [
  'text-foreground [&>*]:m-0 [&>*+*]:mt-5 md:[&>*+*]:mt-7',
  '[&_h1]:text-3xl [&_h1]:font-bold md:[&_h1]:text-4xl',
  '[&_h2]:text-2xl [&_h2]:font-semibold md:[&_h2]:text-3xl',
  '[&_h3]:text-xl [&_h3]:font-semibold md:[&_h3]:text-2xl',
  '[&_h4]:font-semibold [&_h5]:font-semibold [&_h6]:font-semibold',
  '[&_p]:text-base [&_p]:leading-8 md:[&_p]:text-[1.05rem]',
  '[&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:ps-6',
  '[&_ol]:flex [&_ol]:list-decimal [&_ol]:flex-col [&_ol]:gap-2 [&_ol]:ps-6',
  '[&_li]:leading-8',
  '[&_blockquote]:border-s-4 [&_blockquote]:border-primary/20 [&_blockquote]:ps-4 [&_blockquote]:italic [&_blockquote]:text-muted-foreground',
  '[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4',
  '[&_img]:max-w-full [&_img]:rounded-lg [&_img]:shadow-sm',
  '[&_code]:rounded [&_code]:bg-primary/10 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-sm',
  '[&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-foreground [&_pre]:p-5 [&_pre]:text-sm [&_pre]:text-background',
  '[&_pre_code]:block [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-inherit',
  '[&_hr]:border-0 [&_hr]:border-b [&_hr]:border-border',
].join(' ');

export default function PageView({ page, jsonLd }: PageViewProps) {
  const publishedLabel = formatDate(page.publishedAt);
  const updatedLabel = formatDate(page.updatedAt, true);
  const createdLabel = formatDate(page.createdAt);
  const serializedJsonLd = serializeJsonLd(jsonLd);

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 md:py-14">
      <div className="space-y-6">
        <header className="space-y-3">
          <h1 className="text-3xl font-black sm:text-4xl">{page.title}</h1>
          <div className="flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-5">
            {publishedLabel ? <p>تاریخ انتشار: {publishedLabel}</p> : null}
            {updatedLabel ? <p>آخرین به‌روزرسانی: {updatedLabel}</p> : null}
            {!publishedLabel && createdLabel ? <p>ایجاد شده در: {createdLabel}</p> : null}
          </div>
        </header>

        <Card className="shadow-none">
          <CardContent className="px-5 py-6 sm:px-8 sm:py-10">
            <div
              className={richContentClassName}
              dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(page.content) }}
            />
          </CardContent>
        </Card>
      </div>

      {serializedJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializedJsonLd }}
        />
      ) : null}
    </article>
  );
}
