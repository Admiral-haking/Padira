'use client';

import { useErrorLogsViewController } from './index.error-logs-view-controller';
import { renderErrorLogsView } from './index.error-logs-view-view';

export default function ErrorLogsView() {
  const model = useErrorLogsViewController();
  return renderErrorLogsView(model);
}
