# Product Content Assistant Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a server-validated, evidence-backed product-content assistant to `/admin/marketplace-product-creation` without allowing AI to mutate marketplace identifiers, variants, price, stock, or activation state.

**Architecture:** Keep the existing legacy AI response and marketplace submission paths intact. Add a typed `product-content` domain layer, a `mode: "content"` application path in the existing AI route, and an atomic draft approval endpoint. The UI renders a proposal/diff and only applies explicitly selected content fields after the server records an approval.

**Tech Stack:** Next.js 15 route handlers, TypeScript, Zod, Mongoose, Vitest, MUI, existing `chatCompletionWithRetry` provider proxy.

**Spec:** `docs/superpowers/specs/2026-11-28-product-content-assistant-design.md`

## Global Constraints

- Only the `padira-site` application is in scope for this implementation.
- Legacy requests to `/api/ai/product-creation` must keep their current response shape.
- Content proposals may update only textual content, SEO fields, content sections, and image alt text; never operational marketplace fields.
- Success requires explicit admin approval; a proposal alone is never persisted into a draft.
- `snapp` is an explicit marketplace value and must never silently resolve to Digikala.
- Every draft mutation is scoped by authenticated actor, `siteKey`, draft id, and optimistic `version`.
- Request body is capped at 256 KB; admin instruction is capped at 6,000 characters; secrets and raw credentials never enter prompts, logs, or responses.
- Existing integer Toman money, variant inventory truth, idempotency, and marketplace read-back contracts are unchanged.
- No `.env`, credential, production mutation, or migration is part of this plan.

## Review Focus

- A content request for `snapp` must return Snapp context or an explicit unsupported error, never Digikala context — covered by Task 2 route/domain tests.
- A model response containing `price`, `stock`, `supplierCode`, `targetId`, or active-state fields must be rejected/stripped and never applied — covered by Tasks 1–3.
- A draft belonging to another actor or site must be indistinguishable from not-found for mutation — covered by Task 4 service/route tests.
- A stale two-tab approval must return `409 draft_version_conflict` and leave the newer draft untouched — covered by Task 4.
- An image alt proposal must reference an image in the submitted gallery and an unsupported number/medical claim must become `needsReview` — covered by Task 1.

---

### Task 1: Product-content domain contract, fact ledger, and deterministic quality gate

**Files:**
- Create: `src/domain/product-content/contracts.ts`
- Create: `src/domain/product-content/profiles.ts`
- Create: `src/domain/product-content/facts.ts`
- Create: `src/domain/product-content/validator.ts`
- Create: `src/domain/product-content/index.ts`
- Test: `tests/product-content-domain.test.ts`

**Interfaces:**
- `ProductContentRequestContext = { marketplace: 'digikala' | 'basalaam' | 'snapp'; categoryId?: string; productTypeId?: string; categoryLabel?: string; contextVersion?: string; images: Array<{ ref: string; url: string }>; siteKey: string }`.
- `ProductContentFact = { id: string; path: string; value: unknown; source: { kind: 'structured_input' | 'official_source_text' | 'marketplace_context' | 'admin_instruction'; ref?: string; version?: string; retrievedAt?: string }; verified: boolean; allowedInContent: boolean }`.
- `ProductContentProposal` contains `schemaVersion`, `title`, `model`, `description`, `advantages`, `disadvantages`, `usage`, `careInstructions`, `packageContents`, `warnings`, `specifications`, `seoTitle`, `seoDescription`, `imageAlt: Array<{ imageRef: string; text: string }>`, `attributeSuggestions`, `evidence`, and `needsReview`.
- `buildProductContentFacts(input: { draft: Record<string, unknown>; instruction: string; context: ProductContentRequestContext; marketplaceRules?: unknown }): ProductContentFact[]` must exclude secrets and operational identifiers from content-authoring facts.
- `selectProductContentProfile(input: { categoryId?: string; productTypeId?: string; categoryLabel?: string; title?: string }): 'footwear' | 'clothing' | 'digital' | 'beauty_food' | 'home_kitchen' | 'generic'`.
- `parseProductContentProposal(value: unknown): ProductContentModelProposal` must accept only the content schema and drop unknown/operational fields.
- `validateProductContentProposal(input: { proposal: ProductContentModelProposal; facts: ProductContentFact[]; profile: ProductContentProfile; images: Array<{ ref: string; url: string }>; }): { proposal: ProductContentProposal; quality: { valid: boolean; score: number; issues: Array<{ path: string; message: string; severity: 'warning' | 'blocking' }> } }`.
- `digestProductContentFacts(facts: ProductContentFact[]): string` and `digestProductContentProposal(proposal: ProductContentProposal): string` return stable SHA-256 digests for cache and approval records.

