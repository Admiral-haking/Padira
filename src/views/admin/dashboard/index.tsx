'use client';

import { usePageController } from './index.page-controller';
import { renderPage } from './index.page-view';

export default function Page() {
  const model = usePageController();
  return renderPage(model);
}
