'use client';

import { Alert, Link, Stack, Typography } from '@mui/material';
import {
  buildProductCreationErrorLinks,
  splitProductCreationIssues,
} from './product-creation-shell-contract';
import type { ProductCreationFieldIssue } from './product-creation-workflow';

export function ProductCreationErrorSummary({ issues }: { issues: ProductCreationFieldIssue[] }) {
  const { blocking, pending } = splitProductCreationIssues(issues);
  const blockingLinks = buildProductCreationErrorLinks(blocking);
  const pendingLinks = buildProductCreationErrorLinks(pending);
  if (!blockingLinks.length && !pendingLinks.length && !pending.length) return null;
  return (
    <Stack spacing={1}>
      {blockingLinks.length ? (
        <Alert
          severity="error"
          role="alert"
          tabIndex={-1}
          aria-labelledby="product-creation-errors"
        >
          <Stack spacing={0.5}>
            <Typography
              id="product-creation-errors"
              component="h2"
              variant="subtitle2"
              fontWeight={800}
            >
              قبل از ادامه این موارد را اصلاح کنید
            </Typography>
            {blockingLinks.map((item) => (
              <Link
                key={item.id}
                href={`#${item.id}`}
                underline="hover"
                sx={{ width: 'fit-content' }}
              >
                {item.label}
              </Link>
            ))}
          </Stack>
        </Alert>
      ) : null}
      {pending.length ? (
        <Alert severity="warning" role="status" aria-labelledby="product-creation-pending">
          <Stack spacing={0.5}>
            <Typography
              id="product-creation-pending"
              component="h2"
              variant="subtitle2"
              fontWeight={800}
            >
              بخشی از اطلاعات هنوز آماده نیست
            </Typography>
            {pendingLinks.length ? (
              pendingLinks.map((item) => (
                <Link
                  key={item.id}
                  href={`#${item.id}`}
                  underline="hover"
                  sx={{ width: 'fit-content' }}
                >
                  {item.label}
                </Link>
              ))
            ) : (
              <Typography variant="body2">
                پس از آماده‌شدن اطلاعات مقصد دوباره بررسی کنید.
              </Typography>
            )}
          </Stack>
        </Alert>
      ) : null}
    </Stack>
  );
}