- [ ] **Step 1: Write the failing domain tests.** Assert profile selection, fact provenance, unknown-field stripping, operational-field rejection, image-alt binding, unsupported number/medical claim review, deterministic score weights (40/25/20/15), and plain-text enforcement.
- [ ] **Step 2: Run the focused tests and verify RED.** Run `npx vitest run tests/product-content-domain.test.ts`; expected failures must identify missing domain exports/behavior, not test setup errors.
- [ ] **Step 3: Implement the domain modules.** Use Zod for the model-facing shape, stable serialization for digests, explicit category profile rules, and server-derived evidence/confidence/needsReview. Treat an invalid image ref, unsupported claim, HTML/Markdown, or unbacked numeric fact as a blocking or warning issue according to the profile.
- [ ] **Step 4: Run the focused tests and verify GREEN.** Re-run the same command and then `npm test -- --runInBand` is not supported by Vitest; run `npm test` after Task 1 to catch regressions.
- [ ] **Step 5: Commit the task.** Commit with `feat: add product content domain guardrails`.

### Task 2: Content-mode AI application service and route boundaries

**Files:**
- Create: `src/services/ai/product-content-assistant.ts`
- Modify: `src/app/api/ai/product-creation/route.ts`
- Test: `tests/product-content-ai-route.test.ts`

**Interfaces:**
- `ContentRequestSchema` accepts `mode: 'content'`, `schemaVersion: 1`, exact marketplace enum, optional `categoryId`, `productTypeId`, `instruction`, `draft`, `images`, and `contextVersion`.
- `generateProductContentProposal(input: { request: ContentRequest; provider: AssistantAiProvider; actorId: string; siteKey: string }): Promise<{ proposal: ProductContentProposal; quality: QualityReport; provider: string; requestId: string; context: { profile: string; sources: string[]; version?: string }; fingerprint: string }>`.
- `readMarketplaceContext` must accept and branch explicitly for `digikala`, `basalaam`, and `snapp`; missing/unsupported Snapp context is returned as a typed warning/error, never as Digikala rules.

- [ ] **Step 1: Write failing tests.** Cover content-mode response shape, exact Snapp routing, body >256 KB rejection, instruction >6,000 rejection, prompt injection treated as admin text rather than system instructions, provider/fallback reporting, and legacy mode compatibility.
- [ ] **Step 2: Run `npx vitest run tests/product-content-ai-route.test.ts` and verify RED.** The failures must be due to absent content-mode behavior or service exports.
- [ ] **Step 3: Implement the service and route branch.** Keep the existing legacy parser/response path unchanged. For content mode, project only safe draft/context fields, build the profile prompt from the fact ledger, parse through the domain schema, validate server-side, calculate the fingerprint, and call the existing proxy with a bounded output budget and cache key. Use a request id in the response/audit log without logging prompt contents.
- [ ] **Step 4: Run focused tests GREEN and then `npm test`.** Confirm no existing marketplace AI regression fails.
- [ ] **Step 5: Commit with `feat: add validated content assistant mode`.

### Task 3: Typed content state, payload projection, and proposal application

**Files:**
- Modify: `src/views/admin/marketplace-product-creation/use-product-creation-form-state.ts`
- Modify: `src/views/admin/marketplace-product-creation/product-creation-payload.ts`
- Modify: `src/views/admin/marketplace-product-creation/use-product-creation-ai.ts`
- Modify: `src/views/admin/marketplace-product-creation/product-creation-ai-panel.tsx`
- Modify: `src/views/admin/marketplace-product-creation/index.tsx`
- Test: `tests/product-creation-content-form.test.ts`

**Interfaces:**
- Form state adds `seoTitle`, `seoDescription`, `contentSections` typed as `{ usage: string[]; careInstructions: string[]; packageContents: string[]; warnings: string[]; specifications: Array<{ key: string; label: string; value: string }>; imageAlt: Array<{ imageRef: string; text: string }> }`.
- `buildProductCreationDraft` and `buildProductCreationPayload` include the typed content fields but never copy AI operational fields.
- `useProductCreationAi` sends `{ mode: 'content', schemaVersion: 1, images, draft }` and exposes `quality`, `requestId`, `fingerprint`, and section-level apply methods; `applyProposal` can only call content setters.

- [ ] **Step 1: Write failing tests.** Assert content fields are included in draft payload, AI application cannot call/set brand/category/variants/price/stock/active, section apply preserves unselected fields, and image alt refs remain bound.
- [ ] **Step 2: Run `npx vitest run tests/product-creation-content-form.test.ts` and verify RED.**
- [ ] **Step 3: Implement typed state and safe projection.** Preserve existing form fields and legacy import behavior; remove operational-field application from content mode. Keep section apply pure and explicit so the UI can show a diff before calling it.
- [ ] **Step 4: Run focused tests and `npm test`; verify GREEN.**
- [ ] **Step 5: Commit with `feat: add typed product content form state`.

### Task 4: Durable draft approval, ownership scope, and optimistic concurrency

