import { z } from 'zod';

export const logoSchema = z.object({
  originalId: z.string().trim().min(1),
  mobileId: z.string().trim().min(1),
  thumbId: z.string().trim().min(1),
  groupId: z.string().trim().min(1),
});
