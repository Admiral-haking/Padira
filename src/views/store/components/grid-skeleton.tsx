import { Box, Grid, Stack } from '@mui/material';
import { Skeleton as ShadcnSkeleton } from '@/components/ui/skeleton';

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
      <ShadcnSkeleton className="aspect-square w-full rounded-none" />
      {/* Body: title, meta, price, button — mirrors the real card layout */}
      <Stack spacing={1} sx={{ p: 1.25, flexGrow: 1 }}>
        <ShadcnSkeleton className="h-4 w-[90%]" />
        <ShadcnSkeleton className="h-4 w-[60%]" />
        <ShadcnSkeleton className="mt-1 h-5 w-[45%]" />
        <ShadcnSkeleton className="mt-auto h-11 w-full rounded-md" />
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
