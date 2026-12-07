'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Autocomplete, Grid, TextField } from '@mui/material';

import { useCart, type CartAddress } from '@/hooks/cart/useCart';
import { useAuth } from '@/auth';
import { PROVINCE_NAMES, getCitiesByProvinceName, isCityInProvince } from '@/utils/location';
import { normalizeAddressLocation } from './address-form.utils';

const emptyAddress: CartAddress = {
  fname: '',
  lname: '',
  phone: '',
  state: '',
  city: '',
  address: '',
  postalCode: '',
};

function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

type AddressChangeHandler = (
  field: keyof CartAddress,
) => (event: ChangeEvent<HTMLInputElement>) => void;

function AddressFields({
  values,
  cityOptions,
  onChange,
  onStateSelect,
  onCitySelect,
}: {
  values: CartAddress;
  cityOptions: string[];
  onChange: AddressChangeHandler;
  onStateSelect: (_: unknown, newValue: string | null) => void;
  onCitySelect: (_: unknown, newValue: string | null) => void;
}) {
  return (
    <Grid
      container
      spacing={0.75}
      sx={{
        '& .MuiFormHelperText-root': {
          mx: 0,
          lineHeight: 1.6,
        },
      }}
    >
      <Grid size={{ xs: 6 }}>
        <TextField
          label="نام"
          value={values.fname}
          onChange={onChange('fname')}
          fullWidth
          size="small"
          required
          autoComplete="given-name"
        />
      </Grid>

      <Grid size={{ xs: 6 }}>
        <TextField
          label="نام خانوادگی"
          value={values.lname}
          onChange={onChange('lname')}
          fullWidth
          size="small"
          required
          autoComplete="family-name"
        />
      </Grid>

      <Grid size={{ xs: 12, sm: 6 }}>
        <TextField
          label="شماره تماس"
          value={values.phone}
          onChange={onChange('phone')}
          fullWidth
          size="small"
          required
          helperText="برای هماهنگی ارسال"
          inputProps={{ dir: 'ltr', inputMode: 'tel' }}
          autoComplete="tel"
        />
      </Grid>

      <Grid size={{ xs: 6 }}>
        <Autocomplete
          options={PROVINCE_NAMES}
          value={values.state || null}
          onChange={onStateSelect}
          renderInput={(params) => (
            <TextField
              {...params}
              label="استان"
              fullWidth
              size="small"
              required
              autoComplete="address-level1"
            />
          )}
        />
      </Grid>

      <Grid size={{ xs: 6 }}>
        <Autocomplete
          options={cityOptions}
          value={values.city || null}
          onChange={onCitySelect}
          disabled={!values.state}
          renderInput={(params) => (
            <TextField
              {...params}
              label="شهر"
              fullWidth
              size="small"
              required
              autoComplete="address-level2"
            />
          )}
        />
      </Grid>

      <Grid size={{ xs: 12 }}>
        <TextField
          label="آدرس کامل"
          value={values.address ?? ''}
          onChange={onChange('address')}
          fullWidth
          size="small"
          required
          multiline
          minRows={2}
          maxRows={4}
          helperText="خیابان، پلاک و واحد را دقیق وارد کنید"
          autoComplete="street-address"
        />
      </Grid>

      <Grid size={{ xs: 12, sm: 6 }}>
        <TextField
          label="کد پستی"
          value={values.postalCode ?? ''}
          onChange={onChange('postalCode')}
          fullWidth
          size="small"
          required
          helperText="کد پستی ۱۰ رقمی را وارد کنید"
          inputProps={{ dir: 'ltr', inputMode: 'numeric', maxLength: 10 }}
          autoComplete="postal-code"
        />
      </Grid>
    </Grid>
  );
}

