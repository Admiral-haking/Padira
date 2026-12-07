'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  DEVELOPER_ACCESS_COOKIE,
  getDeveloperAccessPassword,
  getDeveloperAccessToken,
  isDeveloperPasswordConfigured,
  isDeveloperProtectedPath,
  safeDeveloperSecretEqual,
} from '@/lib/developer-access';
import { hasDeveloperSession } from '@/lib/developer-session';
import {
  isPaymentGateway,
  PAYMENT_GATEWAY_META,
  updatePaymentGatewayControls,
  type PaymentGatewayControlMap,
} from '@/services/payments/paymentGatewayControls';
import { getSiteConfig, updateSiteConfig } from '@/services/settings/settingsService';

export type DeveloperPaymentGatewayActionState = {
  error: string;
  success: string;
};

export type DeveloperMonitoringActionState = {
  error: string;
  success: string;
};

export type DeveloperMarketplaceRestoreActionState = {
  error: string;
  success: string;
};

export async function unlockDeveloperPages(_: unknown, formData: FormData) {
  const password = String(formData.get('password') ?? '').trim();
  const next = String(formData.get('next') ?? '/admin/developer');

  const developerSession = await hasDeveloperSession();
  if (!developerSession && !isDeveloperPasswordConfigured()) {
    return { error: 'دسترسی توسعه‌دهنده روی سرور تنظیم نشده است.' };
  }
  if (
    (!developerSession && !getDeveloperAccessPassword()) ||
    (!developerSession && !getDeveloperAccessToken()) ||
    (!developerSession && !safeDeveloperSecretEqual(password, getDeveloperAccessPassword()))
  ) {
    return {
      error: 'رمز وارد شده درست نیست.',
    };
  }

  if (developerSession) {
    redirect(isDeveloperProtectedPath(next) ? next : '/admin/developer');
  }

  const cookieStore = await cookies();
  cookieStore.set(DEVELOPER_ACCESS_COOKIE, getDeveloperAccessToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8,
  });

  redirect(isDeveloperProtectedPath(next) ? next : '/admin/developer');
}

export async function updateDeveloperPaymentGateways(
  _: DeveloperPaymentGatewayActionState,
  formData: FormData,
): Promise<DeveloperPaymentGatewayActionState> {
  const cookieStore = await cookies();
  const unlocked =
    safeDeveloperSecretEqual(
      cookieStore.get(DEVELOPER_ACCESS_COOKIE)?.value ?? '',
      getDeveloperAccessToken(),
    ) || (await hasDeveloperSession());
  if (!unlocked) {
    return { error: 'برای تغییر تنظیمات، ابتدا بخش توسعه دهنده را باز کنید.', success: '' };
  }

  const controls = PAYMENT_GATEWAY_META.reduce<PaymentGatewayControlMap>((acc, item) => {
    acc[item.gateway] = {
      visible: formData.get(`${item.gateway}:visible`) === 'on',
      enabled: formData.get(`${item.gateway}:enabled`) === 'on',
    };
    return acc;
  }, {});

  for (const key of formData.keys()) {
    const gateway = String(key).split(':')[0];
    if (gateway && !isPaymentGateway(gateway) && key.includes(':')) {
      return { error: 'درگاه پرداخت نامعتبر است.', success: '' };
    }
  }

  await updatePaymentGatewayControls(controls);
  revalidatePath('/admin/developer');
  revalidatePath('/cart');
  return { error: '', success: 'تنظیمات نمایش و دسترسی درگاه های پرداخت ذخیره شد.' };
}

export async function updateDeveloperMonitoring(
  _: DeveloperMonitoringActionState,
  formData: FormData,
): Promise<DeveloperMonitoringActionState> {
  const cookieStore = await cookies();
  const unlocked =
    safeDeveloperSecretEqual(
      cookieStore.get(DEVELOPER_ACCESS_COOKIE)?.value ?? '',
      getDeveloperAccessToken(),
    ) || (await hasDeveloperSession());
  if (!unlocked) {
    return { error: 'برای تغییر تنظیمات، ابتدا بخش توسعه دهنده را باز کنید.', success: '' };
  }

  const config = await getSiteConfig();
  const values = { ...((config?.values ?? {}) as Record<string, unknown>) };
  values.customerMonitoringEnabled = formData.get('customerMonitoringEnabled') === 'on';
  await updateSiteConfig({ values });
  revalidatePath('/admin/developer');
  revalidatePath('/');
  return { error: '', success: 'تنظیمات مانیتورینگ مشتریان ذخیره شد.' };
}

export async function updateDeveloperMarketplaceRestore(
  _: DeveloperMarketplaceRestoreActionState,
  formData: FormData,
): Promise<DeveloperMarketplaceRestoreActionState> {
  const cookieStore = await cookies();
  const unlocked =
    safeDeveloperSecretEqual(
      cookieStore.get(DEVELOPER_ACCESS_COOKIE)?.value ?? '',
      getDeveloperAccessToken(),
    ) || (await hasDeveloperSession());
  if (!unlocked) {
    return { error: 'برای تغییر تنظیمات، ابتدا بخش توسعه دهنده را باز کنید.', success: '' };
  }

  const config = await getSiteConfig();
  const values = { ...((config?.values ?? {}) as Record<string, unknown>) };
  values.externalMarketplaceStockAutoRestoreEnabled =
    formData.get('externalMarketplaceStockAutoRestoreEnabled') === 'on';
  await updateSiteConfig({ values });
  revalidatePath('/admin/developer');
  return {
    error: '',
    success: 'تنظیم بازگردانی خودکار موجودی دیجی‌کالا ذخیره شد.',
  };
}
