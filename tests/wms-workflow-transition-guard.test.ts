import { describe, expect, it, vi } from 'vitest';

const workflowModel = {
  findById: vi.fn(),
  findByIdAndUpdate: vi.fn(),
};

vi.mock('@/lib/mongoose', () => ({ connectMongoose: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/models/wms/WmsWorkflow', () => ({ default: workflowModel }));
vi.mock('@/models/wms/WmsInventoryBalance', () => ({ default: {} }));
vi.mock('@/services/wms/inventoryEngine', () => ({ applyMovement: vi.fn() }));
vi.mock('@/services/wms/wmsService', () => ({ transferStock: vi.fn() }));

function leanResult(value: unknown) {
  return { lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(value) }) };
}

describe('WMS workflow completion fail-closed guards', () => {
  const workflowId = '507f1f77bcf86cd799439011';

  it.each([
    ['picking', 'wms_order_bridge_required'],
    ['shipping', 'wms_order_bridge_required'],
    ['cycle-count', 'wms_cycle_count_endpoint_required'],
  ])(
    'does not mark a %s workflow completed before a safe stock path exists',
    async (type, code) => {
      vi.clearAllMocks();
      workflowModel.findById.mockReturnValue(leanResult({ _id: workflowId, type }));

      const { transitionWorkflow } = await import('@/services/wms/workflowService');
      await expect(transitionWorkflow(workflowId, 'completed')).rejects.toThrow(code);
      expect(workflowModel.findByIdAndUpdate).not.toHaveBeenCalled();
    },
  );
});
