'use client';

import ArrowBackIosNewRoundedIcon from '@mui/icons-material/ArrowBackIosNewRounded';
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  Grid,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import Image from 'next/image';
import Link from 'next/link';

import type { CategoryDocument } from '@/business/model-access/catalog/Category';
import type { useMegaMenuController } from './mega-menu.mega-menu-controller';

type Model = ReturnType<typeof useMegaMenuController>;

function mediaSource(mediaId: unknown): string | null {
  const value = String(mediaId ?? '').trim();
  return value ? `/api/media/${value}` : null;
}

function CategoryThumb({ item, size = 28 }: { item: CategoryDocument; size?: number }) {
  const src = mediaSource(item.mediaId);

  return (
    <Box
      sx={{
        position: 'relative',
        display: 'grid',
        placeItems: 'center',
        width: size,
        height: size,
        flexShrink: 0,
        overflow: 'hidden',
        borderRadius: '50%',
        bgcolor: 'background.paper',
        color: 'text.secondary',
        fontSize: 12,
        fontWeight: 700,
      }}
    >
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          sizes={`${size}px`}
          loading="lazy"
          style={{ objectFit: 'contain', padding: 2 }}
        />
      ) : (
        item.name?.trim().charAt(0) || '•'
      )}
    </Box>
  );
}

