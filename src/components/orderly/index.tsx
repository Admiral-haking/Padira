'use client';

import {
  Box,
  Button,
  ButtonProps,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogProps,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import { ReactNode, useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';

type OrderlyControls = {
  close: () => void;
  open: () => void;
};

type Props = {
  buttonProps: Omit<ButtonProps, 'onClick'>;
  dialogProps?: Omit<DialogProps, 'open' | 'onClick'>;
  children?: ReactNode | ((controls: OrderlyControls) => ReactNode);
  hideFinish?: boolean;
  title?: string;
  mountChildrenOnOpen?: boolean;
};
export default function Orderly({
  buttonProps,
  dialogProps = {},
  children,
  hideFinish = false,
  title,
  mountChildrenOnOpen = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const openDialog = () => setOpen(true);
  const renderedChildren =
    typeof children === 'function' ? children({ close, open: openDialog }) : children;
  const { PaperProps, BackdropProps, ...restDialogProps } = dialogProps;
  return (
    <>
      <Button {...buttonProps} onClick={openDialog} />
      <Dialog
        maxWidth="lg"
        fullWidth
        {...restDialogProps}
        open={open}
        onClose={close}
        BackdropProps={{
          ...BackdropProps,
          sx: {
            bgcolor: 'rgba(16,16,16,.34)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            ...BackdropProps?.sx,
          },
        }}
        PaperProps={{
          ...PaperProps,
          sx: {
            width: 'min(calc(100vw - 16px), 1440px)',
            maxHeight: 'calc(100dvh - 16px)',
            m: 1,
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 28px 80px rgba(16,16,16,.24)',
            overflow: 'hidden',
            backgroundImage: 'none',
            ...PaperProps?.sx,
          },
        }}
        slotProps={
          restDialogProps.slotProps
            ? {
                ...restDialogProps.slotProps,
                backdrop: {
                  ...restDialogProps.slotProps.backdrop,
                },
                paper: {
                  ...restDialogProps.slotProps.paper,
                },
              }
            : undefined
        }
      >
        <DialogTitle
          sx={{
            borderBottom: '1px solid',
            borderColor: 'divider',
            background: 'linear-gradient(180deg, rgba(165,42,42,.08), rgba(255,255,255,0))',
          }}
        >
          <Stack direction="row" gap={2} alignItems="center">
            {buttonProps.startIcon || buttonProps.endIcon}
            <Typography variant="h6">{title || buttonProps.children}</Typography>
            <Box flex="1 1 auto" />
            <IconButton
              onClick={close}
              aria-label="بستن"
              sx={{
                width: 44,
                height: 44,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'rgba(255,255,255,.82)',
                '&:hover': { bgcolor: 'common.white' },
                '&:focus-visible': {
                  outline: '3px solid',
                  outlineColor: 'primary.main',
                  outlineOffset: 2,
                },
              }}
            >
              <CloseRoundedIcon aria-hidden="true" />
            </IconButton>
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ bgcolor: 'background.paper', px: { xs: 1, sm: 2.5 }, py: 0 }}>
          <Container maxWidth={false} disableGutters sx={{ py: 2, width: '100%' }}>
            {mountChildrenOnOpen ? open && renderedChildren : renderedChildren}
          </Container>
        </DialogContent>
        {!hideFinish && (
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={close} size="small">
              بازگشت
            </Button>
          </DialogActions>
        )}
      </Dialog>
    </>
  );
}
