/**
 * FAQPage JSON-LD. Renders approved question/answer pairs as schema.org FAQPage
 * so Google can show them as a rich result (extra SERP real estate → higher CTR).
 * Returns null when there are no items, so callers can drop it in unconditionally.
 *
 * Server component — emits a static <script>, no client JS.
 */
export type FaqEntry = { question: string; answer: string };

export function buildFaqJsonLd(
  items: FaqEntry[] | undefined | null,
): Record<string, unknown> | null {
  const valid = (items ?? []).filter((item) => item?.question?.trim() && item?.answer?.trim());
  if (!valid.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: valid.map((item) => ({
      '@type': 'Question',
      name: item.question.trim(),
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer.trim(),
      },
    })),
  };
}

export default function FaqJsonLd({ items }: { items: FaqEntry[] | undefined | null }) {
  const data = buildFaqJsonLd(items);
  if (!data) return null;
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
  );
}
