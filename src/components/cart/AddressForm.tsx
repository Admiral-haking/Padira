'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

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
) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;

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
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="address-fname">
          نام <span className="text-destructive">*</span>
        </Label>
        <Input
          id="address-fname"
          value={values.fname}
          onChange={onChange('fname')}
          required
          autoComplete="given-name"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="address-lname">
          نام خانوادگی <span className="text-destructive">*</span>
        </Label>
        <Input
          id="address-lname"
          value={values.lname}
          onChange={onChange('lname')}
          required
          autoComplete="family-name"
        />
      </div>

      <div className="col-span-2 space-y-1.5 sm:col-span-1">
        <Label htmlFor="address-phone">
          شماره تماس <span className="text-destructive">*</span>
        </Label>
        <Input
          id="address-phone"
          value={values.phone}
          onChange={onChange('phone')}
          required
          dir="ltr"
          inputMode="tel"
          autoComplete="tel"
        />
        <p className="text-xs leading-5 text-muted-foreground">برای هماهنگی ارسال</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="address-state">
          استان <span className="text-destructive">*</span>
        </Label>
        <Select
          className="w-full"
          value={values.state || undefined}
          onValueChange={(value) => onStateSelect(null, value)}
        >
          <SelectTrigger id="address-state" className="h-10 w-full">
            <SelectValue placeholder="انتخاب استان" />
          </SelectTrigger>
          <SelectContent>
            {PROVINCE_NAMES.map((province) => (
              <SelectItem key={province} value={province}>
                {province}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="address-city">
          شهر <span className="text-destructive">*</span>
        </Label>
        <Select
          className="w-full"
          value={values.city || undefined}
          onValueChange={(value) => onCitySelect(null, value)}
        >
          <SelectTrigger id="address-city" className="h-10 w-full" disabled={!values.state}>
            <SelectValue placeholder={values.state ? 'انتخاب شهر' : 'ابتدا استان را انتخاب کنید'} />
          </SelectTrigger>
          <SelectContent>
            {cityOptions.map((city) => (
              <SelectItem key={city} value={city}>
                {city}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="col-span-2 space-y-1.5">
        <Label htmlFor="address-full">
          آدرس کامل <span className="text-destructive">*</span>
        </Label>
        <Textarea
          id="address-full"
          value={values.address ?? ''}
          onChange={onChange('address')}
          required
          rows={2}
          autoComplete="street-address"
        />
        <p className="text-xs leading-5 text-muted-foreground">
          خیابان، پلاک و واحد را دقیق وارد کنید
        </p>
      </div>

      <div className="col-span-2 space-y-1.5 sm:col-span-1">
        <Label htmlFor="address-postal-code">
          کد پستی <span className="text-destructive">*</span>
        </Label>
        <Input
          id="address-postal-code"
          value={values.postalCode ?? ''}
          onChange={onChange('postalCode')}
          required
          dir="ltr"
          inputMode="numeric"
          maxLength={10}
          autoComplete="postal-code"
        />
        <p className="text-xs leading-5 text-muted-foreground">کد پستی ۱۰ رقمی را وارد کنید</p>
      </div>
    </div>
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

  const handleChange =
    (field: keyof CartAddress) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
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
