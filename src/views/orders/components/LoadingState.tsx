import { Paper, Skeleton, Stack } from '@mui/material';

export default function LoadingState() {
  return (
    <Stack spacing={1}>
      {[0, 1].map((index) => (
        <Paper
          key={index}
          variant="outlined"
          sx={{ p: 1.25, borderRadius: 1, borderColor: 'divider' }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Skeleton variant="text" width={160} height={28} />
            <Skeleton variant="rounded" width={96} height={28} />
          </Stack>
          <Skeleton variant="text" width="40%" height={18} sx={{ mt: 1 }} />
          <Skeleton variant="rectangular" height={12} sx={{ mt: 2, borderRadius: 999 }} />
          <Skeleton variant="text" width="60%" height={18} sx={{ mt: 2 }} />
          <Skeleton variant="rectangular" height={48} sx={{ mt: 1, borderRadius: 1 }} />
        </Paper>
      ))}
    </Stack>
  );
}
