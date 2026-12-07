import axios from 'axios';
import { Get } from '@/services/http/client';

export function loadDigikalaVariants(productId: number, vendorId: string, timeoutMs: number) {
  return Promise.race([
    Get(`/api/digikala/products/${productId}?vendorId=${vendorId}`),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('digikala_variants_timeout')), timeoutMs),
    ),
  ]);
}

export function loadAccountingPrefixes(timeoutMs: number) {
  return axios.get('/api/barcode', { timeout: timeoutMs });
}
