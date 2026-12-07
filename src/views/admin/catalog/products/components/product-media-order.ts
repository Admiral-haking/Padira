export function moveMediaIdToPrimary(mediaIds: unknown, mediaId: string): string[] {
  const current = Array.from(
    new Set(
      Array.isArray(mediaIds)
        ? mediaIds.filter((value): value is string => typeof value === 'string' && value.length > 0)
        : [],
    ),
  );
  if (!mediaId || !current.includes(mediaId)) return current;
  return [mediaId, ...current.filter((value) => value !== mediaId)];
}
