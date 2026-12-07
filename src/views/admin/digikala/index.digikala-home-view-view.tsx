'use client';
import {
  Box,
  Button,
  CircularProgress,
  Container,
  Grid,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import digikala from '@/layout/assets/digikala.jpeg';
import Image from 'next/image';
import { SaveDigikalaVendor } from './components/save-vendor';
import { CheckBox, Error as ErrorIcon } from '@mui/icons-material';
import Orderly from '@/components/orderly';
import { SaveDigikalaKeys } from './components/pairs-dialog';
import DigikalaAuthCodeDialog from './components/digikala-auth-code-dialog';
import Link from 'next/link';
import { Vendor, dateFormatter } from './index';

import type { useDigikalaHomeViewController } from './index.digikala-home-view-controller';

type Model = ReturnType<typeof useDigikalaHomeViewController>;

export function renderDigikalaHomeView(model: Model) {
  const {
    vendors,
    setVendors,
    loading,
    setLoading,
    error,
    setError,
    save,
    setSave,
    keyDialog,
    setKeyDialog,
    authDialog,
    setAuthDialog,
    mountedRef,
    handleLoadVendors,
    handleGenerateKeys,
    handleAuthToken,
    submitAuthCode,
    vendorNames,
  } = model;
  return (
    <Container maxWidth={false} sx={{ my: { xs: 1.5, md: 2 }, px: { xs: 1, md: 1.5 } }}>
      {loading && <LinearProgress />}
      {error && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 2,
            p: 2,
            border: 1,
            borderColor: 'error.light',
            borderRadius: 2,
            bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.08)',
          }}
        >
          <Typography variant="body2" color="error.main">
            {error}
          </Typography>
          <Button
            variant="outlined"
            color="error"
            size="small"
            disabled={loading}
            onClick={handleLoadVendors}
          >
            تلاش دوباره
          </Button>
        </Stack>
      )}
      <Stack direction="row" gap={2} alignItems="center">
        <Box
          component={Image}
          src={digikala}
          width={48}
          height={48}
          alt="digikala"
          sx={{ borderRadius: 0.6 }}
        />
        <Stack>
          <Typography variant="h4">شعبه های دیجی کالا</Typography>
          <Typography variant="caption">لطفا شعبه مورد نظر را انتخاب کنید</Typography>
        </Stack>
        <Box flex="1 1 auto" />
        <Button variant="contained" onClick={() => setSave(true)}>
          ایجاد شعبه
        </Button>
      </Stack>

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>#</TableCell>
              <TableCell>نام شعبه</TableCell>
              <TableCell align="center">کلید ها</TableCell>
              <TableCell align="center">اعتبار سنجی</TableCell>
              <TableCell align="center">اعتبار</TableCell>
              <TableCell align="right">عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {vendorNames.map((item, i) => {
              const authNeedsReconnect =
                vendors[item].authStatus?.status === 'reauth_required' ||
                vendors[item].authStatus?.status === 'refresh_token_expired';

              return (
                <TableRow key={item}>
                  <TableCell>{i + 1}</TableCell>
                  <TableCell>{item}</TableCell>
                  <TableCell align="center">
                    {vendors[item].keys ? <CheckBox /> : <ErrorIcon />}
                  </TableCell>
                  <TableCell align="center">
                    <Stack spacing={0.5} alignItems="center">
                      {vendors[item].validated ? <CheckBox /> : <ErrorIcon color="error" />}
                      {authNeedsReconnect ? (
                        <Typography variant="caption" color="error.main">
                          اتصال مجدد لازم است
                        </Typography>
                      ) : null}
                    </Stack>
                  </TableCell>
                  <TableCell align="center">
                    {!!vendors[item].expires ? (
                      dateFormatter.format(new Date(vendors[item].expires))
                    ) : (
                      <ErrorIcon />
                    )}
                  </TableCell>
                  <TableCell align="right">
                    <Orderly
                      buttonProps={{
                        children: 'عملیات',
                        variant: 'contained',
                        size: 'small',
                      }}
                      dialogProps={{
                        maxWidth: 'sm',
                      }}
                      hideFinish
                      title={item}
                    >
                      <Grid container spacing={1}>
                        <Grid size={{ xs: 6 }}>
                          <Button
                            variant="contained"
                            color="secondary"
                            disabled={loading}
                            onClick={() => handleGenerateKeys(item)}
                            startIcon={loading && <CircularProgress size={16} />}
                            fullWidth
                          >
                            ساخت کلید ها
                          </Button>
                        </Grid>
                        <Grid size={{ xs: 6 }}>
                          <Button
                            variant="contained"
                            color="primary"
                            disabled={loading}
                            onClick={() => setKeyDialog(item)}
                            fullWidth
                          >
                            ذخیره دستی کلیدها
                          </Button>
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                          <Button
                            variant="contained"
                            color="warning"
                            disabled={!vendors[item].keys || loading}
                            onClick={() => handleAuthToken(item)}
                            startIcon={loading && <CircularProgress size={16} />}
                            fullWidth
                          >
                            ارسال کد اعتبار سنجی
                          </Button>
                        </Grid>
                        <Grid size={{ xs: 12 }}>
                          <Button
                            variant="contained"
                            disabled={
                              !vendors[item].validated ||
                              !(
                                !!vendors[item].expires &&
                                new Date(vendors[item].expires).getTime() > Date.now()
                              )
                            }
                            LinkComponent={Link}
                            href={`/admin/digikala/${item}`}
                            fullWidth
                          >
                            ورود به مدیریت
                          </Button>
                        </Grid>
                      </Grid>
                    </Orderly>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <SaveDigikalaVendor
        open={save}
        onClose={() => setSave(false)}
        onUpdate={() => {
          handleLoadVendors();
          setSave(false);
        }}
      />
      <SaveDigikalaKeys
        open={!!keyDialog}
        onClose={() => setKeyDialog('')}
        onUpdate={() => {
          handleLoadVendors();
          setKeyDialog('');
          toast.info('کلید عمومی را در اختیار دیجی کالا قرار دهید. سپس اقدام به اعتبار سنجی کنید.');
        }}
        vendorId={keyDialog}
      />
      <DigikalaAuthCodeDialog
        open={!!authDialog}
        loading={loading}
        onClose={() => setAuthDialog('')}
        onSubmit={(code) => submitAuthCode(authDialog, code)}
      />
    </Container>
  );
}