export default function AddressForm() {
  const { state, setAddress } = useCart();
  const [values, setValues] = useState<CartAddress>(state.address ?? emptyAddress);
  const { user } = useAuth();
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyFieldsRef = useRef<Set<keyof CartAddress>>(new Set());

  const mergeExternalAddress = (incoming?: Partial<CartAddress> | null) => {
    const { state: normalizedState, city: normalizedCity } = normalizeAddressLocation(
      incoming?.state ?? emptyAddress.state,
      incoming?.city ?? emptyAddress.city,
    );

    setValues((prev) => ({
      fname: dirtyFieldsRef.current.has('fname')
        ? prev.fname
        : incoming?.fname || prev.fname || emptyAddress.fname,
      lname: dirtyFieldsRef.current.has('lname')
        ? prev.lname
        : incoming?.lname || prev.lname || emptyAddress.lname,
      phone: dirtyFieldsRef.current.has('phone')
        ? prev.phone
        : incoming?.phone || prev.phone || emptyAddress.phone,
      state: dirtyFieldsRef.current.has('state')
        ? prev.state
        : normalizedState || prev.state || emptyAddress.state,
      city: dirtyFieldsRef.current.has('city')
        ? prev.city
        : normalizedCity || prev.city || emptyAddress.city,
      address: dirtyFieldsRef.current.has('address')
        ? prev.address
        : incoming?.address || prev.address || emptyAddress.address,
      postalCode: dirtyFieldsRef.current.has('postalCode')
        ? prev.postalCode
        : incoming?.postalCode || prev.postalCode || '',
    }));
  };

  useEffect(() => {
    mergeExternalAddress(state.address);
  }, [state.address]);

  useEffect(() => {
    mergeExternalAddress({
      fname: user?.fname || state.address?.fname,
      lname: user?.lname || state.address?.lname,
      state: user?.state || state.address?.state,
      city: user?.city || state.address?.city,
      address: user?.address || state.address?.address,
      phone: user?.phone || state.address?.phone,
      postalCode: state.address?.postalCode,
    });
  }, [user]);

  const cityOptions = useMemo(() => getCitiesByProvinceName(values.state), [values.state]);

  useEffect(() => {
    setValues((prev) => {
      if (!prev.state) {
        if (prev.city) {
          return { ...prev, city: '' };
        }
        return prev;
      }
      if (prev.city && !isCityInProvince(prev.city, prev.state)) {
        return { ...prev, city: '' };
      }
      return prev;
    });
  }, [values.state, values.city]);

  useEffect(() => {
    if (persistTimerRef.current !== null) {
      clearTimeout(persistTimerRef.current);
    }

    persistTimerRef.current = setTimeout(() => {
      const hasAnyValue = Object.values(values).some(
        (value) => value && value.toString().trim().length > 0,
      );
      if (!hasAnyValue) {
        setAddress(null);
        return;
      }
      setAddress(values);
    }, 500);

    return () => {
      if (persistTimerRef.current !== null) {
        clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
      }
    };
  }, [
    values.fname,
    values.lname,
    values.city,
    values.address,
    values.state,
    values.phone,
    values.postalCode,
  ]);

  const handleChange = (field: keyof CartAddress) => (event: ChangeEvent<HTMLInputElement>) => {
    const rawValue = event.target.value;
    const normalizedValue =
      field === 'phone'
        ? normalizeDigits(rawValue).replace(/[^\d+]/g, '')
        : field === 'postalCode'
          ? normalizeDigits(rawValue).replace(/\D/g, '')
          : rawValue;
    dirtyFieldsRef.current.add(field);
    setValues((prev) => ({ ...prev, [field]: normalizedValue }));
  };

  const handleStateSelect = (_: unknown, newValue: string | null) => {
    dirtyFieldsRef.current.add('state');
    dirtyFieldsRef.current.add('city');
    setValues((prev) => {
      const nextState = newValue ?? '';
      if (prev.state === nextState) {
        return prev;
      }
      const preserveCity = nextState && isCityInProvince(prev.city, nextState);
      return {
        ...prev,
        state: nextState,
        city: preserveCity ? prev.city : '',
      };
    });
  };

  const handleCitySelect = (_: unknown, newValue: string | null) => {
    dirtyFieldsRef.current.add('city');
    setValues((prev) => {
      const nextCity = newValue ?? '';
      if (prev.city === nextCity) {
        return prev;
      }
      return { ...prev, city: nextCity };
    });
  };

  return (
    <AddressFields
      values={values}
      cityOptions={cityOptions}
      onChange={handleChange}
      onStateSelect={handleStateSelect}
      onCitySelect={handleCitySelect}
    />
  );
}
