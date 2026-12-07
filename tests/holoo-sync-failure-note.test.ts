import { describe, expect, it, vi, beforeEach } from 'vitest';

const getServiceInfoMock = vi.fn();
const setServiceInfoMock = vi.fn();
const deleteOneMock = vi.fn();
const findMock = vi.fn();
const logErrorLaterMock = vi.fn();

vi.mock('@/holoo/constants/config', () => ({ HOLOO_CONNECTION_ID: 'main' }));
vi.mock('@/models/settings/serviceInfo', () => ({
  default: { deleteOne: deleteOneMock, find: findMock },
}));
vi.mock('@/services/settings/servicesService', () => ({
  getServiceInfo: getServiceInfoMock,
  setServiceInfo: setServiceInfoMock,
}));
vi.mock('@/observability/error-log', () => ({ logErrorLater: logErrorLaterMock }));

const { recordHolooSyncFailure, clearHolooSyncFailure, getHolooSyncFailureNotes } =
  await import('@/services/holoo/sync-failure-note');

function findResult(rows: unknown[]) {
  return { lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(rows) }) };
}

describe('holoo sync failure notes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getServiceInfoMock.mockResolvedValue(null);
    setServiceInfoMock.mockResolvedValue({});
    deleteOneMock.mockReturnValue({ exec: vi.fn().mockResolvedValue({}) });
  });

  it('writes the note under its own id namespace, never onto the real marker', async () => {
    await recordHolooSyncFailure('invoice:1001', { message: 'boom', status: 500 });

    const [service, id, vendorId, data] = setServiceInfoMock.mock.calls[0];
    expect(service).toBe('holoo');
    // Critical: an `invoice:1001` marker would make the sweep treat this
    // document as already synced and stop retrying it.
    expect(id).toBe('sync-error:invoice:1001');
    expect(id.startsWith('invoice:')).toBe(false);
    expect(vendorId).toBe('main');
    expect(data).toMatchObject({ message: 'boom', status: 500, attempts: 1 });
  });

  it('counts consecutive failures for the same document', async () => {
    getServiceInfoMock.mockResolvedValue({ attempts: 4, message: 'old' });

    await recordHolooSyncFailure('tracker:dgk:-:9', { message: 'again' });

    expect(setServiceInfoMock.mock.calls[0][3]).toMatchObject({ attempts: 5, message: 'again' });
  });

  it('truncates a very long error message', async () => {
    await recordHolooSyncFailure('invoice:1', { message: 'x'.repeat(900) });

    expect(setServiceInfoMock.mock.calls[0][3].message).toHaveLength(400);
  });

  it('removes the note once the document syncs', async () => {
    await clearHolooSyncFailure('invoice:1001');

    expect(deleteOneMock).toHaveBeenCalledWith({
      service: 'holoo',
      id: 'sync-error:invoice:1001',
      vendorId: 'main',
    });
  });

  it('reads notes back keyed by their marker key', async () => {
    findMock.mockReturnValue(
      findResult([
        { id: 'sync-error:invoice:1001', data: { at: 5, message: 'boom', attempts: 2 } },
        { id: 'sync-error:tracker:dgk:-:9', data: { at: 6, message: 'nope', attempts: 1 } },
        { id: 'sync-error:invoice:bad', data: {} },
      ]),
    );

    const notes = await getHolooSyncFailureNotes();

    expect(notes.get('invoice:1001')).toMatchObject({ message: 'boom', attempts: 2 });
    expect(notes.get('tracker:dgk:-:9')?.message).toBe('nope');
    // A note with no message carries no information; it must not create a row.
    expect(notes.has('invoice:bad')).toBe(false);
  });

  it('never throws when the note write fails', async () => {
    setServiceInfoMock.mockRejectedValue(new Error('db down'));

    await expect(recordHolooSyncFailure('invoice:1', { message: 'x' })).resolves.toBeUndefined();
    expect(logErrorLaterMock).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'holoo.sync-failure-note',
        message: 'holoo_sync_failure_note_persist_failed',
        metadata: { markerKey: 'invoice:1' },
      }),
    );
  });

  it('keeps cleanup best effort but records a visible diagnostic when it fails', async () => {
    const exec = vi.fn().mockRejectedValue(new Error('db down'));
    deleteOneMock.mockReturnValue({ exec });

    await expect(clearHolooSyncFailure('invoice:1')).resolves.toBeUndefined();
    expect(logErrorLaterMock).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'holoo.sync-failure-note',
        message: 'holoo_sync_failure_note_clear_failed',
        metadata: { markerKey: 'invoice:1' },
      }),
    );
  });
});
