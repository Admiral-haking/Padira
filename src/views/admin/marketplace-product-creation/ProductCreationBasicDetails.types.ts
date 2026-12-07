import type {
  BasalamPricing,
  ProductCreationIdentityType,
  ProductCreationPlatform,
  ProductCreationSaleType,
} from './use-product-creation-form-state';

export type PackageDimensions = {
  width: string;
  height: string;
  length: string;
  weight: string;
};

export type ProductCreationBasicDetailsProps = {
  platform: ProductCreationPlatform;
  name: string;
  onNameChange: (value: string) => void;
  model: string;
  onModelChange: (value: string) => void;
  saleType: ProductCreationSaleType;
  onSaleTypeChange: (value: ProductCreationSaleType) => void;
  identityType: ProductCreationIdentityType;
  onIdentityTypeChange: (value: ProductCreationIdentityType) => void;
  isIranian: boolean;
  onIranianChange: (value: boolean) => void;
  fake: boolean;
  onFakeChange: (value: boolean) => void;
  packageDimensions: PackageDimensions;
  onPackageDimensionsChange: (value: PackageDimensions) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  advantages: string;
  onAdvantagesChange: (value: string) => void;
  disadvantages: string;
  onDisadvantagesChange: (value: string) => void;
  basalamPricing: BasalamPricing;
  onBasalamPricingChange: (value: BasalamPricing) => void;
  loading?: boolean;
};
