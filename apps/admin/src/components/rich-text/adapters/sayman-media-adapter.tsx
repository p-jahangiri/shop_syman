import { isPublicImageUrl } from '@sayman/web-shared/lib/media/public-image-url.ts';
import { api, ApiError } from '../../../api/api';
import {
  readImageCapabilities,
  readUploadedImage,
} from '../../../api/contracts/media/media-contract';
import { cmsImagePreview } from '../../../features/content/cms-image-model';
import { ImageLibrary } from '../../../features/media/image-library';
import type { RichTextGalleryItem, RichTextMediaAdapter } from '../rich-text-types';

const SAYMAN_BUILTIN_GALLERY: readonly RichTextGalleryItem[] = [
  { url: '/products/phone-titanium.svg', label: 'گوشی تیتانیوم' },
  { url: '/products/phone-silver.svg', label: 'گوشی نقره‌ای' },
  { url: '/products/phone-green.svg', label: 'گوشی سبز' },
  { url: '/products/laptop.svg', label: 'لپ‌تاپ روشن' },
  { url: '/products/laptop-dark.svg', label: 'لپ‌تاپ تیره' },
  { url: '/products/headphones.svg', label: 'هدفون بی‌سیم' },
  { url: '/products/console.svg', label: 'کنسول بازی' },
  { url: '/products/powerbank.svg', label: 'پاوربانک' },
];

/**
 * Sayman-specific media adapter connecting the standalone <RichTextEditor />
 * to /admin/media/images, /admin/media/capabilities, ImageLibrary, and /api preview proxy.
 */
export const saymanMediaAdapter: RichTextMediaAdapter = {
  async getUploadCapabilities() {
    const raw = await api<unknown>('/admin/media/capabilities');
    const caps = readImageCapabilities(raw);
    return {
      configured: caps.configured,
      maxBytes: caps.maxBytes,
      contentTypes: caps.contentTypes,
    };
  },

  async uploadImage(file: File) {
    const form = new FormData();
    form.set('file', file);
    const raw = await api<unknown>('/admin/media/images', {
      method: 'POST',
      body: form,
    });
    try {
      return readUploadedImage(raw).url;
    } catch {
      throw new ApiError(503, 'invalid_media_response', 'پاسخ ذخیرهٔ تصویر معتبر نیست.');
    }
  },

  resolveImageSrc: cmsImagePreview,

  validateImageUrl(url: string, allowExternal: boolean) {
    if (!isPublicImageUrl(url)) return false;
    return allowExternal || !url.startsWith('https://');
  },

  builtinGallery: SAYMAN_BUILTIN_GALLERY,

  renderLibraryPicker({ selectedUrl, onSelect, onClose }) {
    return (
      <ImageLibrary
        id="rt-sayman-image-library"
        value={selectedUrl ? [selectedUrl] : []}
        max={1}
        onClose={onClose}
        onSelect={(item) => {
          onSelect(item.url);
          return true;
        }}
      />
    );
  },
};
