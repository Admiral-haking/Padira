'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { axiosRequest, safeJson } from '@/utils/axios-request';
import {
  Alert,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { ProductCreationGallery } from './product-creation-gallery';
import {
  ProductCreationAiPanel,
  type ProductCreationAiContext,
  type ProductCreationAiProposal,
} from './product-creation-ai-panel';
import { ProductCreationAttributeEditor } from './product-creation-attribute-editor';
import { ProductCreationResultCard } from './ProductCreationResultCard';
import { ProductCreationDestinationMatrix } from './ProductCreationDestinationMatrix';
import { ProductCreationOperationMonitor } from './ProductCreationOperationMonitor';
import { ProductCreationVariantEditor } from './product-creation-variant-editor';
import { ProductCreationCodeReservation } from './product-creation-code-reservation';
import { ProductCreationCapabilityPanel } from './ProductCreationCapabilityPanel';
import { ProductCreationReviewChecklist } from './ProductCreationReviewChecklist';
import { ProductCreationShell } from './ProductCreationShell';
import { ProductCreationAdvancedData } from './ProductCreationAdvancedData';
import { ProductCreationBasicDetails } from './ProductCreationBasicDetails';
import { ProductCreationPlatformPicker } from './ProductCreationPlatformPicker';
import { ProductSourceSelector } from './product-creation-source-selector';
import type { LocalProductSnapshot, ProductSourceSelectionMeta } from './product-creation-source';
import type { MarketplaceCategoryTheme } from './product-creation-contract';
import { normalizeMarketplaceCategoryTheme } from './product-creation-context';
import { useProductCreationAi } from './use-product-creation-ai';
import { useProductCreationDependencies } from './use-product-creation-dependencies';
import { useProductCreationFormState } from './use-product-creation-form-state';
import {
  buildProductCreationDraft,
  type ProductCreationAttributeDraft,
} from './product-creation-payload';
import { useProductCreationGallery } from './use-product-creation-gallery';
import { useProductCreationSubmit } from './use-product-creation-submit';
import {
  buildDestinationKey,
  normalizeOperationDestinations,
  useProductCreationOperation,
} from './use-product-creation-operation';
import {
  buildProductCreationReviewChecklist,
  buildProductCreationSummary,
  getNextProductCreationStep,
  getPreviousProductCreationStep,
  validateProductCreationStep,
  type ProductCreationWorkflowState,
} from './product-creation-workflow';
import type { ProductCreationDestination } from '@/services/marketplace/product-creation/orchestration-contract';
export default function MarketplaceProductCreationView() {
  const form = useProductCreationFormState();
  const [sourceProduct, setSourceProduct] = useState<LocalProductSnapshot | null>(null);
  const [selectedWorkflowStep, setSelectedWorkflowStep] = useState(0);
  const [advancedToolsOpen, setAdvancedToolsOpen] = useState(false);
  const { vendors, categories, productTypes, dependencyLoading, marketplaceContext } =
    useProductCreationDependencies(form.platform, form.vendorId, form.categoryId);
  const { galleryItems, galleryLoading, selectGalleryImage, uploadGalleryImage } =
    useProductCreationGallery(form.photosDetail, form.setPhotosDetail, form.setImageUrls);
  const theme: MarketplaceCategoryTheme = normalizeMarketplaceCategoryTheme(
    marketplaceContext.categoryTheme,
  );

  const currentDraft = useCallback(
    () =>
      buildProductCreationDraft({
        sourceProductId: form.sourceProductId,
        sourceKind: form.sourceKind,
        sourceExternalId: form.sourceExternalId,
        vendorId: form.vendorId,
        categoryId: form.categoryId,
        productTypeId: form.productTypeId,
        brandId: form.brandId,
        name: form.name,
        model: form.model,
        saleType: form.saleType,
        identityType: form.identityType,
        isIranian: form.isIranian,
        fake: form.fake,
        packageDimensions: form.packageDimensions,
        description: form.description,
        advantages: form.advantages,
        disadvantages: form.disadvantages,
        seoTitle: form.seoTitle,
        seoDescription: form.seoDescription,
        contentSections: form.contentSections,
        variants: form.variants,
        attributes: form.attributes,
        photosDetail: form.photosDetail,
        imageUrls: form.imageUrls,
        basalamPricing: form.basalamPricing,
      }),
    [form],
  );

  const {
    proposal,
    aiContext,
    inquiry,
    aiLoading,
    quality,
    approvalSection,
    analyze,
    inquire,
    approveProposal,
  } = useProductCreationAi({
    platform: form.platform,
    instruction: form.instruction,
    currentDraft,
    setName: form.setName,
    setModel: form.setModel,
    setDescription: form.setDescription,
    setAdvantages: form.setAdvantages,
    setDisadvantages: form.setDisadvantages,
    setSeoTitle: form.setSeoTitle,
    setSeoDescription: form.setSeoDescription,
    setContentSections: form.setContentSections,
  });
  const { loading, result, previewPassed, resetPreview, run } = useProductCreationSubmit(
    form.platform,
    {
      sourceProductId: form.sourceProductId,
      sourceKind: form.sourceKind,
      sourceExternalId: form.sourceExternalId,
      vendorId: form.vendorId,
      categoryId: form.categoryId,
      productTypeId: form.productTypeId,
      brandId: form.brandId,
      name: form.name,
      model: form.model,
      saleType: form.saleType,
      identityType: form.identityType,
      isIranian: form.isIranian,
      fake: form.fake,
      packageDimensions: form.packageDimensions,
      description: form.description,
      advantages: form.advantages,
      disadvantages: form.disadvantages,
      seoTitle: form.seoTitle,
      seoDescription: form.seoDescription,
      contentSections: form.contentSections,
      variants: form.variants,
      attributes: form.attributes,
      photosDetail: form.photosDetail,
      imageUrls: form.imageUrls,
      basalamPricing: form.basalamPricing,
    },
    form.destinations,
    theme,
  );

  const operationId = typeof result?.operationId === 'string' ? result.operationId : null;
  const operation = useProductCreationOperation(operationId);
  const currentDestination = useMemo<ProductCreationDestination>(
    () => ({ platform: form.platform, vendorId: form.vendorId, categoryId: form.categoryId }),
    [form.categoryId, form.platform, form.vendorId],
  );
  const contextByDestination = useMemo(
    () => ({
      [buildDestinationKey(currentDestination)]: {
        available: marketplaceContext.source !== 'marketplace-unavailable',
        stale: dependencyLoading,
        label: dependencyLoading ? 'در حال دریافت context' : 'context دریافت شد',
      },
    }),
    [currentDestination, dependencyLoading, marketplaceContext.source],
  );

  const previewImages = useMemo(
    () =>
      form.imageUrls
        .split(/\r?\n|,/)
        .map((value) => value.trim())
        .filter((value) => /^https?:\/\//i.test(value)),
    [form.imageUrls],
  );
  const submittedMediaCount =
    previewImages.length ||
    (form.photosDetail.images?.length ?? 0) ||
    (form.photosDetail.main_image ? 1 : 0);
  const sourceReady =
    form.sourceKind === 'local'
      ? Boolean(sourceProduct?.id && form.sourceProductId)
      : form.sourceKind === 'digikala'
        ? Boolean(form.sourceExternalId)
        : Boolean(form.sourceKind);
  const activeWorkflowStep =
    result?.status && result.status !== 'error'
      ? 4
      : previewPassed
        ? 3
        : form.categoryId && sourceReady
          ? 2
          : form.vendorId && sourceReady
            ? 1
            : 0;

  const workflowState = useMemo<ProductCreationWorkflowState>(
    () => ({
      source: form.sourceKind,
      sourceKind: form.sourceKind,
      sourceProductId: form.sourceProductId,
      sourceExternalId: form.sourceExternalId,
      platform: form.platform,
      vendorId: form.vendorId,
      categoryId: form.categoryId,
      productTypeId: form.productTypeId,
      name: form.name,
      model: form.model,
      variants: form.variants as unknown as Array<Record<string, unknown>>,
      attributes: form.attributes as unknown as Array<Record<string, unknown>>,
      requiredAttributes: (marketplaceContext.requiredAttributes || []) as Array<
        Record<string, unknown>
      >,
      imageUrls: form.imageUrls,
      mediaCount: submittedMediaCount,
      destinations: form.destinations as unknown as Array<Record<string, unknown>>,
      previewPassed,
      categoryTheme: theme,
      canCreateProduct: marketplaceContext.capabilities?.canCreateProduct,
    }),
    [
      form.categoryId,
      form.destinations,
      form.attributes,
      form.imageUrls,
      form.model,
      form.name,
      form.platform,
      form.productTypeId,
      form.sourceProductId,
      form.sourceExternalId,
      form.sourceKind,
      form.variants,
      form.vendorId,
      previewPassed,
      sourceProduct,
      submittedMediaCount,
      theme,
      marketplaceContext.capabilities,
      marketplaceContext.requiredAttributes,
    ],
  );

  useEffect(() => {
    setSelectedWorkflowStep((current) =>
      current > activeWorkflowStep ? activeWorkflowStep : Math.max(current, activeWorkflowStep),
    );
  }, [activeWorkflowStep]);

  useEffect(() => {
    resetPreview();
  }, [
    form.platform,
    form.sourceProductId,
    form.vendorId,
    form.categoryId,
    form.productTypeId,
    form.brandId,
    form.name,
    form.model,
    form.saleType,
    form.identityType,
    form.isIranian,
    form.fake,
    form.description,
    form.advantages,
    form.disadvantages,
    form.seoTitle,
    form.seoDescription,
    form.contentSections,
    form.variants,
    form.attributes,
    form.photosDetail,
    form.imageUrls,
    form.basalamPricing,
    resetPreview,
  ]);

  useEffect(() => {
    form.setDestinations([]);
    // Destination identities belong to the selected source product.
  }, [form.setDestinations, form.sourceProductId]);

  const workflowIssues = useMemo(
    () => validateProductCreationStep(selectedWorkflowStep, workflowState),
    [selectedWorkflowStep, workflowState],
  );
  const workflowSummary = useMemo(
    () => buildProductCreationSummary(workflowState, selectedWorkflowStep),
    [selectedWorkflowStep, workflowState],
  );
  const reviewChecklist = useMemo(
    () => buildProductCreationReviewChecklist(workflowState),
    [workflowState],
  );

  function handleWorkflowStepChange(step: number) {
    if (step <= activeWorkflowStep + 1) setSelectedWorkflowStep(step);
  }

  function handleWorkflowBack() {
    const previous = getPreviousProductCreationStep(selectedWorkflowStep);
    if (previous !== null) setSelectedWorkflowStep(previous);
  }

  function handleWorkflowNext() {
    const blockingIssues = workflowIssues.filter(
      (item) =>
        item.severity !== 'pending' &&
        !(selectedWorkflowStep === 4 && item.code === 'preview_required'),
    );
    if (blockingIssues.length) {
      toast.error('ابتدا خطاهای همین مرحله را اصلاح کنید');
      return;
    }
    if (selectedWorkflowStep === 4 && !previewPassed) {
      void run('preview');
      return;
    }
    if (selectedWorkflowStep === 4) {
      void run('submit');
      return;
    }
    const next = getNextProductCreationStep(selectedWorkflowStep, workflowState);
    if (next !== null) setSelectedWorkflowStep(next);
  }

  function handleSourceSelect(
    product: LocalProductSnapshot | null,
    rows: typeof form.variants,
    meta?: ProductSourceSelectionMeta,
  ) {
    setSourceProduct(product);
    const kind = meta?.kind ?? (product ? 'local' : 'manual');
    form.setSourceKind(kind);
    form.setSourceExternalId(meta?.externalId ?? '');
    form.setSourceProductId(kind === 'local' ? (product?.id ?? '') : '');
    form.setVariants(rows);
    form.setDestinations([]);
    setSelectedWorkflowStep(0);
    if (!product) return;
    form.setName(product.title);
    form.setDescription(product.description);
    form.setProductTypeId(product.productTypeId);
    if (product.brand && /^\d+$/.test(product.brand)) form.setBrandId(product.brand);
    if (meta?.imageUrls?.length) form.setImageUrls(meta.imageUrls.join('\n'));
    toast.success(
      kind === 'digikala'
        ? 'اطلاعات دیجی‌کالا برای ویرایش بارگذاری شد'
        : 'اطلاعات محصول برای ویرایش مقصد بارگذاری شد',
    );
  }

  function handleManualSource() {
    setSourceProduct(null);
    form.setSourceKind('manual');
    form.setSourceProductId('');
    form.setSourceExternalId('manual');
    form.setDestinations([]);
    setSelectedWorkflowStep(0);
  }

  function handleVariantRowsChange(rows: typeof form.variants) {
    form.setVariants(rows);
    setSourceProduct((current) =>
      current
        ? {
            ...current,
            variants: current.variants.map((variant) => {
              const row = rows.find((candidate) => candidate.localVariantId === variant.id);
              return row?.supplierCode ? { ...variant, barcode: row.supplierCode } : variant;
            }),
          }
        : current,
    );
  }

  function addCurrentDestination() {
    if (!form.vendorId || !form.categoryId) {
      toast.error('برای افزودن مقصد، غرفه و دستهٔ واقعی را انتخاب کنید');
      return;
    }
    const next = normalizeOperationDestinations([...form.destinations, currentDestination]);
    if (next.length === form.destinations.length) {
      toast.info('این مقصد قبلاً انتخاب شده است');
      return;
    }
    form.setDestinations(next);
    toast.success('مقصد به عملیات چندپنلی اضافه شد');
  }

  async function retrySelectedOperation(childJobIds: string[]) {
    if (!operationId) return;
    const response = await axiosRequest(
      `/api/marketplace/product-creation-operations/${encodeURIComponent(operationId)}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'retry_selected', childJobIds }),
      },
    );
    const data = await safeJson<{ accepted?: string[]; error?: string }>(response);
    if (!response.ok) {
      toast.error(data.error || 'retry مقصدها ناموفق بود');
      return;
    }
    toast.success(`${data.accepted?.length || 0} مقصد برای retry پذیرفته شد`);
  }

  return (
    <ProductCreationShell
      title="دستیار ساخت و ارسال محصول"
      subtitle="محصول سایت منبع حقیقت است؛ قوانین مقصد، کدها و read-back قبل از اتصال نهایی بررسی می‌شوند."
      activeStep={selectedWorkflowStep}
      highestStep={activeWorkflowStep}
      summary={workflowSummary}
      issues={workflowIssues}
      loading={loading}
      previewPassed={previewPassed}
      advancedToolsOpen={advancedToolsOpen}
      onToggleAdvancedTools={() => setAdvancedToolsOpen((current) => !current)}
      canContinue={workflowIssues.every((item) => item.severity === 'pending')}
      onStepChange={handleWorkflowStepChange}
      onBack={handleWorkflowBack}
      onNext={handleWorkflowNext}
    >
      {selectedWorkflowStep === 0 ? (
        <Box>
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={2}>
                <Stack
                  direction={{ xs: 'column', md: 'row' }}
                  justifyContent="space-between"
                  gap={1}
                >
                  <Box>
                    <Typography variant="h6" fontWeight={800}>
                      ۱. محصول منبع سایت
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      انتخاب محصول واقعی، اتصال واریانت‌ها و استفاده از موجودی قابل‌فروش فعلی.
                    </Typography>
                  </Box>
                  {sourceProduct ? (
                    <Chip label={`${sourceProduct.variants.length} واریانت متصل`} color="success" />
                  ) : null}
                </Stack>
                <ProductSourceSelector
                  product={sourceProduct}
                  onSelect={handleSourceSelect}
                  onManual={handleManualSource}
                  disabled={loading}
                />
              </Stack>
            </CardContent>
          </Card>

          {advancedToolsOpen ? (
            <Accordion variant="outlined" defaultExpanded={false}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                پیشنهاد هوش مصنوعی (اختیاری)
                {proposal ? (
                  <Chip size="small" color="info" label="پیشنهاد آماده است" sx={{ mr: 1 }} />
                ) : null}
              </AccordionSummary>
              <AccordionDetails>
                <ProductCreationAiPanel
                  platform={form.platform}
                  vendorId={form.vendorId}
                  categoryId={form.categoryId}
                  instruction={form.instruction}
                  proposal={proposal as ProductCreationAiProposal | null}
                  aiContext={aiContext as ProductCreationAiContext | null}
                  aiLoading={aiLoading}
                  quality={quality}
                  approvalSection={approvalSection}
                  onInstructionChange={form.setInstruction}
                  onAnalyze={analyze}
                  onApproveSection={approveProposal}
                />
              </AccordionDetails>
            </Accordion>
          ) : null}
        </Box>
      ) : null}

      {selectedWorkflowStep === 1 ? (
        <Box>
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={2}>
                <Typography variant="h6" fontWeight={800}>
                  ۲. مقصد و قوانین واقعی
                </Typography>
                <ProductCreationPlatformPicker
                  value={form.platform}
                  capability={marketplaceContext.capabilities}
                  onChange={form.selectPlatform}
                  disabled={loading}
                />
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                  <TextField
                    select
                    id="vendorId"
                    label="غرفه / کد فروشنده"
                    value={form.vendorId}
                    onChange={(event) => form.selectVendor(event.target.value)}
                    fullWidth
                    required
                    disabled={dependencyLoading || loading}
                  >
                    {vendors.map((vendor) => (
                      <MenuItem key={vendor.value} value={vendor.value}>
                        {vendor.labelFa}
                      </MenuItem>
                    ))}
                    {!vendors.length ? <MenuItem value="">غرفه‌ای ثبت نشده</MenuItem> : null}
                  </TextField>
                </Stack>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                  <TextField
                    label="جست‌وجوی دسته‌بندی"
                    value={form.categoryQuery}
                    onChange={(event) => form.setCategoryQuery(event.target.value)}
                    placeholder="مسیر یا شناسه دسته واقعی مقصد"
                    fullWidth
                    disabled={dependencyLoading || loading}
                  />
                  <TextField
                    select
                    id="categoryId"
                    label="دسته‌بندی مقصد"
                    value={form.categoryId}
                    onChange={(event) => form.selectCategory(event.target.value)}
                    fullWidth
                    required
                    disabled={dependencyLoading || loading || !categories.length}
                  >
                    {categories
                      .filter((category) =>
                        `${category.path} ${category.titleFa} ${category.id}`
                          .toLowerCase()
                          .includes(form.categoryQuery.trim().toLowerCase()),
                      )
                      .slice(0, 300)
                      .map((category) => (
                        <MenuItem key={String(category.id)} value={String(category.id)}>
                          {category.path || category.titleFa || category.id} · شناسه {category.id}
                        </MenuItem>
                      ))}
                  </TextField>
                  {form.platform === 'digikala' ? (
                    <TextField
                      id="brandId"
                      label="شناسه برند مقصد"
                      value={form.brandId}
                      onChange={(event) => form.setBrandId(event.target.value)}
                      fullWidth
                      required
                      disabled={loading}
                      inputProps={{ dir: 'ltr' }}
                    />
                  ) : null}
                </Stack>
                <Alert
                  severity={
                    marketplaceContext.source === 'marketplace-unavailable' ? 'error' : 'info'
                  }
                >
                  {dependencyLoading
                    ? 'در حال دریافت غرفه‌ها، دسته‌بندی و قوانین مقصد…'
                    : categories.length
                      ? `${categories.length.toLocaleString('fa-IR')} دسته از ${form.platform === 'digikala' ? 'دیجی‌کالا' : form.platform === 'basalaam' ? 'باسلام' : 'اسنپ‌شاپ'} دریافت شد.`
                      : 'برای دریافت دسته‌ها ابتدا غرفه مقصد را انتخاب کنید.'}
                  {form.platform === 'snapp' ? (
                    <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
                      ساخت مستقیم اسنپ‌شاپ عمداً غیرفعال است؛ endpoint رسمی ایجاد محصول هنوز تأیید
                      نشده.
                    </Typography>
                  ) : null}
                  {marketplaceContext.warnings?.map((warning, index) => (
                    <Typography
                      key={`marketplace-warning-${index}`}
                      variant="caption"
                      display="block"
                      sx={{ mt: 0.5 }}
                    >
                      {warning}
                    </Typography>
                  ))}
                </Alert>
                <ProductCreationDestinationMatrix
                  destinations={form.destinations}
                  availableVendors={vendors}
                  availableCategories={categories}
                  contextByDestination={contextByDestination}
                  currentDestination={currentDestination}
                  onAddCurrent={addCurrentDestination}
                  onChange={form.setDestinations}
                />
                {form.categoryId ? (
                  <Alert
                    severity={marketplaceContext.requiredAttributes?.length ? 'success' : 'warning'}
                  >
                    <Typography variant="body2" fontWeight={700}>
                      دسته مقصد: {marketplaceContext.selectedCategory?.path || form.categoryId}
                    </Typography>
                    <Typography variant="caption" display="block">
                      {marketplaceContext.requiredAttributes?.length
                        ? `${marketplaceContext.requiredAttributes.length} ویژگی واقعی این دسته از ${form.platform === 'digikala' ? 'دیجی‌کالا' : 'باسلام'} دریافت شد. پیش از ثبت، ویژگی‌های دارای علامت اجباری را در مرحلهٔ واریانت و رسانه تکمیل کنید.`
                        : 'ویژگی اجباری دسته هنوز از اتصال مقصد دریافت نشده است؛ ثبت نهایی تا اعتبارسنجی مقصد قطعی نیست.'}
                    </Typography>
                  </Alert>
                ) : null}
                {advancedToolsOpen ? (
                  <Accordion variant="outlined">
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      ابزارهای کمکی و قوانین تکمیلی (اختیاری)
                      {inquiry ? (
                        <Chip size="small" color="info" label="استعلام آماده است" sx={{ mr: 1 }} />
                      ) : null}
                    </AccordionSummary>
                    <AccordionDetails>
                      <Stack spacing={2}>
                        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                          <TextField
                            select
                            label="نوع کالای داخلی"
                            value={form.productTypeId}
                            onChange={(event) => form.setProductTypeId(event.target.value)}
                            fullWidth
                            disabled={!productTypes.length || loading}
                          >
                            <MenuItem value="">انتخاب نوع کالای سایت</MenuItem>
                            {productTypes.map((type) => (
                              <MenuItem key={String(type.id)} value={String(type.id)}>
                                {type.name || type.title || type.id}
                              </MenuItem>
                            ))}
                          </TextField>
                          <Button
                            variant="outlined"
                            onClick={inquire}
                            disabled={aiLoading || !form.vendorId || !form.categoryId}
                            sx={{ minWidth: 180, minHeight: 56 }}
                          >
                            استعلام قوانین مقصد
                          </Button>
                        </Stack>
                        {inquiry ? (
                          <Alert severity="info">
                            استعلام انجام شد:{' '}
                            {(inquiry.sources || []).join('، ') || 'منبعی ثبت نشد'}
                            {inquiry.warnings?.length ? ` — ${inquiry.warnings.join(' | ')}` : ''}
                          </Alert>
                        ) : null}
                        <ProductCreationCapabilityPanel
                          platform={form.platform}
                          capability={marketplaceContext.capabilities}
                          warnings={marketplaceContext.warnings}
                          vendorId={form.vendorId}
                        />
                      </Stack>
                    </AccordionDetails>
                  </Accordion>
                ) : null}
              </Stack>
            </CardContent>
          </Card>
        </Box>
      ) : null}

      {selectedWorkflowStep === 2 ? (
        <ProductCreationBasicDetails
          platform={form.platform}
          name={form.name}
          onNameChange={form.setName}
          model={form.model}
          onModelChange={form.setModel}
          saleType={form.saleType}
          onSaleTypeChange={form.setSaleType}
          identityType={form.identityType}
          onIdentityTypeChange={form.setIdentityType}
          isIranian={form.isIranian}
          onIranianChange={form.setIsIranian}
          fake={form.fake}
          onFakeChange={form.setFake}
          packageDimensions={form.packageDimensions}
          onPackageDimensionsChange={form.setPackageDimensions}
          description={form.description}
          onDescriptionChange={form.setDescription}
          advantages={form.advantages}
          onAdvantagesChange={form.setAdvantages}
          disadvantages={form.disadvantages}
          onDisadvantagesChange={form.setDisadvantages}
          basalamPricing={form.basalamPricing}
          onBasalamPricingChange={form.setBasalamPricing}
          loading={loading}
        />
      ) : null}

      {selectedWorkflowStep === 3 ? (
        <Box>
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={2}>
                <Typography variant="h6" fontWeight={800}>
                  ۴. واریانت و رسانه
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  ویژگی‌های اجباری، کد فروشنده، قیمت، موجودی و تصاویر را در همین مرحله تکمیل کنید؛
                  نتیجهٔ نهایی فقط پس از read-back مقصد معتبر است.
                </Typography>
                <Box id="attributes">
                  <ProductCreationAttributeEditor
                    rows={form.attributes}
                    requiredAttributes={
                      (marketplaceContext.requiredAttributes || []) as Array<{
                        id?: string;
                        title?: string;
                        required?: boolean;
                      }>
                    }
                    onChange={(rows: ProductCreationAttributeDraft[]) => form.setAttributes(rows)}
                    disabled={loading}
                  />
                </Box>
                <Divider />
                <ProductCreationVariantEditor
                  rows={form.variants}
                  theme={theme}
                  priceUnit={form.platform === 'basalaam' ? 'ریال' : 'تومان'}
                  onChange={handleVariantRowsChange}
                  disabled={loading}
                />
                {form.sourceKind === 'local' && form.sourceProductId ? (
                  <ProductCreationCodeReservation
                    sourceProductId={form.sourceProductId}
                    rows={form.variants}
                    onRowsChange={handleVariantRowsChange}
                    disabled={loading}
                  />
                ) : (
                  <Alert severity="info">
                    این منبع محصول شناسهٔ محلی ندارد؛ کد فروشندهٔ هر واریانت را از دادهٔ واردشده
                    استفاده یا در جدول بالا دستی تکمیل کنید.
                  </Alert>
                )}
                <Alert severity="info">
                  نوع تنوع فعلی مقصد:{' '}
                  <strong>
                    {theme === 'colored'
                      ? 'رنگی'
                      : theme === 'sized'
                        ? 'سایزبندی'
                        : 'بدون رنگ/سایز'}
                  </strong>
                  . شناسه‌های مقصد باید از context واقعی انتخاب شوند.
                </Alert>
                <Divider />
                <Box>
                  <Typography variant="subtitle1" fontWeight={800}>
                    رسانهٔ محصول
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    حداقل یک تصویر معتبر لازم است. تصویر اصلی و تصاویر رنگ‌ها را قبل از ثبت بررسی
                    کنید.
                  </Typography>
                </Box>
                <TextField
                  id="imageUrls"
                  label="URL تصاویر، هر خط یک تصویر"
                  value={form.imageUrls}
                  onChange={(event) => form.setImageUrls(event.target.value)}
                  multiline
                  minRows={3}
                  fullWidth
                  disabled={loading}
                  helperText="تصویر اصلی و تصاویر مقصد در مرحلهٔ ثبت توسط API مقصد اعتبارسنجی می‌شوند."
                />
                {previewImages.length ? (
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {previewImages.map((url) => (
                      <Box
                        key={url}
                        component="img"
                        src={url}
                        alt="پیش‌نمایش محصول"
                        sx={{
                          width: 96,
                          height: 96,
                          objectFit: 'cover',
                          borderRadius: 1,
                          border: 1,
                          borderColor: 'divider',
                        }}
                      />
                    ))}
                  </Stack>
                ) : null}
                <ProductCreationGallery
                  items={galleryItems}
                  loading={galleryLoading}
                  onSelect={selectGalleryImage}
                  onUpload={uploadGalleryImage}
                  onUploadError={(error) =>
                    toast.error(error instanceof Error ? error.message : 'آپلود تصویر ناموفق بود')
                  }
                />
                {advancedToolsOpen ? (
                  <ProductCreationAdvancedData
                    attributes={form.attributes}
                    photosDetail={form.photosDetail}
                    onAttributesChange={form.setAttributes}
                    onPhotosDetailChange={form.setPhotosDetail}
                    disabled={loading}
                  />
                ) : null}
              </Stack>
            </CardContent>
          </Card>
        </Box>
      ) : null}

      {selectedWorkflowStep === 4 ? (
        <Box>
          <ProductCreationReviewChecklist
            items={reviewChecklist}
            onSelectStep={handleWorkflowStepChange}
          />
          <Box sx={{ height: 1.5 }} />
          <Card id="preview" variant="outlined" sx={{ boxShadow: { xs: 0, md: 1 } }}>
            <CardContent>
              <Stack spacing={1.25}>
                <Box>
                  <Typography fontWeight={800}>۵. بررسی و ثبت</Typography>
                  <Typography variant="caption" color="text.secondary">
                    ابتدا preview بگیرید؛ ثبت نهایی فقط پس از validation و read-back نتیجه را قطعی
                    می‌کند.
                  </Typography>
                </Box>
                <Alert severity={previewPassed ? 'success' : 'info'}>
                  {previewPassed
                    ? 'پیش‌نمایش سرور معتبر است؛ دکمهٔ پایین برای ثبت نهایی فعال شده است.'
                    : 'دکمهٔ پایین ابتدا اعتبارسنجی و پیش‌نمایش سرور را اجرا می‌کند.'}
                </Alert>
              </Stack>
            </CardContent>
          </Card>
          {operation.snapshot ? (
            <ProductCreationOperationMonitor
              snapshot={operation.snapshot}
              error={operation.error}
              onRetry={retrySelectedOperation}
            />
          ) : result ? (
            <ProductCreationResultCard result={result} />
          ) : null}
        </Box>
      ) : null}
    </ProductCreationShell>
  );
}
