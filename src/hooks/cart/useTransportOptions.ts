'use client';

import axios from 'axios';
import useRequestCache from '@/hooks/use-request-cache';

export type TransportOption = {
  id: string;
  name: string;
};

type TransportApiResponse = {
  data?: Array<{
    _id?: string;
    id?: string;
    name?: string;
  }>;
};

async function fetcher(url: string): Promise<{ data: TransportOption[] }> {
  let json: TransportApiResponse;
  try {
    const res = await axios.get<TransportApiResponse>(url, { withCredentials: true });
    json = res.data;
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const text =
        typeof err.response?.data === 'string' ? err.response.data : err.response?.statusText;
      throw new Error(text || 'Failed to load carriers');
    }
    throw err;
  }
  const carriers = Array.isArray(json?.data)
    ? json.data
        .map((item) => {
          const id = item.id ?? item._id ?? '';
          const name = item.name ?? '';
          if (!id || !name) {
            return null;
          }
          return { id, name } satisfies TransportOption;
        })
        .filter((item) => item !== null)
    : [];

  return { data: carriers as TransportOption[] };
}

export function useTransportOptions() {
  const { data, error, isLoading } = useRequestCache('/api/transport?isActive=true', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 60_000,
  });

  return {
    options: data?.data ?? [],
    isLoading,
    error: error instanceof Error ? error : null,
  };
}
