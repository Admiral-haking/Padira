'use client';

import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import type { HReport } from './types';

export function MiniReport({
  title,
  rows,
  value,
  color,
}: {
  title: string;
  rows: HReport[];
  value: (r: HReport) => string;
  color?: string;
}) {
  return (
    <Card variant="outlined" sx={{ flex: '1 1 320px', minWidth: 280 }}>
      <CardContent>
        <Typography fontWeight={700} mb={1}>
          {title}
        </Typography>
        {!rows.length ? (
          <Typography variant="caption" color="text.secondary">
            داده‌ای نیست.
          </Typography>
        ) : (
          <Stack spacing={0.75}>
            {rows.map((r, i) => (
              <Stack
                key={`${r.Code}-${i}`}
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                gap={1}
              >
                <Typography variant="body2" noWrap title={r.Name} sx={{ maxWidth: '60%' }}>
                  {r.Name}
                </Typography>
                <Typography
                  variant="body2"
                  fontWeight={600}
                  color={color}
                  sx={{ whiteSpace: 'nowrap' }}
                >
                  {value(r)}
                </Typography>
              </Stack>
            ))}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}

export function SearchBar({
  value,
  onChange,
  onSearch,
  loading,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  onSearch: () => void;
  loading: boolean;
  placeholder: string;
}) {
  return (
    <Stack direction="row" spacing={1.5}>
      <TextField
        size="small"
        fullWidth
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onSearch()}
      />
      <Button variant="contained" onClick={onSearch} disabled={loading}>
        {loading ? <CircularProgress size={18} color="inherit" /> : 'جست‌وجو'}
      </Button>
    </Stack>
  );
}

export function SimpleTable({
  head,
  rows,
  loading,
}: {
  head: string[];
  rows: (string | number)[][];
  loading: boolean;
}) {
  if (loading) {
    return (
      <Box textAlign="center" py={4}>
        <CircularProgress size={28} />
      </Box>
    );
  }
  if (!rows.length) {
    return (
      <Typography color="text.secondary" textAlign="center" py={4}>
        موردی برای نمایش نیست.
      </Typography>
    );
  }
  return (
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            {head.map((h) => (
              <TableCell key={h} sx={{ fontWeight: 700 }}>
                {h}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i} hover>
              {r.map((c, j) => (
                <TableCell
                  key={j}
                  sx={{ fontFamily: j === r.length - 1 ? 'monospace' : undefined }}
                >
                  {c}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