**Files:**
- Modify: `src/models/marketplace/ProductCreationDraft.ts`
- Modify: `src/services/marketplace/product-creation/draft-service.ts`
- Modify: `src/app/api/marketplace/product-creation/drafts/route.ts`
- Modify: `src/app/api/marketplace/product-creation/drafts/[id]/route.ts`
- Create: `src/app/api/marketplace/product-creation/drafts/[id]/content-approval/route.ts`
- Test: `tests/product-content-draft-approval.test.ts`

**Interfaces:**
- Draft fields add `siteKey`, `contentApproval: { proposalDigest: string; actorId: string; approvedAt: Date; draftVersion: number; appliedFields: string[]; previousValues: Record<string, unknown> } | null`.
- `getProductCreationDraft(input: { id: string; actorId: string; siteKey: string })` returns only an owned/site-scoped draft.
- `approveProductContent(input: { id: string; actorId: string; siteKey: string; proposalDigest: string; expectedVersion: number; patch: ProductContentApplyPatch }): Promise<{ status: 'approved'; draft: ... } | { status: 'conflict' } | { status: 'not_found' } | { status: 'invalid' }>` performs one conditional update and records previous values.
- New route is `POST /api/marketplace/product-creation/drafts/:id/content-approval`; body requires `proposalDigest`, `expectedVersion`, and a content-only patch.

- [ ] **Step 1: Write failing tests.** Cover owner/site isolation, orphan draft non-mutation, atomic approval record, previous-value capture, stale version 409, digest mismatch rejection, and GET/validate/submit scope.
- [ ] **Step 2: Run `npx vitest run tests/product-content-draft-approval.test.ts` and verify RED.**
- [ ] **Step 3: Implement model/service/routes.** Use `currentSiteKey()`, actor id from `requirePermission`, strict filters, conditional `findOneAndUpdate`/update, and a safe allowlist for patch paths. Preserve legacy drafts as readable only when they have a valid owner/site; do not broaden access to make old records mutable.
- [ ] **Step 4: Run focused tests and `npm test`; verify GREEN.**
- [ ] **Step 5: Commit with `feat: persist product content approvals`.

### Task 5: Reviewable AI panel and three-section product-content UX

**Files:**
- Modify: `src/views/admin/marketplace-product-creation/product-creation-ai-panel.tsx`
- Modify: `src/views/admin/marketplace-product-creation/use-product-creation-ai.ts`
- Modify: `src/views/admin/marketplace-product-creation/index.tsx`
- Create: `src/views/admin/marketplace-product-creation/ProductContentProposalDiff.tsx`
- Test: `tests/product-content-ai-panel.test.ts`

**Interfaces:**
- `ProductContentProposalDiff` renders content-only current/proposed values, source/evidence badges, quality issues, and image-alt references; it exposes `onApplySection(section)` and `onApprove()` callbacks.
- UI sections are `محتوای فروش`, `SEO و تصویر`, and `مشخصات`; each has an independent apply action, with a separate “apply valid suggestions” action.
- Persistent approval calls the new endpoint with `proposalDigest` and `expectedVersion`; no success toast is shown until the server confirms approval.

- [ ] **Step 1: Write failing static/component contract tests.** Assert three sections, diff, quality/needsReview, no operational AI controls, keyboard labels, RTL-safe long text, and approval endpoint wiring.
- [ ] **Step 2: Run the focused test and verify RED.**
- [ ] **Step 3: Implement the diff component and wire it into the page.** Keep the existing page workflow, destination validation, and submit controls. Use a drawer/accordion for long detail, `aria-live` for status, and explicit loading/error states; do not add a modal that blocks the rest of the form.
- [ ] **Step 4: Run focused tests, `npm test`, `npm run lint`, and `npm run check:components`; verify GREEN.**
- [ ] **Step 5: Commit with `feat: add reviewable product content assistant UI`.

### Task 6: Documentation, regression gates, and final review

**Files:**
- Modify: `docs/chatgpt-product-assistant/PRODUCT-CONTENT-RULES.md` if implementation introduces a rule not already documented.
- Modify: `docs/superpowers/specs/2026-11-28-product-content-assistant-design.md` only if an implementation ruling changes a contract.
- Test: existing product-creation and AI regression suites.

- [ ] **Step 1: Run the complete verification sequence:** `npm run lint`, `npm run format:check`, `npm run check:components`, focused product-content tests, `npm test`, and `NODE_OPTIONS=--max-old-space-size=8192 npm run build`.
- [ ] **Step 2: Resolve only failures caused by this feature with a RED→GREEN test; record unrelated pre-existing warnings separately.**
- [ ] **Step 3: Run a final diff review against the design/spec, checking all Review Focus items and confirming no env/credential changes.
- [ ] **Step 4: Commit documentation/verification fixes with `docs: document product content assistant guardrails` if needed.

## Rollout and rollback

- No production mutation, migration, or environment update occurs in this implementation pass.
- Deploy is not implied by this plan; release remains a separate explicit action after build and review evidence.
- Rollback is a code revert; existing drafts remain readable because new fields are optional, and unapproved proposals have no persisted effect.
