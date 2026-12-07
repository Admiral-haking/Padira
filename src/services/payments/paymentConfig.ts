import mongoose from 'mongoose';
import {
  buildCallbackUrl,
  ensureAppBaseUrl,
  normalizeCallbackPath,
} from '@/services/payments/paymentCalc';
import type { PaymentGateway } from '@/services/payments/paymentTypes';

export function getZarinpalEnv() {
  const merchantId = process.env.ZARINPAL_MERCHANT_ID;
  if (!merchantId) {
    throw new Error('ZARINPAL_MERCHANT_ID is not configured');
  }

  const sandbox = process.env.ZARINPAL_SANDBOX === 'true' || process.env.NODE_ENV === 'development';
  return { merchantId, sandbox };
}

export function getTorobEnv() {
  const baseUrl = process.env.TOROBPAY_BASE_URL ?? 'https://cpg.torobpay.com';
  const clientId = process.env.TOROBPAY_CLIENT_ID;
  const clientSecret = process.env.TOROBPAY_CLIENT_SECRET;
  const username = process.env.TOROBPAY_USERNAME;
  const password = process.env.TOROBPAY_PASSWORD;

  if (!clientId || !clientSecret || !username || !password) {
    throw new Error('TOROBPAY credentials are not configured');
  }

  return { baseUrl, clientId, clientSecret, username, password };
}

export function getAzkivamEnv() {
  const baseUrl = process.env.AZKIVAM_BASE_URL ?? 'https://api.azkiloan.com';
  const merchantId = process.env.AZKIVAM_MERCHANT_ID;
  const username = process.env.AZKIVAM_USERNAME;
  const password = process.env.AZKIVAM_PASSWORD;
  const apiKey =
    process.env.AZKIVAM_API_KEY ??
    process.env.AZKIVAM_CONNECTION_KEY ??
    process.env.AZKIVAM_SIGNATURE_KEY;

  if (!merchantId || (!apiKey && (!username || !password))) {
    throw new Error('AZKIVAM credentials are not configured');
  }

  return { baseUrl, merchantId, username, password, apiKey };
}

export function getDigipayEnv() {
  const baseUrl = process.env.DIGIPAY_BASE_URL ?? 'https://api.mydigipay.com/digipay/api';
  const clientId = process.env.DIGIPAY_CLIENT_ID;
  const clientSecret = process.env.DIGIPAY_CLIENT_SECRET;
  const username = process.env.DIGIPAY_USERNAME;
  const password = process.env.DIGIPAY_PASSWORD;

  if (!clientId || !clientSecret || !username || !password) {
    throw new Error('DIGIPAY credentials are not configured');
  }

  return { baseUrl, clientId, clientSecret, username, password };
}

export function getSnappPayEnv() {
  // NOTE: the staging host includes the `okd4` segment — without it the gateway
  // returns 503 and the SnappPay option never shows. Override with
  // SNAPPPAY_BASE_URL (e.g. the production host) in env.
  const rawBaseUrl =
    process.env.SNAPPPAY_BASE_URL ??
    'https://fms-gateway-staging.apps.public.okd4.teh-1.snappcloud.io';
  const baseUrl = rawBaseUrl.replace(/^\/+/, '').replace(/\/+$/, '');
  const normalizedBaseUrl = /^https?:\/\//i.test(baseUrl) ? baseUrl : `https://${baseUrl}`;
  const clientId = process.env.SNAPPPAY_CLIENT_ID;
  const clientSecret = process.env.SNAPPPAY_CLIENT_SECRET;
  const username = process.env.SNAPPPAY_USERNAME;
  const password = process.env.SNAPPPAY_PASSWORD;
  const venture = process.env.SNAPPPAY_VENTURE;

  if (!clientId || !clientSecret || !username || !password) {
    throw new Error('SNAPPPAY credentials are not configured');
  }

  return { baseUrl: normalizedBaseUrl, clientId, clientSecret, username, password, venture };
}

export function getBajetPayEnv() {
  const configuredBaseUrl = process.env.BAJETPAY_BASE_URL ?? 'https://jetpay.mybajet.ir';
  const normalizedBaseUrl = configuredBaseUrl.replace(/\/+$/, '');
  const baseUrl = normalizedBaseUrl.endsWith('/api/v1/jetpay')
    ? normalizedBaseUrl
    : `${normalizedBaseUrl}/api/v1/jetpay`;
  const terminalId = process.env.BAJETPAY_TERMINAL_ID;
  const username = process.env.BAJETPAY_USERNAME;
  const password = process.env.BAJETPAY_PASSWORD;
  if (!terminalId || !username || !password)
    throw new Error('BAJETPAY credentials are not configured');
  return { baseUrl, terminalId, username, password };
}

export function getCallbackBase() {
  const baseUrl = ensureAppBaseUrl(process.env.APP_BASE_URL);
  const callbackPath = normalizeCallbackPath(process.env.PAYMENT_CALLBACK_PATH);
  return { baseUrl, callbackPath };
}

export function getTorobCallbackPath() {
  return normalizeCallbackPath(
    process.env.TOROBPAY_CALLBACK_PATH ?? '/api/payments/torob/callback',
  );
}

export function getDigipayCallbackPath() {
  return normalizeCallbackPath(
    process.env.DIGIPAY_CALLBACK_PATH ?? '/api/payments/digipay/callback',
  );
}

export function getSnappPayCallbackPath() {
  return normalizeCallbackPath(
    process.env.SNAPPPAY_CALLBACK_PATH ?? '/api/payments/snapppay/callback',
  );
}

export function getBajetPayCallbackPath() {
  return normalizeCallbackPath(
    process.env.BAJETPAY_CALLBACK_PATH ?? '/api/payments/bajetpay/callback',
  );
}

export function buildGatewayCallbackUrl(input: {
  baseUrl: string;
  path: string;
  invoiceId: string;
  transactionId: mongoose.Types.ObjectId | string;
  gateway: PaymentGateway;
  state?: string;
}) {
  const url = new URL(
    buildCallbackUrl(input.baseUrl, input.path, input.invoiceId, input.transactionId),
  );
  url.searchParams.set('gateway', input.gateway);
  if (input.state) {
    url.searchParams.set('state', input.state);
  }
  return url.toString();
}
