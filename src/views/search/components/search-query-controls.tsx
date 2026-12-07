'use client';

import SearchRounded from '@mui/icons-material/SearchRounded';
import {
  Box,
  Chip,
  CircularProgress,
  InputBase,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import type { SearchScope, SiteSearchItem } from '../loaders';
import { TYPE_LABELS } from './search-result-card';

export function SearchInputBar({
  inputValue,
  loading,
  onInput,
}: {
  inputValue: string;
  loading: boolean;
  onInput: (value: string) => void;
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'grey.100',
        borderRadius: 1.5,
        p: 0.75,
        mb: 2,
        boxShadow: 'none',
      }}
    >
      <Stack direction="row" alignItems="center" gap={1}>
        {loading ? (
          <CircularProgress size={20} sx={{ mx: 1, flexShrink: 0, color: 'text.secondary' }} />
        ) : (
          <SearchRounded sx={{ color: 'text.secondary', mx: 1 }} />
        )}
        <InputBase
          fullWidth
          placeholder="جست‌وجو در کالاها، دسته‌بندی‌ها و محتوا..."
          value={inputValue}
          onChange={(event) => onInput(event.target.value)}
          sx={{ py: 0.75, fontSize: '1rem' }}
          autoFocus
          inputProps={{ autoComplete: 'off' }}
        />
      </Stack>
    </Paper>
  );
}

export function SearchSuggestions({
  quickSuggestions,
  recentSearches,
  onSearch,
}: {
  quickSuggestions: SiteSearchItem[];
  recentSearches: string[];
  onSearch: (value: string) => void;
}) {
  if (!quickSuggestions.length && !recentSearches.length) return null;
  return (
    <Paper
      elevation={0}
      sx={{
        mt: -0.5,
        mb: 2,
        p: 1.5,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        borderRadius: 1,
      }}
    >
      <Stack spacing={1.5}>
        {quickSuggestions.length ? <QuickSuggestions items={quickSuggestions} /> : null}
        {recentSearches.length ? (
          <RecentSearches items={recentSearches} onSearch={onSearch} />
        ) : null}
      </Stack>
    </Paper>
  );
}

function QuickSuggestions({ items }: { items: SiteSearchItem[] }) {
  return (
    <Box>
      <Typography variant="body2" fontWeight={700} sx={{ mb: 1 }}>
        پیشنهادهای سریع
      </Typography>
      <List disablePadding>
        {items.map((item) => (
          <ListItemButton
            key={`suggestion-${item.id}`}
            component={Link}
            href={item.url}
            sx={{ borderRadius: 1 }}
          >
            <ListItemText
              primary={item.title}
              secondary={TYPE_LABELS[item.entityType]}
              primaryTypographyProps={{ sx: { fontWeight: 600 } }}
              secondaryTypographyProps={{ sx: { fontSize: 12 } }}
            />
          </ListItemButton>
        ))}
      </List>
    </Box>
  );
}

function RecentSearches({
  items,
  onSearch,
}: {
  items: string[];
  onSearch: (value: string) => void;
}) {
  return (
    <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
      <Typography variant="body2" fontWeight={700}>
        جست‌وجوهای اخیر
      </Typography>
      {items.map((item) => (
        <Chip
          key={`recent-${item}`}
          label={item}
          size="small"
          onClick={() => onSearch(item)}
          clickable
          variant="outlined"
        />
      ))}
    </Stack>
  );
}

export function FallbackSuggestion({
  fallbackSuggestion,
  q,
  scope,
  onSearch,
}: {
  fallbackSuggestion: string | null;
  q: string;
  scope: SearchScope;
  onSearch: (value: string, scope: SearchScope) => void;
}) {
  if (!fallbackSuggestion || fallbackSuggestion === q) return null;
  return (
    <Paper
      elevation={0}
      sx={{
        mb: 2,
        p: 1.5,
        border: '1px solid rgba(var(--mui-palette-warning-mainChannel) / 0.22)',
        bgcolor: 'rgba(var(--mui-palette-warning-mainChannel) / 0.1)',
        borderRadius: 2.5,
      }}
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          نتیجه با عبارت نزدیک‌تر پیدا شد:
        </Typography>
        <Chip
          clickable
          color="warning"
          variant="outlined"
          label={fallbackSuggestion}
          onClick={() => onSearch(fallbackSuggestion, scope)}
        />
      </Stack>
    </Paper>
  );
}
