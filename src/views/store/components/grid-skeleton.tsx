import { Box, Grid, Skeleton, Stack } from '@mui/material';

const PAGE_SIZE = 24;

function ProductCardSkeleton() {
  return (
    <Box
      sx={{
        height: '100%',
        borderRadius: 1,
        border: '1px solid',
        borderColor: 'divider',
        overflow: 'hidden',
        bgcolor: 'background.paper',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Image */}
      <Skeleton variant="rectangular" sx={{ width: '100%', aspectRatio: '1 / 1' }} />
      {/* Body: title, meta, price, button — mirrors the real card layout */}
      <Stack spacing={1} sx={{ p: 1.25, flexGrow: 1 }}>
        <Skeleton variant="text" sx={{ fontSize: 14, width: '90%' }} />
        <Skeleton variant="text" sx={{ fontSize: 14, width: '60%' }} />
        <Skeleton variant="text" sx={{ fontSize: 18, width: '45%', mt: 0.5 }} />
        <Skeleton variant="rounded" sx={{ width: '100%', height: 44, mt: 'auto' }} />
      </Stack>
    </Box>
  );
}

export default function StoreProductGridSkeleton() {
  return (
    <Grid container spacing={{ xs: 0.75, sm: 1, md: 1.25 }} alignItems="stretch">
      {new Array(PAGE_SIZE).fill(0).map((_, key) => (
        <Grid key={key} size={{ xs: 6, sm: 4, md: 3 }}>
          <ProductCardSkeleton />
        </Grid>
      ))}
    </Grid>
  );
}
