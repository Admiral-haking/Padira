import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { sanitizeRichHtml } from '@/utils/sanitize-html';

type BlogPostContentProps = {
  content: string;
  tags: string[];
};

const PROSE_CLASSES =
  '[&>*]:m-0 [&>*+*]:mt-5 md:[&>*+*]:mt-7 ' +
  '[&_h1]:text-3xl [&_h1]:font-extrabold ' +
  '[&_h2]:text-2xl [&_h2]:font-bold ' +
  '[&_h3]:text-xl [&_h3]:font-semibold ' +
  '[&_h4]:font-semibold [&_h5]:font-semibold [&_h6]:font-semibold ' +
  '[&_p]:text-[0.94rem] [&_p]:leading-[1.85] md:[&_p]:text-base ' +
  '[&_li]:text-[0.94rem] [&_li]:leading-[1.85] md:[&_li]:text-base ' +
  '[&_ul]:list-disc [&_ol]:list-decimal [&_ul]:ps-6 [&_ol]:ps-6 [&_ul]:space-y-2 [&_ol]:space-y-2 ' +
  '[&_blockquote]:border-s-4 [&_blockquote]:border-primary/20 [&_blockquote]:ps-4 [&_blockquote]:italic [&_blockquote]:text-muted-foreground ' +
  '[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 ' +
  '[&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl ' +
  '[&_code]:rounded-md [&_code]:bg-muted [&_code]:px-2 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-sm ' +
  '[&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-foreground [&_pre]:p-4 [&_pre]:text-sm [&_pre]:text-background ' +
  '[&_pre_code]:block [&_pre_code]:bg-transparent [&_pre_code]:p-0 ' +
  '[&_hr]:border-0 [&_hr]:border-b [&_hr]:border-border';

export default function BlogPostContent({ content, tags }: BlogPostContentProps) {
  return (
    <div className="mx-auto w-full max-w-4xl px-3 py-5 sm:px-4 md:py-8">
      <Card className="gap-0 rounded-2xl border-border bg-card px-4 py-6 shadow-none sm:px-6 md:px-10 md:py-9">
        <div
          dir="rtl"
          className={PROSE_CLASSES}
          dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(content) }}
        />
      </Card>

      {tags.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
          {tags.map((tag) => (
            <Badge key={tag} variant="secondary" className="bg-primary/10 font-medium text-primary">
              #{tag}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}
