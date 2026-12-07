'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import ThumbUpAltOutlinedIcon from '@mui/icons-material/ThumbUpAltOutlined';
import ThumbUpAltRoundedIcon from '@mui/icons-material/ThumbUpAltRounded';
import { Button, Typography } from '@mui/material';

type ReviewHelpfulButtonProps = {
  reviewId: string;
  initialCount: number;
};

const STORAGE_KEY = 'review-helpful-voted';

function readVoted(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function persistVoted(ids: Set<string>) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    /* ignore quota / privacy-mode errors */
  }
}

export default function ReviewHelpfulButton({ reviewId, initialCount }: ReviewHelpfulButtonProps) {
  const [count, setCount] = useState(initialCount);
  const [voted, setVoted] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setVoted(readVoted().has(reviewId));
  }, [reviewId]);

  const handleVote = async () => {
    if (voted || pending) return;
    setPending(true);
    setVoted(true);
    setCount((current) => current + 1);
    try {
      const res = await axios.post<{ data?: { helpfulCount?: number } }>(
        `/api/reviews/${reviewId}/helpful`,
      );
      if (typeof res.data?.data?.helpfulCount === 'number') {
        setCount(res.data.data.helpfulCount);
      }
      const ids = readVoted();
      ids.add(reviewId);
      persistVoted(ids);
    } catch {
      setVoted(false);
      setCount((current) => Math.max(0, current - 1));
    } finally {
      setPending(false);
    }
  };

  return (
    <Button
      size="small"
      variant="text"
      color={voted ? 'primary' : 'inherit'}
      disabled={pending}
      onClick={handleVote}
      startIcon={voted ? <ThumbUpAltRoundedIcon /> : <ThumbUpAltOutlinedIcon />}
      sx={{ mt: 1, px: 0.5 }}
    >
      <Typography variant="caption" fontWeight={600}>
        {voted ? 'مفید بود' : 'این نظر مفید بود؟'}
        {count > 0 ? ` (${count.toLocaleString('fa-IR')})` : ''}
      </Typography>
    </Button>
  );
}
