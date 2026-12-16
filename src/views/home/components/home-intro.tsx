import ExpandableText from './expandable-text';

/** Supporting store description that follows the catalog sections. */
export default function HomeIntro({ appName, tagline }: { appName: string; tagline?: string }) {
  return (
    <section className="space-y-1 py-1">
      <h2 className="text-base font-bold leading-relaxed text-foreground md:text-lg">{appName}</h2>
      {/* Clamped with a "show more" so a long operator-written description does
          not stretch the bottom of the page — the toggle only appears when the
          text actually overflows. */}
      {tagline ? <ExpandableText lines={2}>{tagline}</ExpandableText> : null}
    </section>
  );
}
