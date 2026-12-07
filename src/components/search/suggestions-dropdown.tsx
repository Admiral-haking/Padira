'use client';

import { Box, List, ListItemButton, Paper, Typography } from '@mui/material';
import type { SearchSuggestion } from '@/services/search/search-suggestion-types';

const SearchGlyph = (
  <svg width={18} height={18} viewBox="0 0 24 24">
    <path
      fill="currentColor"
      d="M20.313 11.157a9.157 9.157 0 1 1-18.313 0a9.157 9.157 0 0 1 18.313 0"
      opacity={0.5}
    />
    <path
      fill="currentColor"
      d="m17.1 18.122l3.666 3.666a.723.723 0 0 0 1.023-1.022L18.122 17.1a9 9 0 0 1-1.022 1.022"
    />
  </svg>
);

type Props = {
  suggestions: SearchSuggestion[];
  activeIndex: number;
  onHover: (index: number) => void;
  onSelect: (suggestion: SearchSuggestion) => void;
};

export default function SuggestionsDropdown({
  suggestions,
  activeIndex,
  onHover,
  onSelect,
}: Props) {
  return (
    <Paper
      elevation={0}
      sx={{
        position: 'absolute',
        top: 'calc(100% + 4px)',
        left: 0,
        right: 0,
        zIndex: (theme) => theme.zIndex.modal,
        borderRadius: 1,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        boxShadow: 'var(--mui-shadows-2)',
        overflowY: 'auto',
        maxHeight: { xs: 'min(52dvh, 420px)', lg: 420 },
      }}
    >
      <List disablePadding>
        {suggestions.map((suggestion, index) => (
          <ListItemButton
            key={`${suggestion.kind}:${suggestion.text}:${index}`}
            selected={index === activeIndex}
            onMouseEnter={() => onHover(index)}
            onClick={() => onSelect(suggestion)}
            sx={{ gap: 0.75, py: 0.6 }}
          >
            {suggestion.imageUrl ? (
              <Box
                component="img"
                src={suggestion.imageUrl}
                alt=""
                loading="lazy"
                sx={{
                  width: 32,
                  height: 32,
                  objectFit: 'contain',
                  borderRadius: 1,
                  flexShrink: 0,
                  bgcolor: 'action.hover',
                }}
              />
            ) : (
              <Box
                sx={{
                  width: 32,
                  height: 32,
                  flexShrink: 0,
                  display: 'grid',
                  placeItems: 'center',
                  color: 'text.disabled',
                }}
              >
                {SearchGlyph}
              </Box>
            )}
            <Typography
              variant="body2"
              sx={{
                flex: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {suggestion.text}
            </Typography>
            {suggestion.kind === 'query' && (
              <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                جست‌وجو
              </Typography>
            )}
          </ListItemButton>
        ))}
      </List>
    </Paper>
  );
}
