import { Avatar, Chip, Divider, Stack, Typography } from '@mui/material';

import type { Invoice } from '../orders-types';
import { cleanVariantSummary, formatPrice, getLineImageSrc, stringifyId } from '../orders-helpers';

export default function OrderLineItems({ order }: { order: Invoice }) {
  return (
    <Stack
      spacing={1.5}
      divider={<Divider flexItem sx={{ borderStyle: 'dashed', opacity: 0.6 }} />}
    >
      {order.lines.map((line, index) => (
        <Stack
          key={`${stringifyId(line.productId)}-${stringifyId(line.variantId)}-${index}`}
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
            <Avatar
              src={getLineImageSrc(line)}
              variant="rounded"
              sx={{
                width: 68,
                height: 68,
                borderRadius: 1,
                border: '1px solid rgba(var(--mui-palette-dividerChannel) / 0.8)',
                bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.06)',
              }}
            />
            <Stack spacing={0.5} sx={{ minWidth: 0 }}>
              <Typography
                variant="subtitle1"
                fontWeight={700}
                sx={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  lineHeight: 1.55,
                }}
              >
                {line.title}
              </Typography>
              {line.variantSummary ? (
                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                  {cleanVariantSummary(line.variantSummary)
                    .split(' / ')
                    .filter(Boolean)
                    .map((spec) => (
                      <Chip
                        key={spec}
                        label={spec}
                        size="small"
                        variant="outlined"
                        sx={{
                          height: 24,
                          fontSize: 12,
                          borderRadius: 1,
                          borderColor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.3)',
                          color: 'text.secondary',
                        }}
                      />
                    ))}
                </Stack>
              ) : null}
              <Typography variant="caption" color="text.secondary">
                {line.priceModel === 'fixed'
                  ? `تعداد: ${line.qty ?? 0}`
                  : `مقدار: ${line.requestedQty ?? 0} ${line.requestedUnit ?? line.unitOfMeasure ?? ''}`}
              </Typography>
            </Stack>
          </Stack>
          <Typography
            variant="subtitle1"
            fontWeight={700}
            sx={{ flexShrink: 0, alignSelf: { xs: 'flex-end', sm: 'center' } }}
          >
            {formatPrice(line.lineTotal)}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
}
