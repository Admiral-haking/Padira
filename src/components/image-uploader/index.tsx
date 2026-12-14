'use client';
import { useImageUploaderController } from './index.image-uploader-controller';
import { renderImageUploader } from './index.image-uploader-view';
import type { ReactNode } from 'react';
import type { MediaScope } from '@/types';
import type { MediaUploadResult } from '@/media/client/uploadMedia';

export type PreviewMap = Map<string, string>;

export type BaseImageUploaderProps = {
  label?: ReactNode;
  helperText?: ReactNode;
  errorText?: ReactNode;
  scope?: MediaScope;
  maxFiles?: number;
  disabled?: boolean;
  accept?: string;
  onUploaded?: (media: MediaUploadResult) => void;
};

export type SingleImageUploaderProps = BaseImageUploaderProps & {
  multiple?: false;
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
};

export type MultipleImageUploaderProps = BaseImageUploaderProps & {
  multiple: true;
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[]) => void;
};

export type ImageUploaderProps = SingleImageUploaderProps | MultipleImageUploaderProps;

export function ImageUploader(props: ImageUploaderProps) {
  const model = useImageUploaderController(props);
  return renderImageUploader(model);
}
