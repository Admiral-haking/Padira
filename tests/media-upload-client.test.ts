import { beforeEach, describe, expect, it, vi } from 'vitest';

const { axiosRequest } = vi.hoisted(() => ({ axiosRequest: vi.fn() }));

vi.mock('@/utils/axios-request', () => ({ axiosRequest }));

import { uploadMedia } from '@/media/client/uploadMedia';

function response(status: number, body: unknown, contentType = 'application/json') {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': contentType }),
    json: vi.fn().mockResolvedValue(body),
    text: vi.fn().mockResolvedValue(typeof body === 'string' ? body : ''),
  };
}

describe('media upload client', () => {
  beforeEach(() => axiosRequest.mockReset());

  it('posts the file and scope and returns the server media record', async () => {
    const media = {
      id: '507f1f77bcf86cd799439011',
      kind: 'image',
      scope: 'gallery',
      filename: 'shoe.webp',
      contentType: 'image/webp',
      groupId: '507f1f77bcf86cd799439012',
      originalId: '507f1f77bcf86cd799439013',
    };
    axiosRequest.mockResolvedValue(response(201, { media }));
    const file = new File(['image-bytes'], 'shoe.webp', { type: 'image/webp' });

    await expect(uploadMedia({ file, scope: 'gallery' })).resolves.toEqual(media);

    expect(axiosRequest).toHaveBeenCalledTimes(1);
    const [url, options] = axiosRequest.mock.calls[0];
    expect(url).toBe('/api/media/upload?scope=gallery');
    expect(options.method).toBe('POST');
    expect(options.credentials).toBe('include');
    expect(options.body).toBeInstanceOf(FormData);
    expect(options.body.get('scope')).toBe('gallery');
    expect(options.body.get('file')).toBe(file);
  });

  it('maps common upload failures to actionable messages', async () => {
    axiosRequest.mockResolvedValueOnce(response(413, {}));
    await expect(
      uploadMedia({ file: new File(['x'], 'large.jpg', { type: 'image/jpeg' }) }),
    ).rejects.toThrow('حجم فایل بیشتر از حد مجاز است');

    axiosRequest.mockResolvedValueOnce(response(401, {}));
    await expect(
      uploadMedia({ file: new File(['x'], 'private.jpg', { type: 'image/jpeg' }) }),
    ).rejects.toThrow('دسترسی آپلود ندارید');
  });

  it('prefers a JSON error, then falls back to a text error', async () => {
    axiosRequest.mockResolvedValueOnce(response(400, { error: 'نوع فایل مجاز نیست' }));
    await expect(
      uploadMedia({ file: new File(['x'], 'bad.exe', { type: 'application/octet-stream' }) }),
    ).rejects.toThrow('نوع فایل مجاز نیست');

    axiosRequest.mockResolvedValueOnce(response(500, 'storage unavailable', 'text/plain'));
    await expect(
      uploadMedia({ file: new File(['x'], 'photo.jpg', { type: 'image/jpeg' }) }),
    ).rejects.toThrow('storage unavailable');
  });

  it('rejects successful responses without a media object', async () => {
    axiosRequest.mockResolvedValue(response(200, { data: null }));

    await expect(
      uploadMedia({ file: new File(['x'], 'photo.jpg', { type: 'image/jpeg' }) }),
    ).rejects.toThrow('Malformed upload response');
  });

  it('passes an abort signal through to the request', async () => {
    axiosRequest.mockResolvedValue(
      response(200, {
        media: {
          id: '1',
          kind: 'file',
          scope: 'attachment',
          filename: 'a.txt',
          contentType: 'text/plain',
          groupId: '2',
          originalId: '3',
        },
      }),
    );
    const controller = new AbortController();
    await uploadMedia({
      file: new File(['x'], 'a.txt', { type: 'text/plain' }),
      scope: 'attachment',
      signal: controller.signal,
    });

    expect(axiosRequest.mock.calls[0][1].signal).toBe(controller.signal);
  });
});
