# Admin form system

Priority admin forms use `src/components/admin/form-system.tsx` for consistent sections, error summaries, submit actions, confirmation dialogs, drawers and unsaved-change protection.

Existing React Hook Form and Zod schemas remain the source of truth. The primitives only present state: `AdminSubmitButton` disables duplicate submissions, `AdminFormErrorSummary` announces errors, and `useAdminUnsavedChangesGuard` protects dirty forms with `beforeunload`. Dialogs use labelled title/description IDs and MUI focus management. API payloads, permissions and business rules stay in the existing controllers.
