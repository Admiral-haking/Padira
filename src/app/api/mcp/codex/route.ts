import { NextRequest, NextResponse } from 'next/server';
import { codexMcpHandler } from '@/services/ai/codex-mcp-server';
import {
  parseCodexMcpClientSecrets,
  verifyCodexMcpBearer,
  verifyCodexMcpRequest,
} from '@/services/ai/codex-mcp-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handle(request: NextRequest) {
  if (process.env.CODEX_MCP_ENABLED !== 'true') {
    return NextResponse.json({ error: 'mcp_not_verified' }, { status: 503 });
  }
  const body = request.method === 'GET' ? '' : await request.clone().text();
  const verification = verifyCodexMcpBearer(request.headers)
    ? { ok: true as const, clientId: 'codex-cli' }
    : verifyCodexMcpRequest({
        headers: request.headers,
        body,
        clientSecrets: parseCodexMcpClientSecrets(),
      });
  if (!verification.ok) {
    const status =
      verification.reason === 'unknown_client' || verification.reason === 'invalid_signature'
        ? 403
        : 401;
    return NextResponse.json({ error: 'mcp_unauthorized' }, { status });
  }
  return codexMcpHandler.fetch(request);
}

export async function GET(request: NextRequest) {
  return handle(request);
}

export async function POST(request: NextRequest) {
  return handle(request);
}

export async function DELETE(request: NextRequest) {
  return handle(request);
}
