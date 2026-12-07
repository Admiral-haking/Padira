import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('walk-in kiosk app hardening', () => {
  it('requests fullscreen from keypad taps and unlocks with the exit code', async () => {
    const view = await readFile(path.join(root, 'src/views/admin/kiosk/index.tsx'), 'utf8');

    expect(view).toContain('root.requestFullscreen({ navigationUI:');
    expect(view).toContain('exitFullscreen();');
    expect(view).toContain("router.push('/admin')");
  });

  it('retries welcome SMS delivery and returns the provider result', async () => {
    const route = await readFile(path.join(root, 'src/app/api/admin/kiosk/visit/route.ts'), 'utf8');

    expect(route).toContain('SMS_RETRY_DELAYS_MS');
    expect(route).toContain('sendWelcomeSmsWithRetry(');
    expect(route).toContain('buildWalkInSmsData');
    expect(route).toContain('phone: input.phone');
    expect(route).toContain('brand: siteInfo?.appName?.trim()');
    expect(route).toContain('visitCount,');
    expect(route).toContain('return NextResponse.json({ data: { smsSent, isReturning } })');
  });

  it('exposes Ghasedak template settings for the walk-in kiosk', async () => {
    const hooks = await readFile(path.join(root, 'src/hooks/admin/site-settings/hooks.ts'), 'utf8');
    const api = await readFile(
      path.join(root, 'src/app/api/settings/site-config/route.ts'),
      'utf8',
    );
    const presets = await readFile(
      path.join(root, 'src/views/admin/site-settings/site-config/sms-template-presets.ts'),
      'utf8',
    );

    expect(hooks).toContain("| 'walkInWelcome'");
    expect(api).toContain('walkInWelcome: smsTemplateSchema.optional()');
    expect(presets).toContain("kind: 'walkInWelcome'");
    expect(presets).toContain("recommendedOrder: ['phone']");
  });
});
