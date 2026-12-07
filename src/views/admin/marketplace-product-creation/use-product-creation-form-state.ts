'use client';

import { useCallback, useState } from 'react';
import type {
  MarketplaceVariantAttributeDraft,
  MarketplaceVariantDraft,
} from './product-creation-contract';
import type {
  ProductCreationAttributeDraft,
  ProductCreationContentSections,
  ProductCreationPhotosDetail,
} from './product-creation-payload';
import type { ProductCreationDestination } from '@/services/marketplace/product-creation/orchestration-contract';
import {
  selectProductCreationCategory,
  selectProductCreationPlatform,
  selectProductCreationVendor,
} from './product-creation-selection';

const emptyVariants: MarketplaceVariantDraft[] = [
  {
    supplierCode: '',
    sku: '',
    price: '',
    stock: '0',
    active: true,
    colorId: '',
    sizeId: '',
    attributes: [] as MarketplaceVariantAttributeDraft[],
  },
];
const emptyAttributes: ProductCreationAttributeDraft[] = [];
const emptyPhotos: ProductCreationPhotosDetail = { main_image: '', images: [] };
const emptyContentSections: ProductCreationContentSections = {
  usage: [],
  careInstructions: [],
  packageContents: [],
  warnings: [],
  specifications: [],
  imageAlt: [],
};

export type ProductCreationPlatform = 'digikala' | 'basalaam' | 'snapp';
export type ProductCreationSourceKind = 'local' | 'digikala' | 'json' | 'manual' | 'ai';
export type ProductCreationSaleType = 'original' | 'non_original';
export type ProductCreationIdentityType = 'common' | 'exclusive';
export type BasalamPricing = {
  primaryPrice: string;
  price: string;
  stock: string;
  weight: string;
};

export function useProductCreationFormState() {
  const [platform, setPlatform] = useState<ProductCreationPlatform>('digikala');
  const [sourceProductId, setSourceProductId] = useState('');
  const [sourceKind, setSourceKind] = useState<ProductCreationSourceKind>('local');
  const [sourceExternalId, setSourceExternalId] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [productTypeId, setProductTypeId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [name, setName] = useState('');
  const [model, setModel] = useState('');
  const [saleType, setSaleType] = useState<ProductCreationSaleType>('original');
  const [identityType, setIdentityType] = useState<ProductCreationIdentityType>('common');
  const [isIranian, setIsIranian] = useState(false);
  const [fake, setFake] = useState(false);
  const [packageDimensions, setPackageDimensions] = useState({
    width: '',
    height: '',
    length: '',
    weight: '',
  });
  const [description, setDescription] = useState('');
  const [advantages, setAdvantages] = useState('');
  const [disadvantages, setDisadvantages] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [contentSections, setContentSections] =
    useState<ProductCreationContentSections>(emptyContentSections);
  const [basalamPricing, setBasalamPricing] = useState<BasalamPricing>({
    primaryPrice: '',
    price: '',
    stock: '',
    weight: '',
  });
  const [variants, setVariants] = useState<MarketplaceVariantDraft[]>(emptyVariants);
  const [attributes, setAttributes] = useState<ProductCreationAttributeDraft[]>(emptyAttributes);
  const [photosDetail, setPhotosDetail] = useState<ProductCreationPhotosDetail>(emptyPhotos);
  const [imageUrls, setImageUrls] = useState('');
  const [instruction, setInstruction] = useState('');
  const [categoryQuery, setCategoryQuery] = useState('');
  const [destinations, setDestinations] = useState<ProductCreationDestination[]>([]);

  const selectPlatform = useCallback(
    (nextPlatform: ProductCreationPlatform) => {
      const next = selectProductCreationPlatform(
        { platform, vendorId, categoryId, productTypeId, brandId, categoryQuery, destinations },
        nextPlatform,
      );
      setPlatform(next.platform);
      setVendorId(next.vendorId);
      setCategoryId(next.categoryId);
      setProductTypeId(next.productTypeId);
      setBrandId(next.brandId);
      setCategoryQuery(next.categoryQuery);
      setDestinations(next.destinations);
    },
    [brandId, categoryId, categoryQuery, destinations, platform, productTypeId, vendorId],
  );

  const selectVendor = useCallback(
    (nextVendorId: string) => {
      const next = selectProductCreationVendor(
        { platform, vendorId, categoryId, productTypeId, brandId, categoryQuery, destinations },
        nextVendorId,
      );
      setVendorId(next.vendorId);
      setCategoryId(next.categoryId);
      setProductTypeId(next.productTypeId);
      setCategoryQuery(next.categoryQuery);
      setDestinations(next.destinations);
    },
    [brandId, categoryId, categoryQuery, destinations, platform, productTypeId, vendorId],
  );

  const selectCategory = useCallback(
    (nextCategoryId: string) => {
      const next = selectProductCreationCategory(
        { platform, vendorId, categoryId, productTypeId, brandId, categoryQuery, destinations },
        nextCategoryId,
      );
      setCategoryId(next.categoryId);
      setProductTypeId(next.productTypeId);
      setDestinations(next.destinations);
    },
    [brandId, categoryId, categoryQuery, destinations, platform, productTypeId, vendorId],
  );

  return {
    platform,
    setPlatform,
    selectPlatform,
    sourceProductId,
    setSourceProductId,
    sourceKind,
    setSourceKind,
    sourceExternalId,
    setSourceExternalId,
    vendorId,
    setVendorId,
    selectVendor,
    categoryId,
    setCategoryId,
    selectCategory,
    productTypeId,
    setProductTypeId,
    brandId,
    setBrandId,
    name,
    setName,
    model,
    setModel,
    saleType,
    setSaleType,
    identityType,
    setIdentityType,
    isIranian,
    setIsIranian,
    fake,
    setFake,
    packageDimensions,
    setPackageDimensions,
    description,
    setDescription,
    advantages,
    setAdvantages,
    disadvantages,
    setDisadvantages,
    seoTitle,
    setSeoTitle,
    seoDescription,
    setSeoDescription,
    contentSections,
    setContentSections,
    basalamPricing,
    setBasalamPricing,
    variants,
    setVariants,
    attributes,
    setAttributes,
    photosDetail,
    setPhotosDetail,
    imageUrls,
    setImageUrls,
    instruction,
    setInstruction,
    categoryQuery,
    setCategoryQuery,
    destinations,
    setDestinations,
  };
}
