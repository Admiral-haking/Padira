'use client';
import { useAuthPageClientController } from './AuthPageClient.auth-page-client-controller';
import { renderAuthPageClient } from './AuthPageClient.auth-page-client-view';

export default function AuthPageClient() {
  return renderAuthPageClient(useAuthPageClientController());
}
