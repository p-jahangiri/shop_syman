import type { ReactNode } from 'react';
import type { AnyExtension, Editor } from '@tiptap/core';
import type {
  RichTextColorSwatch,
  RichTextFontOption,
  RichTextFontSize,
  RichTextLineHeight,
  RichTextStickerPack,
} from '@sayman/web-shared/lib/content/rich-text-assets.ts';
import type { RichTextDoc, RichTextNode } from '@sayman/web-shared/lib/content/rich-text-contract.ts';

export type RichTextEditorPreset = 'full' | 'standard' | 'compact';

export interface RichTextGalleryItem {
  url: string;
  label: string;
}

export interface RichTextUploadCapabilities {
  configured: boolean;
  maxBytes: number;
  contentTypes: readonly string[];
}

/**
 * Pluggable media adapter so <RichTextEditor /> stays 100% standalone and reusable
 * across any module (CMS, Blog, Products, Support, or external apps) without
 * hard-coding API routes or media library components.
 */
export interface RichTextMediaAdapter {
  /** Uploads a local File and resolves to its canonical URL/path. */
  uploadImage?: (file: File) => Promise<string>;
  /** Optional capability probe (configured flag, max size, allowed MIME types). */
  getUploadCapabilities?: () => Promise<RichTextUploadCapabilities>;
  /** Maps a persisted image URL into a preview URL for the editor canvas (e.g. adding /api). */
  resolveImageSrc?: (src: string) => string;
  /** Optional custom image URL validator; defaults to isPublicImageUrl. */
  validateImageUrl?: (url: string, allowExternal: boolean) => boolean;
  /** Optional built-in quick gallery images shown in the Image dialog. */
  builtinGallery?: readonly RichTextGalleryItem[];
  /** Optional custom media library picker UI rendered inside the Image dialog. */
  renderLibraryPicker?: (props: {
    selectedUrl: string;
    onSelect: (url: string) => void;
    onClose: () => void;
  }) => ReactNode;
}

export interface RichTextSnippet {
  id: string;
  labelFa: string;
  labelEn: string;
  descriptionFa?: string;
  descriptionEn?: string;
  icon?: string;
  nodes: readonly RichTextNode[];
}

export interface RichTextFeatureFlags {
  fonts?: boolean;
  fontSizes?: boolean;
  lineHeight?: boolean;
  colors?: boolean;
  highlights?: boolean;
  headings?: boolean;
  lists?: boolean;
  taskLists?: boolean;
  alignment?: boolean;
  direction?: boolean;
  links?: boolean;
  images?: boolean;
  externalImages?: boolean;
  emojis?: boolean;
  stickers?: boolean;
  tables?: boolean;
  callouts?: boolean;
  codeBlocks?: boolean;
  slashCommands?: boolean;
  bubbleMenu?: boolean;
  findReplace?: boolean;
  snippets?: boolean;
  preview?: boolean;
  fullscreen?: boolean;
  stats?: boolean;
}

export interface RichTextEditorConfig {
  /** Additional or overridden font options (must match backend allowlist when persisted to CMS). */
  fonts?: readonly RichTextFontOption[];
  /** Custom font sizes list. */
  fontSizes?: readonly RichTextFontSize[];
  /** Custom line heights list. */
  lineHeights?: readonly RichTextLineHeight[];
  /** Custom text color swatches. */
  textColors?: readonly RichTextColorSwatch[];
  /** Custom highlight color swatches. */
  highlightColors?: readonly RichTextColorSwatch[];
  /** Additional custom sticker packs appended to built-in packs. */
  extraStickerPacks?: readonly RichTextStickerPack[];
  /** Additional custom insertable snippets/templates appended to built-in snippets. */
  extraSnippets?: readonly RichTextSnippet[];
  /** Additional custom Tiptap extensions for domain-specific nodes/marks. */
  extraExtensions?: readonly AnyExtension[];
  /** Fine-grained feature enable/disable overrides on top of the selected preset. */
  features?: RichTextFeatureFlags;
  /** Render extra custom controls inside the toolbar. */
  renderExtraToolbar?: (editor: Editor) => ReactNode;
  /** Optional character limit shown in footer counter. */
  maxCharacters?: number;
}

export interface RichTextEditorProps {
  value: RichTextDoc;
  onChange: (next: RichTextDoc) => void;
  locale?: 'fa' | 'en';
  placeholder?: string;
  disabled?: boolean;
  preset?: RichTextEditorPreset;
  minHeight?: number;
  maxHeight?: number;
  onUploadBusy?: (busy: boolean) => void;
  /** Optional pluggable media adapter for local upload, library picker, and preview URL mapping. */
  mediaAdapter?: RichTextMediaAdapter;
  config?: RichTextEditorConfig;
  ariaLabel?: string;
}

export const PRESET_FEATURES: Record<RichTextEditorPreset, Required<RichTextFeatureFlags>> = {
  full: {
    fonts: true,
    fontSizes: true,
    lineHeight: true,
    colors: true,
    highlights: true,
    headings: true,
    lists: true,
    taskLists: true,
    alignment: true,
    direction: true,
    links: true,
    images: true,
    externalImages: true,
    emojis: true,
    stickers: true,
    tables: true,
    callouts: true,
    codeBlocks: true,
    slashCommands: true,
    bubbleMenu: true,
    findReplace: true,
    snippets: true,
    preview: true,
    fullscreen: true,
    stats: true,
  },
  standard: {
    fonts: true,
    fontSizes: true,
    lineHeight: true,
    colors: true,
    highlights: true,
    headings: true,
    lists: true,
    taskLists: true,
    alignment: true,
    direction: true,
    links: true,
    images: true,
    externalImages: true,
    emojis: true,
    stickers: true,
    tables: true,
    callouts: true,
    codeBlocks: false,
    slashCommands: true,
    bubbleMenu: true,
    findReplace: true,
    snippets: true,
    preview: true,
    fullscreen: true,
    stats: true,
  },
  compact: {
    fonts: true,
    fontSizes: true,
    lineHeight: false,
    colors: true,
    highlights: false,
    headings: true,
    lists: true,
    taskLists: false,
    alignment: true,
    direction: true,
    links: true,
    images: true,
    externalImages: true,
    emojis: true,
    stickers: true,
    tables: false,
    callouts: false,
    codeBlocks: false,
    slashCommands: true,
    bubbleMenu: true,
    findReplace: false,
    snippets: false,
    preview: false,
    fullscreen: true,
    stats: true,
  },
};

export function resolveEditorFeatures(
  preset: RichTextEditorPreset,
  overrides?: RichTextFeatureFlags,
): Required<RichTextFeatureFlags> {
  return { ...PRESET_FEATURES[preset], ...overrides };
}
