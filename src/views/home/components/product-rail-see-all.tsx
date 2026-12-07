import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { Box, Typography } from '@mui/material';
import Link from 'next/link';

export default function ProductRailSeeAll({ href }: { href: string }) {
  return (
    <Box
      component={Link}
      href={href}
      sx={{
        display: 'flex',
        height: '100%',
        minHeight: 300,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-around',
        borderRadius: 1,
        bgcolor: '#2e2e2e',
        p: 3,
        color: 'common.white',
        textDecoration: 'none',
        '&:focus-visible': {
          outline: '3px solid',
          outlineColor: 'secondary.main',
          outlineOffset: 2,
        },
      }}
    >
      <Typography sx={{ fontSize: { xs: 14, md: 16 }, fontWeight: 600, whiteSpace: 'nowrap' }}>
        مشاهده همه
      </Typography>
      <Box
        sx={{
          display: 'grid',
          placeItems: 'center',
          border: '1px solid #535353',
          borderRadius: 1.5,
          p: 1.5,
        }}
      >
        <ArrowBackRoundedIcon />
      </Box>
    </Box>
  );
}
