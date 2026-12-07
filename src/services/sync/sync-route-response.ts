import { NextResponse } from 'next/server';
import { getErrorMessage, logErrorLater } from '@/observability/error-log';

export function syncRouteErrorResponse(input: {
  kind: string;
  requestId?: string;
  error: unknown;
}) {
  const message = getErrorMessage(input.error, 'sync_failed');
  logErrorLater({
    level: 'error',
    category: 'sync',
    source: `sync.route.${input.kind}`,
    message,
    error: input.error,
    statusCode: 500,
    route: `/api/sync/${input.kind}`,
    method: 'GET',
    requestId: input.requestId,
  });

  return NextResponse.json(
    {
      status: 'failed',
      executor: 'site-request',
      requestId: input.requestId ?? null,
      operation: input.kind,
      error: message,
      retryable: true,
    },
    { status: 500 },
  );
}
