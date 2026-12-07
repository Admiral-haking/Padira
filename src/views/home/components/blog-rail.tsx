'use server';

import { Box } from '@mui/material';

import SectionCard from '@/components/section-card';
import BlogPostCard from '@/views/blog/components/post-card';
import { loadBlogIndex } from '@/views/blog/data';
import SectionLink from './section-link';

/** Four fills one desktop row without wrapping to a lonely fifth card. */
const MAX_POSTS = 4;

/**
 * Latest blog posts on the homepage.
 *
 * Reuses `BlogPostCard` rather than restating the card here: the blog index and
 * the homepage should present a post identically, and a second copy would drift.
 */
export default async function BlogRail() {
  const { posts } = await loadBlogIndex({});
  const items = posts.slice(0, MAX_POSTS);
  if (items.length === 0) return null;

  return (
    <SectionCard id="home-blog" title="مجله پادیرا" action={<SectionLink href="/blog" />} flush>
      <Box
        sx={{
          display: 'flex',
          gap: 1,
          overflowX: 'auto',
          scrollSnapType: 'x proximity',
          overscrollBehaviorInline: 'contain',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          // Tighter side padding on phones. 24px each side plus the card gap ate
          // most of a 375px screen, so the next card barely peeked in and the row
          // did not read as scrollable.
          px: { xs: 1.5, md: 2 },
          pb: { xs: 1.5, md: 2 },
          alignItems: 'stretch',
        }}
      >
        {items.map((post) => (
          <Box
            key={post.id}
            sx={{
              minWidth: 0,
              flex: {
                xs: '0 0 calc((100% - 2.4px) / 1.3)',
                sm: '0 0 calc((100% - 10.4px) / 2.3)',
              },
              '@media (min-width: 768px)': {
                flex: '0 0 calc((100% - 18.4px) / 3.3)',
              },
              '@media (min-width: 1024px)': {
                flex: '0 0 calc((100% - 24px) / 4)',
              },
              scrollSnapAlign: 'start',
            }}
          >
            <BlogPostCard post={post} compact />
          </Box>
        ))}
      </Box>
    </SectionCard>
  );
}
