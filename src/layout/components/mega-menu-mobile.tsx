'use client';
import { CategoryDocument } from '@/business/model-access/catalog/Category';
import CategoryIconFrame from '@/components/category/category-icon-frame';
import { Box, Button, Dialog, DialogContent, IconButton, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { useState } from 'react';

type Props = {
  categories: CategoryDocument[];
};

function mediaSource(mediaId: unknown): string | null {
  const value = String(mediaId ?? '').trim();
  return value ? `/api/media/${value}` : null;
}

function CategoryIcon({ item, size = 48 }: { item: CategoryDocument; size?: number }) {
  return (
    <CategoryIconFrame
      name={item.name}
      src={mediaSource(item.mediaId)}
      size={size}
      imageSizes={`${size}px`}
      sx={{
        borderRadius: 1.5,
        fontSize: Math.max(12, Math.round(size * 0.32)),
        boxShadow: 'none',
      }}
    />
  );
}

export default function MegaMenuMobile({ categories }: Props) {
  const [open, setOpen] = useState(false);

  const roots = categories.filter((x) => x.parentId === null);

  const [selected, setSelected] = useState('');

  const closeMenu = () => {
    setOpen(false);
    setSelected('');
  };

  const subs = categories.filter((x) => `${x.parentId}` === selected);

  return (
    <>
      <IconButton onClick={() => setOpen(true)} id="mega-btn-xs" aria-label="باز کردن منوی محصولات">
        <svg xmlns="http://www.w3.org/2000/svg" width={24} height={24} viewBox="0 0 24 24">
          <path
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth={1.5}
            d="M4 7h3m13 0h-9m9 10h-3M4 17h9m-9-5h16"
          ></path>
        </svg>
      </IconButton>

      <Dialog
        open={open}
        onClose={closeMenu}
        maxWidth={false}
        slotProps={{
          backdrop: {
            sx: {
              bgcolor: 'rgba(16, 16, 16, 0.26)',
            },
          },
          paper: {
            sx: {
              bgcolor: 'background.paper',
              backgroundImage: 'none',
              width: 'min(calc(100vw - 16px), 480px)',
              maxHeight: 'min(82dvh, 640px)',
              borderRadius: 2.25,
              border: '1px solid',
              borderColor: 'divider',
              boxShadow: '0 12px 36px rgba(16, 16, 16, 0.16)',
              overflow: 'hidden',
              m: 1,
              '& .MuiListItemButton-root, & .MuiButton-root': {
                borderRadius: 1.25,
                color: 'text.primary',
                fontWeight: 500,
                '&:hover': { bgcolor: 'action.hover' },
              },
              '& .MuiListItemText-primary': { fontSize: 15, fontWeight: 500 },
            },
          },
        }}
        sx={{
          '& .MuiDialog-container': {
            alignItems: 'flex-end',
            pb: 'calc(64px + env(safe-area-inset-bottom))',
          },
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          sx={{
            px: 2,
            py: 1,
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Typography sx={{ fontSize: { xs: 18, sm: 20 }, fontWeight: 800, lineHeight: 1.35 }}>
            {selected ? 'زیر‌دسته‌ها' : 'دسته‌بندی‌ها'}
          </Typography>

          <IconButton
            onClick={closeMenu}
            aria-label="بستن منو"
            sx={{
              width: 44,
              height: 44,
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'rgba(255,255,255,.82)',
              '&:hover': { bgcolor: 'common.white' },
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width={24} height={24} viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="m6.4 19l-1.4-1.4l5.6-5.6l-5.6-5.6l1.4-1.4l5.6 5.6l5.6-5.6l1.4 1.4l-5.6 5.6l5.6 5.6l-1.4 1.4l-5.6-5.6z"
              />
            </svg>
          </IconButton>
        </Stack>
        <DialogContent sx={{ p: { xs: 1.5, sm: 1.75 }, overflowY: 'auto' }}>
          <Box sx={{ mb: 1 }}>
            <Button
              onClick={closeMenu}
              LinkComponent={Link}
              href="/store"
              startIcon={storeIcon}
              variant="outlined"
              fullWidth
              sx={{ minHeight: 48, fontSize: 14, fontWeight: 750 }}
            >
              مشاهده همه محصولات
            </Button>
          </Box>
          {!selected ? (
            <MobileRootCategories roots={roots} setSelected={setSelected} />
          ) : (
            <MobileSubcategories
              roots={roots}
              subs={subs}
              categories={categories}
              selected={selected}
              setSelected={setSelected}
              closeMenu={closeMenu}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export const homeIcon = (
  <svg xmlns="http://www.w3.org/2000/svg" width={18} height={18} viewBox="0 0 24 24">
    <defs>
      <path id="SVG1WEi9bFG" d="M10.75 9.5a1.25 1.25 0 1 1 2.5 0a1.25 1.25 0 0 1-2.5 0"></path>
    </defs>
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="m21.532 11.586l-.782-.626v10.29H22a.75.75 0 0 1 0 1.5H2a.75.75 0 1 1 0-1.5h1.25V10.96l-.781.626a.75.75 0 1 1-.937-1.172l8.125-6.5a3.75 3.75 0 0 1 4.686 0l8.125 6.5a.75.75 0 1 1-.936 1.172M12 6.75a2.75 2.75 0 1 0 0 5.5a2.75 2.75 0 0 0 0-5.5m1.746 6.562c-.459-.062-1.032-.062-1.697-.062h-.098c-.665 0-1.238 0-1.697.062c-.491.066-.963.215-1.345.597s-.531.854-.597 1.345c-.062.459-.062 1.032-.062 1.697v4.299h7.5v-4.423c0-.612-.004-1.143-.062-1.573c-.066-.491-.215-.963-.597-1.345s-.853-.531-1.345-.597"
      clipRule="evenodd"
    ></path>
    <g fill="currentColor" fillRule="evenodd" clipRule="evenodd" opacity={0.5}>
      <use href="#SVG1WEi9bFG"></use>
      <use href="#SVG1WEi9bFG"></use>
    </g>
    <path
      fill="currentColor"
      d="M12.05 13.25c.664 0 1.237 0 1.696.062c.492.066.963.215 1.345.597s.531.853.597 1.345c.058.43.062.96.062 1.573v4.423h-7.5v-4.3c0-.664 0-1.237.062-1.696c.066-.492.215-.963.597-1.345s.854-.531 1.345-.597c.459-.062 1.032-.062 1.697-.062zM16 3h2.5a.5.5 0 0 1 .5.5v4.14l-3.5-2.8V3.5A.5.5 0 0 1 16 3"
      opacity={0.5}
    ></path>
  </svg>
);

export const storeIcon = (
  <svg xmlns="http://www.w3.org/2000/svg" width={18} height={18} viewBox="0 0 24 24">
    <path
      fill="currentColor"
      d="M14.5 21.991V18.5c0-.935 0-1.402-.201-1.75a1.5 1.5 0 0 0-.549-.549C13.402 16 12.935 16 12 16s-1.402 0-1.75.201a1.5 1.5 0 0 0-.549.549c-.201.348-.201.815-.201 1.75v3.491z"
    ></path>
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M5.732 12c-.89 0-1.679-.376-2.232-.967V14c0 3.771 0 5.657 1.172 6.828c.943.944 2.348 1.127 4.828 1.163h5c2.48-.036 3.885-.22 4.828-1.163C20.5 19.657 20.5 17.771 20.5 14v-2.966a3.06 3.06 0 0 1-5.275-1.789l-.073-.728a3.167 3.167 0 1 1-6.307.038l-.069.69A3.06 3.06 0 0 1 5.732 12m8.768 6.5v3.491h-5V18.5c0-.935 0-1.402.201-1.75a1.5 1.5 0 0 1 .549-.549C10.598 16 11.065 16 12 16s1.402 0 1.75.201a1.5 1.5 0 0 1 .549.549c.201.348.201.815.201 1.75"
      clipRule="evenodd"
      opacity={0.5}
    ></path>
    <path fill="currentColor" d="M9.5 2h5l.652 6.517a3.167 3.167 0 1 1-6.304 0z"></path>
    <path
      fill="currentColor"
      d="M3.33 5.351c.178-.89.267-1.335.448-1.696a3 3 0 0 1 1.889-1.548C6.057 2 6.51 2 7.418 2h2.083l-.725 7.245a3.06 3.06 0 1 1-6.044-.904zm17.34 0c-.178-.89-.267-1.335-.448-1.696a3 3 0 0 0-1.888-1.548C17.944 2 17.49 2 16.582 2H14.5l.725 7.245a3.06 3.06 0 1 0 6.043-.904z"
      opacity={0.7}
    ></path>
  </svg>
);

export const blogIcon = (
  <svg xmlns="http://www.w3.org/2000/svg" width={18} height={18} viewBox="0 0 24 24">
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M5.879 2.879C5 3.757 5 5.172 5 8v8c0 2.828 0 4.243.879 5.121C6.757 22 8.172 22 11 22h2c2.828 0 4.243 0 5.121-.879C19 20.243 19 18.828 19 16V8c0-2.828 0-4.243-.879-5.121C17.243 2 15.828 2 13 2h-2c-2.828 0-4.243 0-5.121.879M8.25 17a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 0 1.5H9a.75.75 0 0 1-.75-.75M9 12.25a.75.75 0 0 0 0 1.5h6a.75.75 0 0 0 0-1.5zM8.25 9A.75.75 0 0 1 9 8.25h6a.75.75 0 0 1 0 1.5H9A.75.75 0 0 1 8.25 9"
      clipRule="evenodd"
    ></path>
    <path
      fill="currentColor"
      d="M5.235 4.058C5 4.941 5 6.177 5 8v8c0 1.823 0 3.058.235 3.942L5 19.924c-.975-.096-1.631-.313-2.121-.803C2 18.243 2 16.828 2 14v-4c0-2.829 0-4.243.879-5.121c.49-.49 1.146-.707 2.121-.803zm13.53 15.884C19 19.058 19 17.822 19 16V8c0-1.823 0-3.059-.235-3.942l.235.018c.975.096 1.631.313 2.121.803C22 5.757 22 7.17 22 9.999v4c0 2.83 0 4.243-.879 5.122c-.49.49-1.146.707-2.121.803z"
      opacity={0.5}
    ></path>
  </svg>
);

function MobileRootCategories({
  roots,
  setSelected,
}: {
  roots: CategoryDocument[];
  setSelected: (id: string) => void;
}) {
  return (
    <Box
      sx={{
        mt: 1,
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' },
        gap: 1,
      }}
    >
      {roots.map((item) => (
        <Box
          key={`${item._id}`}
          component="button"
          type="button"
          onClick={() => setSelected(`${item._id}`)}
          sx={{
            minWidth: 0,
            minHeight: { xs: 116, sm: 112 },
            p: 1,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 1.25,
            bgcolor: 'background.paper',
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 0.75,
            transition: 'border-color .15s ease, background-color .15s ease',
            '&:hover': { borderColor: 'secondary.main', bgcolor: 'grey.100' },
          }}
        >
          <CategoryIcon item={item} />
          <Typography
            component="span"
            sx={{
              width: '100%',
              fontSize: 13,
              fontWeight: 750,
              lineHeight: 1.45,
              color: 'text.primary',
              textAlign: 'center',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {item.name}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function MobileSubcategories({
  roots,
  subs,
  categories,
  selected,
  setSelected,
  closeMenu,
}: {
  roots: CategoryDocument[];
  subs: CategoryDocument[];
  categories: CategoryDocument[];
  selected: string;
  setSelected: (id: string) => void;
  closeMenu: () => void;
}) {
  return (
    <Box sx={{ mt: 0.75 }}>
      <Box sx={{ mb: 1 }}>
        <Button onClick={() => setSelected('')} sx={{ minHeight: 44, px: 1.25, fontSize: 14 }}>
          بازگشت به دسته‌ها
        </Button>
      </Box>
      <Stack gap={1}>
        {subs.map((item) => (
          <Box
            key={item.path}
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1.5,
              overflow: 'hidden',
            }}
          >
            <Button
              fullWidth
              startIcon={<CategoryIcon item={item} size={48} />}
              onClick={closeMenu}
              LinkComponent={Link}
              href={`/store/${item.path}`}
              sx={{ minHeight: 56, justifyContent: 'flex-start', px: 1.25, minWidth: 0 }}
            >
              <Typography
                component="span"
                sx={{
                  minWidth: 0,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  fontSize: 14,
                  fontWeight: 750,
                  lineHeight: 1.45,
                }}
              >
                {item.name}
              </Typography>
            </Button>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 0.75,
                px: 1,
                pb: 1,
              }}
            >
              {categories
                .filter((x) => `${x.parentId}` === `${item._id}`)
                .map((x) => (
                  <Button
                    key={x.path}
                    size="small"
                    onClick={closeMenu}
                    LinkComponent={Link}
                    href={`/store/${x.path}`}
                    sx={{
                      justifyContent: 'flex-start',
                      minWidth: 0,
                      minHeight: 44,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: 'grey.50',
                      color: 'text.secondary',
                      fontSize: 13,
                    }}
                  >
                    <Typography
                      component="span"
                      sx={{
                        minWidth: 0,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        lineHeight: 1.45,
                      }}
                    >
                      {x.name}
                    </Typography>
                  </Button>
                ))}
            </Box>
          </Box>
        ))}
      </Stack>
      {subs.length === 0 ? (
        <Box
          component={Link}
          href={`/store/${roots.find((item) => `${item._id}` === selected)?.path ?? ''}`}
          onClick={closeMenu}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            p: 1.5,
            minHeight: 64,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            textDecoration: 'none',
            color: 'text.primary',
          }}
        >
          {roots.find((item) => `${item._id}` === selected) ? (
            <>
              <CategoryIcon
                item={roots.find((item) => `${item._id}` === selected) as CategoryDocument}
                size={48}
              />
              <Typography sx={{ fontSize: 14, fontWeight: 750 }}>
                مشاهده محصولات این دسته
              </Typography>
            </>
          ) : null}
        </Box>
      ) : null}
    </Box>
  );
}
