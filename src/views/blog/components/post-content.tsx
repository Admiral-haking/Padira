import { Box, Chip, Container, Paper, Stack } from '@mui/material';
import { sanitizeRichHtml } from '@/utils/sanitize-html';

const proseStyles = {
  '& > *': { marginBlock: 0 },
  '& > * + *': { marginBlockStart: { xs: 1.5, md: 2 } },
  '& h1': { fontSize: { xs: '1.7rem', md: '2rem' }, fontWeight: 800 },
  '& h2': { fontSize: { xs: '1.45rem', md: '1.7rem' }, fontWeight: 700 },
  '& h3': { fontSize: { xs: '1.25rem', md: '1.45rem' }, fontWeight: 600 },
  '& h4, & h5, & h6': { fontWeight: 600 },
  '& p, & li': { lineHeight: 1.85, fontSize: { xs: '0.94rem', md: '1rem' } },
  '& ul, & ol': {
    paddingInlineStart: { xs: 3, md: 4 },
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
  },
  '& blockquote': {
    paddingInlineStart: 3,
    borderInlineStart: '4px solid rgba(var(--mui-palette-primary-mainChannel) / 0.18)',
    fontStyle: 'italic',
    color: 'text.secondary',
  },
  '& a': { color: 'primary.main', textDecoration: 'underline', textUnderlineOffset: '0.35em' },
  '& img': { maxWidth: '100%', borderRadius: 1.5 },
  '& code': {
    fontFamily: "'JetBrains Mono', monospace",
    padding: '0.1rem 0.45rem',
    borderRadius: 1,
    backgroundColor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.08)',
    fontSize: '0.88rem',
  },
  '& pre': {
    padding: 2,
    borderRadius: 2,
    overflowX: 'auto',
    backgroundColor: 'rgba(var(--mui-palette-text-primaryChannel) / 0.92)',
    color: 'common.white',
    fontSize: '0.9rem',
    '& code': { backgroundColor: 'transparent', padding: 0, display: 'block' },
  },
  '& hr': { border: 'none', borderBottom: '1px solid', borderColor: 'divider' },
} as const;

type BlogPostContentProps = {
  content: string;
  tags: string[];
};

export default function BlogPostContent({ content, tags }: BlogPostContentProps) {
  return (
    <Container maxWidth="md" sx={{ py: { xs: 1.5, md: 2.5 } }}>
      <Paper
        elevation={0}
        sx={{
          px: { xs: 1.5, md: 2.5 },
          py: { xs: 2, md: 2.5 },
          borderRadius: 1.5,
          border: '1px solid',
          borderColor: 'divider',
          backgroundColor: 'var(--mui-palette-background-paper)',
        }}
      >
        <Box sx={proseStyles} dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(content) }} />
      </Paper>

      {tags.length > 0 ? (
        <Stack
          direction="row"
          flexWrap="wrap"
          useFlexGap
          spacing={0.75}
          sx={{ mt: 1.5, borderTop: '1px solid', borderColor: 'divider', pt: 1.5 }}
        >
          {tags.map((tag) => (
            <Chip
              key={tag}
              label={`#${tag}`}
              sx={{
                bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.08)',
                color: 'var(--mui-palette-primary-main)',
                fontWeight: 500,
              }}
            />
          ))}
        </Stack>
      ) : null}
    </Container>
  );
}
