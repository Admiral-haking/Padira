import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { LOGIN_CODE_PATTERN } from './login-code-constants';
import { normalizeIranMobile, toEnglishDigits } from '@/utils/iran-mobile';

/**
 * Temporary operator-assisted login for the period before SMS is connected.
 *
 * This module is imported only by Node route handlers. It deliberately fails
 * closed unless the operator enables the flag, supplies the target phone and
 * supplies a four-digit code at runtime. The target phone is fixed so a
 * deployment mistake cannot turn this into a general-purpose login bypass.
 */
const PADIRA_DEV_LOGIN_PHONE = '+989354395264';
const ENABLED_VALUES = new Set(['1', 'true', 'yes', 'on']);

export interface DevLoginFallbackConfig {
  enabled: true;
  phone: string;
  code: string;
}

function canonicalPhone(value: string | undefined): string {
  const normalized = normalizeIranMobile(value ?? '');
  return normalized ? '+98' + normalized.slice(1) : '';
}

function isEnabled(value: string | undefined): boolean {
  return ENABLED_VALUES.has(value?.trim().toLowerCase() ?? '');
}

function configuredPhone(): string {
  return canonicalPhone(process.env.PADIRA_DEV_LOGIN_PHONE);
}

function configuredCode(): string {
  return toEnglishDigits(process.env.PADIRA_DEV_LOGIN_CODE?.trim() ?? '');
}

export function getDevLoginFallbackConfig(): DevLoginFallbackConfig | null {
  const phone = configuredPhone();
  const code = configuredCode();
  if (
    !isEnabled(process.env.PADIRA_DEV_LOGIN_FALLBACK) ||
    phone !== PADIRA_DEV_LOGIN_PHONE ||
    !LOGIN_CODE_PATTERN.test(code)
  ) {
    return null;
  }

  return { enabled: true, phone, code };
}

export function isDevLoginFallbackPhone(phone: string): boolean {
  return (
    canonicalPhone(phone) === PADIRA_DEV_LOGIN_PHONE && configuredPhone() === PADIRA_DEV_LOGIN_PHONE
  );
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/** Compare the operator code without exposing it or using a short-circuit string comparison. */
export function verifyDevLoginFallbackCode(phone: string, code: string): boolean {
  const config = getDevLoginFallbackConfig();
  if (!config || !isDevLoginFallbackPhone(phone)) return false;

  const actual = digest(toEnglishDigits(code.trim()));
  const expected = digest(config.code);
  return timingSafeEqual(actual, expected);
}
