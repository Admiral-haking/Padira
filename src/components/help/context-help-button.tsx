'use client';

import { HelpOutlineRounded } from '@mui/icons-material';
import { IconButton, Tooltip } from '@mui/material';

export default function ContextHelpButton({ label }: { label: string }) {
  return (
    <Tooltip title={`راهنمای ${label}`}>
      <IconButton
        size="small"
        aria-label={`راهنمای ${label}`}
        onClick={() => window.dispatchEvent(new CustomEvent('site-help:open'))}
        sx={{ color: 'text.secondary' }}
      >
        <HelpOutlineRounded fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}
