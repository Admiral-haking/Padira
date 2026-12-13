'use client';
import { useAuditLogsViewController } from './index.audit-logs-view-controller';
import { renderAuditLogsView } from './index.audit-logs-view-view';

export default function AuditLogsView() {
  const model = useAuditLogsViewController();
  return renderAuditLogsView(model);
}
