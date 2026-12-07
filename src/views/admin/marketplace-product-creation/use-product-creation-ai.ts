'use client';

import { useCallback, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import { axiosRequest } from '@/utils/axios-request';
import type {
  ProductCreationAiContext,
  ProductCreationAiProposal,
  ProductCreationPlatform,
} from './product-creation-ai-panel';
import type { ProductContentReviewSection } from './ProductContentProposalDiff';
import type { ProductCreationContentSections } from './product-creation-payload';

type AiDraft = Record<string, unknown>;

type UseProductCreationAiOptions = {
  platform: ProductCreationPlatform;
  instruction: string;
  currentDraft: () => AiDraft;
  setName: Dispatch<SetStateAction<string>>;
  setModel: Dispatch<SetStateAction<string>>;
  setDescription: Dispatch<SetStateAction<string>>;
  setAdvantages: Dispatch<SetStateAction<string>>;
  setDisadvantages: Dispatch<SetStateAction<string>>;
  setSeoTitle: Dispatch<SetStateAction<string>>;
  setSeoDescription: Dispatch<SetStateAction<string>>;
  setContentSections: Dispatch<SetStateAction<ProductCreationContentSections>>;
};

export type ProductContentSection = ProductContentReviewSection;

export function useProductCreationAi(options: UseProductCreationAiOptions) {
  const [proposal, setProposal] = useState<ProductCreationAiProposal | null>(null);
  const [aiContext, setAiContext] = useState<ProductCreationAiContext | null>(null);
  const [inquiry, setInquiry] = useState<ProductCreationAiContext | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [quality, setQuality] = useState<ProductCreationAiProposal['quality'] | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const [proposalDigest, setProposalDigest] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftVersion, setDraftVersion] = useState<number | null>(null);
  const [approvalSection, setApprovalSection] = useState<ProductContentSection | null>(null);

  const request = useCallback(
    async (instruction: string, draft = options.currentDraft()) => {
      const response = await axiosRequest('/api/ai/product-creation', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mode: 'content',
          schemaVersion: 1,
          marketplace: options.platform,
          instruction,
          draft,
          images: extractImages(draft),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'عملیات هوش مصنوعی ناموفق بود');
      return data;
    },
    [options],
  );

  const analyze = useCallback(async () => {
    setAiLoading(true);
    setProposal(null);
    setAiContext(null);
    setQuality(null);
    setRequestId(null);
    setFingerprint(null);
    setProposalDigest(null);
    setDraftId(null);
    setDraftVersion(null);
    try {
      const initialDraft = options.currentDraft();
      const data = await request(options.instruction, initialDraft);
      const draftResponse = await axiosRequest('/api/marketplace/product-creation/drafts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          payload: initialDraft,
          source: initialDraft.source || 'manual',
        }),
      });
      const savedDraft = await draftResponse.json().catch(() => ({}));
      if (!draftResponse.ok || !savedDraft?.id) {
        throw new Error(savedDraft?.error || 'ذخیره پیش‌نویس برای تأیید محتوا ناموفق بود');
      }
      setProposal(data.proposal);
      setAiContext(data.context);
      setQuality(data.quality ?? null);
      setRequestId(data.requestId ?? null);
      setFingerprint(data.fingerprint ?? null);
      setProposalDigest(data.proposalDigest ?? null);
      setDraftId(String(savedDraft.id));
      setDraftVersion(Number(savedDraft.draft?.version ?? 1));
      toast.success('پیشنهاد آماده بررسی است؛ هنوز چیزی ذخیره نشده');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'خطا در ارتباط با دستیار');
    } finally {
      setAiLoading(false);
    }
  }, [options.instruction, request]);

  const inquire = useCallback(async () => {
    setInquiry(null);
    setAiLoading(true);
    try {
      const data = await request(
        'فقط قوانین، دسته، ویژگی‌های اجباری، روش ارسال و غرفه‌های قابل استفاده را استعلام کن و پیشنهاد تولید نده.',
      );
      setInquiry(data.context);
      toast.success('اطلاعات پلتفرم استعلام شد');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'استعلام ناموفق بود');
    } finally {
      setAiLoading(false);
    }
  }, [request]);

  const applyProposalLocally = useCallback(
    (nextProposal: ProductCreationAiProposal, section: ProductContentSection) => {
      if (section === 'sales') {
        options.setName(nextProposal.title || '');
        options.setModel(nextProposal.model || '');
        options.setDescription(nextProposal.description || '');
        options.setAdvantages((nextProposal.advantages || []).join('\n'));
        options.setDisadvantages((nextProposal.disadvantages || []).join('\n'));
      }
      if (section === 'seo') {
        options.setSeoTitle(nextProposal.seoTitle || '');
        options.setSeoDescription(nextProposal.seoDescription || '');
        options.setContentSections((current) => ({
          ...current,
          imageAlt: nextProposal.imageAlt || [],
        }));
      }
      if (section === 'specifications') {
        options.setContentSections((current) => ({
          ...current,
          usage: nextProposal.usage || [],
          careInstructions: nextProposal.careInstructions || [],
          packageContents: nextProposal.packageContents || [],
          warnings: nextProposal.warnings || [],
          specifications: nextProposal.specifications || [],
        }));
      }
    },
    [options],
  );

  const approveProposal = useCallback(
    async (section: ProductContentSection = 'sales') => {
      if (!proposal || !draftId || !proposalDigest || draftVersion === null) {
        toast.error('پیشنهاد یا پیش‌نویس قابل تأیید نیست؛ دوباره تحلیل کنید');
        return;
      }
      setApprovalSection(section);
      try {
        const response = await axiosRequest(
          `/api/marketplace/product-creation/drafts/${encodeURIComponent(draftId)}/content-approval`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              proposalDigest,
              expectedVersion: draftVersion,
              patch: buildContentApprovalPatch(proposal, section),
              proposal,
            }),
          },
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (response.status === 409)
            throw new Error('پیش‌نویس تغییر کرده است؛ دوباره تحلیل کنید');
          throw new Error(data.error || 'ثبت تأیید محتوا ناموفق بود');
        }
        applyProposalLocally(proposal, section);
        setDraftVersion(Number(data.draft?.version ?? draftVersion + 1));
        setProposal(null);
        toast.success('بخش انتخاب‌شده پس از تأیید سرور در فرم اعمال شد');
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'ثبت تأیید محتوا ناموفق بود');
      } finally {
        setApprovalSection(null);
      }
    },
    [applyProposalLocally, draftId, draftVersion, proposal, proposalDigest],
  );

  return {
    proposal,
    aiContext,
    inquiry,
    aiLoading,
    quality,
    requestId,
    fingerprint,
    proposalDigest,
    draftId,
    draftVersion,
    approvalSection,
    analyze,
    inquire,
    approveProposal,
  };
}

function buildContentApprovalPatch(
  proposal: ProductCreationAiProposal,
  section: ProductContentSection,
) {
  if (section === 'sales') {
    return {
      title: proposal.title || '',
      model: proposal.model || '',
      description: proposal.description || '',
      advantages: proposal.advantages || [],
      disadvantages: proposal.disadvantages || [],
    };
  }
  if (section === 'seo') {
    return {
      seoTitle: proposal.seoTitle || '',
      seoDescription: proposal.seoDescription || '',
      contentSections: { imageAlt: proposal.imageAlt || [] },
    };
  }
  return {
    contentSections: {
      usage: proposal.usage || [],
      careInstructions: proposal.careInstructions || [],
      packageContents: proposal.packageContents || [],
      warnings: proposal.warnings || [],
      specifications: proposal.specifications || [],
    },
  };
}

function extractImages(draft: AiDraft) {
  const urls = String(draft.imageUrls ?? '')
    .split(/\r?\n|,/)
    .map((value) => value.trim())
    .filter((value) => /^https?:\/\//i.test(value));
  return urls.map((url, index) => ({ ref: index === 0 ? 'main' : `image-${index}`, url }));
}
