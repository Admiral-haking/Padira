export type BaseImage = {
  file: File;
  url: string;
};

export type EditedItem = {
  id: string;
  url: string;
  file: File;
  checked: boolean;
  promptId?: string;
  promptName?: string;
  promptText?: string;
};

export type PromptOption = {
  id: string;
  name: string;
  prompt: string;
  createdAt?: string;
  updatedAt?: string;
};

export function sanitizeFileNameSegment(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 40);
}

export function buildGeneratedFileName(source: File, promptName?: string): string {
  const baseName = source.name.replace(/\.[^/.]+$/, '');
  const baseSegment = sanitizeFileNameSegment(baseName) || 'image';
  const promptSegment = promptName ? sanitizeFileNameSegment(promptName) : '';
  const parts = ['edited'];
  if (promptSegment) parts.push(promptSegment);
  parts.push(baseSegment);
  return `${parts.join('_')}.png`;
}
