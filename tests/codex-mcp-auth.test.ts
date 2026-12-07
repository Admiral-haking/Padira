import { describe, expect, it } from 'vitest';

import {
  buildCodexMcpSignature,
  verifyCodexMcpBearer,
  verifyCodexMcpRequest,
} from '@/services/ai/codex-mcp-auth';

describe('Codex MCP request authentication', () => {
  it('accepts a fresh signed request and rejects a changed body', () => {
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const nonce = 'nonce-123';
    const secret = 'test-secret-with-at-least-32-characters';
    const signature = buildCodexMcpSignature({ body, timestamp, nonce, secret });
    const headers = {
      'x-mcp-client-id': 'codex-test',
      'x-mcp-timestamp': timestamp,
      'x-mcp-nonce': nonce,
      'x-mcp-signature': signature,
    };

    expect(
      verifyCodexMcpRequest({ headers, body, clientSecrets: { 'codex-test': secret } }),
    ).toMatchObject({ ok: true, clientId: 'codex-test' });
    expect(
      verifyCodexMcpRequest({
        headers,
        body: body.replace('tools/list', 'tools/call'),
        clientSecrets: { 'codex-test': secret },
      }),
    ).toMatchObject({ ok: false, reason: 'invalid_signature' });
  });

  it('rejects stale timestamps and replayed nonces', () => {
    const body = '{}';
    const secret = 'test-secret-with-at-least-32-characters';
    const timestamp = String(Math.floor(Date.now() / 1000) - 600);
    const nonce = 'nonce-stale';
    const signature = buildCodexMcpSignature({ body, timestamp, nonce, secret });
    const result = verifyCodexMcpRequest({
      headers: {
        'x-mcp-client-id': 'codex-test',
        'x-mcp-timestamp': timestamp,
        'x-mcp-nonce': nonce,
        'x-mcp-signature': signature,
      },
      body,
      clientSecrets: { 'codex-test': secret },
    });
    expect(result).toMatchObject({ ok: false, reason: 'stale_timestamp' });
  });

  it('accepts only the configured bearer token for Codex CLI', () => {
    const token = 'codex-bearer-token-with-at-least-32-characters';
    expect(verifyCodexMcpBearer(new Headers({ authorization: `Bearer ${token}` }), token)).toBe(
      true,
    );
    expect(verifyCodexMcpBearer(new Headers({ authorization: 'Bearer wrong-token' }), token)).toBe(
      false,
    );
  });
});
