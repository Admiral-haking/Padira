import { AI_COMPONENT_ID, AI_COMPONENT_TYPE, AI_ECOSYSTEM_ID, AI_PROTOCOL_VERSION } from './auth';

export function aiManifest() {
  return {
    protocolVersion: AI_PROTOCOL_VERSION,
    ecosystemId: AI_ECOSYSTEM_ID,
    componentId: AI_COMPONENT_ID,
    componentType: AI_COMPONENT_TYPE,
    capabilities: [
      'manifest',
      'health',
      'schema',
      'catalog.read',
      'inventory.read',
      'orders.read',
      'changes.read',
      'business-processes.read',
    ],
    supportedResources: [
      'Product',
      'ProductVariant',
      'Category',
      'Inventory',
      'Order',
      'MarketplaceMapping',
    ],
    schemaVersions: { manifest: '1.0.0', health: '1.0.0', resources: '1.0.0' },
    paginationSupport: 'cursor',
    eventSupport: false,
    incrementalSyncSupport: false,
    authenticationRequirements: {
      scheme: 'x-integration-api-key',
      scopes: [
        'integration:manifest',
        'integration:health',
        'integration:schema',
        'integration:catalog',
      ],
    },
    compatibilityInformation: {
      writes: false,
      customerData: false,
      paymentData: false,
      productionMutation: false,
    },
  } as const;
}
