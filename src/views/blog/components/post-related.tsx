import { Box, Container, Divider, Stack, Typography } from '@mui/material';
import BlogPostCard from './post-card';
import type { BlogPostListItem } from '../data';

type BlogPostRelatedProps = {
  posts: BlogPostListItem[];
};

export default function BlogPostRelated({ posts }: BlogPostRelatedProps) {
  if (posts.length === 0) return null;

  return (
    <Container maxWidth="lg" sx={{ pb: { xs: 2, md: 3 } }}>
      <Stack spacing={1}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <Typography sx={{ fontSize: { xs: 16, md: 18 }, fontWeight: 700 }}>
            مطالب مرتبط
          </Typography>
          <Divider flexItem />
        </Stack>
        <Box>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
            {posts.map((item) => (
              <Box key={item.id} sx={{ flex: { md: 1 } }}>
                <BlogPostCard post={item} />
              </Box>
            ))}
          </Stack>
        </Box>
      </Stack>
    </Container>
  );
}