export function renderMegaMenu(model: Model) {
  const {
    categories,
    brands,
    open,
    setOpen,
    openNow,
    closeNow,
    scheduleClose,
    cancelClose,
    roots,
    selected,
    setSelected,
    subs,
  } = model;
  const selectedRoot = roots.find((item) => `${item._id}` === selected) ?? roots[0];
  const promoMedia = selectedRoot ? mediaSource(selectedRoot.mediaId) : null;
  const featured = brands.length
    ? brands.slice(0, 7).map((brand) => ({
        key: brand.name,
        label: brand.name,
        href: `/search?q=${encodeURIComponent(brand.name)}`,
      }))
    : subs.slice(0, 7).map((item) => ({
        key: `${item._id}`,
        label: item.name,
        href: `/store/${item.path}`,
      }));

  return (
    <>
      <Button
        variant="text"
        color="inherit"
        disableRipple
        onClick={openNow}
        onMouseEnter={openNow}
        onFocus={openNow}
        onBlur={scheduleClose}
        // Leaving the trigger arms a delayed close; entering the panel cancels
        // it. Without this the menu had no way to close when the pointer left
        // the button without reaching the panel.
        onMouseLeave={scheduleClose}
        id="mega-btn-md"
        sx={{
          flexShrink: 0,
          px: { lg: 0.85, xl: 1.35 },
          bgcolor: 'transparent',
          color: 'text.primary',
          boxShadow: 'none',
          '&:hover': { bgcolor: 'grey.100', boxShadow: 'none' },
          '& .MuiButton-startIcon svg': {
            width: { lg: 18, xl: 22 },
            height: { lg: 18, xl: 22 },
          },
        }}
        startIcon={
          <svg xmlns="http://www.w3.org/2000/svg" width={24} height={24} viewBox="0 0 24 24">
            <path
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth={1.5}
              d="M4 7h3m13 0h-9m9 10h-3M4 17h9m-9-5h16"
            />
          </svg>
        }
      >
        دسته‌بندی کالاها
      </Button>

      <Dialog
        open={open}
        onClose={closeNow}
        maxWidth={false}
        fullWidth
        disableScrollLock
        onMouseEnter={cancelClose}
        onMouseLeave={scheduleClose}
        slotProps={{
          backdrop: {
            onMouseEnter: scheduleClose,
            sx: {
              // Clickable again after the root opts out, which is what keeps
              // click-away working. It starts below the header, so re-enabling
              // it here does not cover the shell.
              pointerEvents: 'auto',
              top: 'var(--shell-top-offset, 140px)',
              bgcolor: 'rgba(16,16,16,.22)',
            },
          },
          paper: {
            sx: {
              // Re-enables clicks that the container below now lets through.
              pointerEvents: 'auto',
              bgcolor: 'background.paper',
              backgroundImage: 'none',
              // Centred on the content container instead of edge-to-edge. A
              // full-bleed panel touched both window edges while every other
              // surface on the page stops at the container, so the menu read as
              // a separate overlay rather than as part of the header.
              width: 'min(calc(100% - 32px), 1280px)',
              maxWidth: 'none',
              mx: 'auto',
              height: 'auto',
              maxHeight: 'min(500px, calc(100dvh - var(--shell-top-offset, 140px) - 10px))',
              minHeight: 0,
              // Matches the card radius used everywhere else on the site.
              borderRadius: 2,
              border: '1px solid',
              borderColor: 'divider',
              boxShadow: '0 12px 36px rgba(16,16,16,.14)',
              m: 0,
              overflow: 'hidden',
            },
          },
        }}
        sx={{
          // The modal root and its container are both full-viewport layers, so
          // while this hover menu was open they lay over the header and ate
          // clicks meant for search, cart and account — `elementFromPoint` on
          // the account button returned the modal, so the first click only
          // dismissed the menu instead of opening the account drawer. Insetting
          // the backdrop (done above) was not enough, and padding cannot help
          // either: the padded area still takes the click. Both layers opt out
          // of hit-testing instead, and the two things that must stay clickable
          // — the panel and the backdrop — opt back in.
          pointerEvents: 'none',
          '& .MuiDialog-container': {
            alignItems: 'flex-start',
            pt: 'var(--shell-top-offset, 140px)',
            pointerEvents: 'none',
          },
        }}
      >
        <DialogContent onMouseEnter={cancelClose} onMouseLeave={scheduleClose} sx={{ p: 0 }}>
          <Grid
            container
            wrap="nowrap"
            sx={{ height: 'min(500px, calc(100dvh - var(--shell-top-offset, 140px) - 10px))' }}
          >
            <Grid
              sx={{
                flex: '0 0 176px',
                width: 176,
                height: '100%',
                bgcolor: 'background.paper',
                overflowY: 'auto',
                borderInlineEnd: '1px solid',
                borderColor: 'divider',
              }}
            >
              <List sx={{ px: 1, py: 1 }}>
                {roots.map((item) => (
                  <ListItem key={`${item._id}`} disablePadding sx={{ mb: 0.25 }}>
                    <ListItemButton
                      selected={`${item._id}` === selected}
                      onMouseEnter={() => setSelected(`${item._id}`)}
                      onFocus={() => setSelected(`${item._id}`)}
                      onClick={() => setSelected(`${item._id}`)}
                      sx={{
                        minHeight: 40,
                        px: 1,
                        py: 0.5,
                        borderRadius: 0,
                        borderBottom: '2px solid transparent',
                        '&:hover': { bgcolor: 'transparent', color: 'secondary.main' },
                        '&.Mui-selected': {
                          bgcolor: 'transparent',
                          color: 'text.primary',
                          borderColor: 'secondary.main',
                        },
                        '&.Mui-selected:hover': { bgcolor: 'transparent' },
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: 36 }}>
                        <CategoryThumb item={item} size={26} />
                      </ListItemIcon>
                      <ListItemText
                        primary={item.name}
                        slotProps={{ primary: { sx: { fontSize: 14, fontWeight: 500 } } }}
                      />
                    </ListItemButton>
                  </ListItem>
                ))}
              </List>
            </Grid>

            <Grid
              sx={{
                flex: '0 0 190px',
                width: 190,
                height: '100%',
                px: 1.25,
                py: 1,
                bgcolor: 'grey.100',
                overflowY: 'auto',
              }}
            >
              {selectedRoot ? (
                <Button
                  LinkComponent={Link}
                  href={`/store/${selectedRoot.path}`}
                  onClick={closeNow}
                  endIcon={<ArrowBackIosNewRoundedIcon sx={{ fontSize: '12px !important' }} />}
                  sx={{
                    width: '100%',
                    minHeight: 40,
                    px: 0,
                    justifyContent: 'space-between',
                    color: 'text.secondary',
                    fontSize: 12,
                    textDecoration: 'underline',
                  }}
                >
                  همه محصولات {selectedRoot.name}
                </Button>
              ) : null}
              <Stack spacing={0.1} sx={{ mt: 0.5 }}>
                {subs.map((item) => (
                  <Button
                    key={`${item._id}`}
                    LinkComponent={Link}
                    href={`/store/${item.path}`}
                    onClick={closeNow}
                    endIcon={<ArrowBackIosNewRoundedIcon sx={{ fontSize: '11px !important' }} />}
                    sx={{
                      width: '100%',
                      minHeight: 44,
                      px: 0,
                      justifyContent: 'space-between',
                      color: 'text.primary',
                      fontSize: 13,
                      fontWeight: 500,
                    }}
                  >
                    {item.name}
                  </Button>
                ))}
              </Stack>
            </Grid>

            <Grid
              sx={{
                position: 'relative',
                display: 'flex',
                flex: '1 1 0',
                minWidth: 0,
                height: '100%',
                flexDirection: 'column',
                p: 1.25,
                overflow: 'hidden',
              }}
            >
              {selectedRoot ? (
                <Box
                  component={Link}
                  href={`/store/${selectedRoot.path}`}
                  onClick={closeNow}
                  sx={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    width: '100%',
                    height: 120,
                    flexShrink: 0,
                    overflow: 'hidden',
                    borderRadius: 1.5,
                    px: { lg: 3, xl: 5 },
                    color: 'common.white',
                    bgcolor: '#151515',
                    background:
                      'linear-gradient(115deg, #111 0%, #1f1f1f 48%, rgba(165,42,42,.94) 100%)',
                  }}
                >
                  <Stack sx={{ position: 'relative', zIndex: 2, maxWidth: '58%' }}>
                    <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
                      انتخاب‌های تازه پادیرا
                    </Typography>
                    <Typography sx={{ mt: 0.25, fontSize: { lg: 20, xl: 24 }, fontWeight: 800 }}>
                      کالکشن {selectedRoot.name}
                    </Typography>
                    <Typography sx={{ mt: 0.5, fontSize: 12, color: 'rgba(255,255,255,.8)' }}>
                      مشاهده همه مدل‌ها و زیر‌دسته‌های منتخب
                    </Typography>
                  </Stack>
                  <Box
                    sx={{
                      position: 'absolute',
                      insetInlineEnd: { lg: 12, xl: 32 },
                      top: -30,
                      width: 180,
                      height: 180,
                      borderRadius: 1.5,
                      bgcolor: 'rgba(255,255,255,.1)',
                      overflow: 'hidden',
                    }}
                  >
                    {promoMedia ? (
                      <Image
                        src={promoMedia}
                        alt=""
                        fill
                        sizes="180px"
                        loading="lazy"
                        style={{ objectFit: 'contain', padding: 18, opacity: 0.92 }}
                      />
                    ) : null}
                  </Box>
                </Box>
              ) : null}

              <Stack
                direction="row"
                alignItems="flex-end"
                gap={2}
                sx={{ mt: 'auto', minHeight: 86 }}
              >
                <Box sx={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
                  <Stack direction="row" gap={1.5} sx={{ minWidth: 'max-content' }}>
                    {featured.map((item, index) => (
                      <Box
                        key={item.key}
                        component={Link}
                        href={item.href}
                        onClick={closeNow}
                        title={item.label}
                        sx={{
                          display: { lg: index < 4 ? 'grid' : 'none', xl: 'grid' },
                          placeItems: 'center',
                          flex: { lg: '0 0 96px', xl: '0 0 112px' },
                          width: { lg: 96, xl: 112 },
                          height: 64,
                          px: 1,
                          borderRadius: 1.5,
                          bgcolor: 'background.paper',
                          color: 'text.primary',
                          border: '1px solid',
                          borderColor: 'divider',
                          fontSize: 13,
                          fontWeight: 700,
                          textAlign: 'center',
                          lineHeight: 1.5,
                          overflow: 'hidden',
                        }}
                      >
                        {item.label}
                      </Box>
                    ))}
                  </Stack>
                </Box>
                <Typography
                  sx={{
                    width: 118,
                    flexShrink: 0,
                    color: 'secondary.main',
                    fontSize: 18,
                    fontWeight: 800,
                    lineHeight: 1.15,
                  }}
                >
                  برندهای محبوب
                </Typography>
              </Stack>
            </Grid>
          </Grid>
        </DialogContent>
      </Dialog>
    </>
  );
}
