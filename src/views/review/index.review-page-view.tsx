'use client';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Chip,
  Container,
  Divider,
  Rating,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { layoutStyles } from './index';

import type { useReviewPageController } from './index.review-page-controller';

type Model = ReturnType<typeof useReviewPageController>;

export function renderReviewPage(model: Model) {
  const {
    submitting,
    loading,
    verification,
    values,
    setValues,
    error,
    notice,
    hasEditableLines,
    hasRatedLines,
    handleLoad,
    handleSubmit,
  } = model;
  return (
    <Container maxWidth="md" sx={{ my: 4 }}>
      <Card variant="outlined" sx={{ overflow: 'hidden' }}>
        <CardHeader
          title="ثبت نظر برای خرید شما"
          subheader="لیست محصولات خریداری‌شده شما برای ثبت نظر نمایش داده می‌شود."
        />
        <CardContent>
          <Stack spacing={3}>
            {loading ? <Alert severity="info">در حال بارگذاری اطلاعات...</Alert> : null}
            {error ? (
              <Alert
                severity="error"
                action={
                  !loading ? (
                    <Button color="inherit" size="small" onClick={() => void handleLoad()}>
                      تلاش دوباره
                    </Button>
                  ) : null
                }
              >
                {error}
              </Alert>
            ) : null}
            {notice ? <Alert severity="success">{notice}</Alert> : null}

            <Divider />

            {verification ? (
              <Stack spacing={2}>
                <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                  <Chip label={`فاکتور ${verification.invoiceNumber}`} color="primary" />
                  {verification.customerName ? (
                    <Chip label={verification.customerName} variant="outlined" />
                  ) : null}
                </Stack>

                {verification.lines.length === 0 ? (
                  <Alert severity="info">محصولی برای این فاکتور یافت نشد.</Alert>
                ) : (
                  <>
                    {verification.lines.map((line) => {
                      const value = values[line.lineKey] ?? { rating: 0, comment: '' };
                      return (
                        <Box key={line.lineKey} sx={{ ...layoutStyles, p: 2 }}>
                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            alignItems={{ xs: 'flex-start', sm: 'center' }}
                            justifyContent="space-between"
                            gap={1}
                          >
                            <Stack spacing={0.5}>
                              <Typography fontWeight={700}>{line.productTitle}</Typography>
                              {line.variantSummary ? (
                                <Typography variant="body2" color="text.secondary">
                                  گزینه: {line.variantSummary}
                                </Typography>
                              ) : null}
                              {line.sku ? (
                                <Typography variant="caption" color="text.secondary">
                                  کد کالا: {line.sku}
                                </Typography>
                              ) : null}
                            </Stack>
                            <Button
                              component={Link}
                              href={`/product/${line.productSlug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              size="small"
                              variant="text"
                            >
                              مشاهده محصول
                            </Button>
                          </Stack>

                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            alignItems={{ xs: 'flex-start', sm: 'center' }}
                            gap={1}
                            sx={{ mt: 2 }}
                          >
                            <Typography variant="body2" fontWeight={700}>
                              امتیاز شما
                            </Typography>
                            <Rating
                              value={value.rating}
                              onChange={(_, next) =>
                                setValues((prev) => ({
                                  ...prev,
                                  [line.lineKey]: {
                                    ...value,
                                    rating: next ?? value.rating,
                                  },
                                }))
                              }
                              readOnly={line.alreadyReviewed}
                            />
                            {line.alreadyReviewed ? (
                              <Chip label="ثبت شده" color="success" size="small" />
                            ) : null}
                          </Stack>

                          <TextField
                            label="تجربه شما"
                            fullWidth
                            multiline
                            minRows={3}
                            sx={{ mt: 2 }}
                            value={value.comment}
                            onChange={(e) =>
                              setValues((prev) => ({
                                ...prev,
                                [line.lineKey]: { ...value, comment: e.target.value },
                              }))
                            }
                            placeholder="چطور بود؟ کیفیت، بسته‌بندی، ارسال و ..."
                            disabled={line.alreadyReviewed}
                          />
                        </Box>
                      );
                    })}

                    <Button
                      variant="contained"
                      color="primary"
                      onClick={handleSubmit}
                      disabled={submitting || !hasEditableLines || !hasRatedLines}
                      sx={{ alignSelf: 'flex-start' }}
                    >
                      {submitting ? 'در حال ارسال...' : 'ارسال نظرات'}
                    </Button>
                    {!hasEditableLines ? (
                      <Typography variant="body2" color="text.secondary">
                        نظری برای ثبت باقی نمانده است.
                      </Typography>
                    ) : !hasRatedLines ? (
                      <Typography variant="body2" color="text.secondary">
                        برای ارسال، حداقل به یک کالا امتیاز بدهید.
                      </Typography>
                    ) : null}
                  </>
                )}
              </Stack>
            ) : (
              <Typography color="text.secondary">
                در صورت معتبر بودن لینک، لیست محصولاتی که خریداری کرده‌اید نمایش داده می‌شود.
              </Typography>
            )}

            <Divider />
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
              <Button component={Link} href="/orders" variant="outlined">
                سفارش‌های من
              </Button>
              <Button component={Link} href="/store" color="inherit">
                بازگشت به فروشگاه
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Container>
  );
}
