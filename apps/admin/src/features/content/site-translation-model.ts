import type { HomeBlock, PromoContent } from '@sayman/web-shared/lib/shared/types.ts';
import type { CmsMenuItem } from './cms-menu-editor.tsx';

export function translatedMenu(shared: CmsMenuItem[], existing: CmsMenuItem[] = []): CmsMenuItem[] {
  return shared.map((item, index) => {
    const match =
      existing[index]?.href === item.href
        ? existing[index]
        : existing.find((entry) => entry.href === item.href);
    return {
      ...item,
      label: match?.label || item.label,
      ...(item.children && { children: translatedMenu(item.children, match?.children) }),
    };
  });
}

export const blockFields = ['eyebrow', 'title', 'description', 'action'] as const;
export const bannerFields = ['eyebrow', 'title', 'action', 'watermark'] as const;

export function translatedBlocks(
  shared: HomeBlock[] = [],
  existing: HomeBlock[] = [],
): HomeBlock[] {
  return shared.map((block) => {
    const previous = existing.find((entry) => entry.id === block.id && entry.kind === block.kind);
    const result = { ...block };
    for (const field of blockFields)
      if (block[field] !== undefined && previous?.[field]) result[field] = previous[field];
    result.items = block.items?.map((banner, index) => {
      const match =
        previous?.items?.[index]?.href === banner.href
          ? previous.items[index]
          : previous?.items?.find((entry) => entry.href === banner.href);
      const copy: PromoContent = { ...banner };
      for (const field of bannerFields)
        if (banner[field] !== undefined && match?.[field]) copy[field] = match[field];
      return copy;
    });
    if (block.slides?.length) {
      result.slides = block.slides.map((slide, index) => {
        const match = previous?.slides?.[index];
        return {
          ...slide,
          ...(slide.eyebrow !== undefined && match?.eyebrow ? { eyebrow: match.eyebrow } : {}),
          title: match?.title || slide.title,
          ...(slide.description !== undefined && match?.description
            ? { description: match.description }
            : {}),
          ...(slide.action !== undefined && match?.action ? { action: match.action } : {}),
        };
      });
    }
    if (block.badges?.length) {
      result.badges = block.badges.map((badge, index) => {
        const match = previous?.badges?.[index];
        return {
          ...badge,
          title: match?.title || badge.title,
          ...(badge.description !== undefined && match?.description
            ? { description: match.description }
            : {}),
        };
      });
    }
    if (block.faqs?.length) {
      result.faqs = block.faqs.map((faq, index) => {
        const match = previous?.faqs?.[index];
        return {
          ...faq,
          question: match?.question || faq.question,
          answer: match?.answer || faq.answer,
        };
      });
    }
    return result;
  });
}
