'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useState } from 'react';
import {
  TableContainer,
  Alert,
  Button,
  Chip,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { PlayArrowRounded, TaskAltRounded } from '@mui/icons-material';

type Workflow = {
  _id: string;
  type: string;
  code: string;
  status: string;
  priority: number;
  warehouseCode: string;
  sourceRef?: string;
  notes?: string;
  lines?: Array<{ sku?: string; barcode?: string; quantity: number; status?: string }>;
  createdAt: string;
};

type WorkflowResponse = {
  items: Workflow[];
  total: number;
  page: number;
  limit: number;
};

const typeOptions = [
  'all',
  'receiving',
  'quality-control',
  'put-away',
  'transfer',
  'allocation',
  'picking',
  'packing',
  'shipping',
  'cycle-count',
  'blocked-stock',
  'replenishment',
  'iot',
  'voice-picking',
];

export default function WmsWorkflowBoard() {
  const [data, setData] = useState<WorkflowResponse | null>(null);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const url = useMemo(() => {
    const params = new URLSearchParams({ limit: '25', type, status });
    if (q.trim()) params.set('q', q.trim());
    return `/api/admin/wms/workflows?${params.toString()}`;
  }, [q, status, type]);

  async function load() {
    setLoading(true);
    try {
      const response = await axiosRequest(url, { credentials: 'include' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'خطا در دریافت عملیات‌ها');
      setData(payload);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'خطا در دریافت عملیات‌ها',
      });
    } finally {
      setLoading(false);
    }
  }

  async function transition(id: string, nextStatus: string) {
    setMessage(null);
    const response = await axiosRequest(`/api/admin/wms/workflows/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setMessage({ type: 'error', text: payload.error || 'تغییر وضعیت ناموفق بود' });
      return;
    }
    setMessage({ type: 'success', text: 'وضعیت عملیات بروزرسانی شد.' });
    await load();
  }

  useEffect(() => {
    void load();
  }, [url]);

  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Stack spacing={2} sx={{ p: 2 }}>
        <Typography variant="h6" fontWeight={900}>
          تابلوی عملیات‌ها
        </Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
          <TextField
            label="جستجو"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            fullWidth
          />
          <TextField
            select
            label="نوع"
            value={type}
            onChange={(event) => setType(event.target.value)}
            sx={{ minWidth: 210 }}
          >
            {typeOptions.map((item) => (
              <MenuItem key={item} value={item}>
                {item}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="وضعیت"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            sx={{ minWidth: 180 }}
          >
            {['all', 'open', 'planned', 'in-progress', 'blocked', 'completed', 'cancelled'].map(
              (item) => (
                <MenuItem key={item} value={item}>
                  {item}
                </MenuItem>
              ),
            )}
          </TextField>
        </Stack>
        {message && <Alert severity={message.type}>{message.text}</Alert>}
      </Stack>
      {loading && <LinearProgress />}
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>کد</TableCell>
              <TableCell>نوع</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell>اولویت</TableCell>
              <TableCell>لاین‌ها</TableCell>
              <TableCell>یادداشت</TableCell>
              <TableCell>عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(data?.items ?? []).map((item) => (
              <TableRow key={item._id} hover>
                <TableCell>{item.code}</TableCell>
                <TableCell>{item.type}</TableCell>
                <TableCell>
                  <Chip label={item.status} size="small" />
                </TableCell>
                <TableCell>{item.priority}</TableCell>
                <TableCell>{item.lines?.length ?? 0}</TableCell>
                <TableCell>{item.notes || item.sourceRef || '-'}</TableCell>
                <TableCell>
                  <Stack direction="row" spacing={1}>
                    <Button
                      size="small"
                      startIcon={<PlayArrowRounded />}
                      disabled={item.status === 'in-progress' || item.status === 'completed'}
                      onClick={() => transition(item._id, 'in-progress')}
                    >
                      شروع
                    </Button>
                    <Button
                      size="small"
                      color="success"
                      startIcon={<TaskAltRounded />}
                      disabled={item.status === 'completed'}
                      onClick={() => transition(item._id, 'completed')}
                    >
                      تکمیل
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}
