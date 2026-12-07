import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import { Button } from '@mui/material';
import Link from 'next/link';

/** The "see all" affordance shared by the homepage section cards. */
export default function SectionLink({
  href,
  label = 'مشاهده همه',
  tone = 'green',
}: {
  href: string;
  label?: string;
  tone?: 'green' | 'light' | 'flash';
}) {
  return (
    <Button
      component={Link}
      href={href}
      size="small"
      // The store accent is used as text/border for secondary actions and as a
      // filled surface only for the flash variant.
      variant="text"
      color={tone === 'light' || tone === 'flash' ? 'inherit' : 'secondary'}
      // Chevron points to the inline-end side, which RTL mirrors for us.
      endIcon={tone === 'flash' ? undefined : <ChevronLeftRoundedIcon sx={{ fontSize: 18 }} />}
      sx={{
        display: tone === 'flash' ? { xs: 'none', lg: 'inline-flex' } : 'inline-flex',
        flexShrink: 0,
        fontWeight: 600,
        fontSize: tone === 'flash' ? { lg: 16 } : { xs: 14, lg: 18 },
        whiteSpace: 'nowrap',
        // String, not `999`: in `sx` a numeric borderRadius is multiplied by
        // `shape.borderRadius` (8), which turns 999 into 7992px.
        borderRadius: tone === 'flash' ? 0.75 : 1,
        px: tone === 'flash' ? 2 : 0,
        minWidth: 0,
        width: tone === 'flash' ? 160 : 'auto',
        height: tone === 'flash' ? 48 : { xs: 20, lg: 40 },
        color: tone === 'light' || tone === 'flash' ? 'common.white' : 'secondary.main',
        background:
          tone === 'flash' ? 'linear-gradient(268deg, #B83232 0%, #8F1D1D 100%)' : undefined,
        '&:hover': {
          bgcolor: tone === 'flash' ? undefined : 'transparent',
          filter: tone === 'flash' ? 'brightness(.96)' : undefined,
          color: tone === 'light' || tone === 'flash' ? 'grey.200' : 'secondary.dark',
        },
      }}
    >
      {label}
    </Button>
  );
}
