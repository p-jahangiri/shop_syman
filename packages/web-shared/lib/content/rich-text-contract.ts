import { z } from '../config/schema-runtime.ts';
import { isPublicImageUrl } from '../media/public-image-url.ts';
import {
  ALLOWED_BUILTIN_STICKER_IDS,
  ALLOWED_RICH_TEXT_FONTS,
  ALLOWED_RICH_TEXT_FONT_SIZES,
  ALLOWED_RICH_TEXT_LINE_HEIGHTS,
  isValidRichImageWidth,
  RICH_TEXT_CALLOUT_TONES,
} from './rich-text-assets.ts';

const MAX_RICH_DEPTH = 12;
const MAX_RICH_NODES = 1500;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function isSafeRichTextString(value: string): boolean {
  return (
    // eslint-disable-next-line no-control-regex -- Reject forbidden control/bidi characters at the trust boundary.
    !/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(value) &&
    Array.from(value).every(
      (c) => c.length !== 1 || c.charCodeAt(0) < 0xd800 || c.charCodeAt(0) > 0xdfff,
    )
  );
}

const safeText = (max: number) =>
  z.string().max(max).refine(isSafeRichTextString, 'Invalid text content');

export function isSafeRichTextHref(value: string): boolean {
  if (!value || value.length > 1500) return false;
  // eslint-disable-next-line no-control-regex -- Reject whitespace/control chars in URLs.
  if (/[\s\\\x00-\x1f\x7f-\x9f]/u.test(value)) return false;
  if (value.startsWith('/')) {
    return !value.startsWith('//') && !value.includes('%00');
  }
  if (value.startsWith('#')) {
    return value.length <= 120 && /^#[a-zA-Z0-9_-]+$/.test(value);
  }
  if (value.startsWith('mailto:')) {
    return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }
  if (value.startsWith('tel:')) {
    return /^tel:[+0-9()-]{4,24}$/.test(value);
  }
  if (!value.startsWith('https://')) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && !!parsed.hostname && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export const richTextMarkSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('bold') }),
  z.strictObject({ type: z.literal('italic') }),
  z.strictObject({ type: z.literal('underline') }),
  z.strictObject({ type: z.literal('strike') }),
  z.strictObject({ type: z.literal('code') }),
  z.strictObject({ type: z.literal('subscript') }),
  z.strictObject({ type: z.literal('superscript') }),
  z.strictObject({
    type: z.literal('textStyle'),
    attrs: z
      .strictObject({
        fontFamily: z
          .string()
          .refine((v) => ALLOWED_RICH_TEXT_FONTS.has(v), 'Unsupported font family')
          .nullable()
          .optional(),
        fontSize: z
          .string()
          .refine((v) => ALLOWED_RICH_TEXT_FONT_SIZES.has(v), 'Unsupported font size')
          .nullable()
          .optional(),
        color: z.string().regex(HEX_COLOR, 'Invalid hex color').nullable().optional(),
      })
      .optional(),
  }),
  z.strictObject({
    type: z.literal('highlight'),
    attrs: z
      .strictObject({
        color: z.string().regex(HEX_COLOR, 'Invalid highlight color').nullable().optional(),
      })
      .optional(),
  }),
  z.strictObject({
    type: z.literal('link'),
    attrs: z.strictObject({
      href: z.string().max(1500).refine(isSafeRichTextHref, 'Unsafe link URL'),
      target: z.enum(['_blank', '_self']).nullable().optional(),
      rel: z.string().max(80).refine(isSafeRichTextString).nullable().optional(),
    }),
  }),
]);

export type RichTextMark = z.infer<typeof richTextMarkSchema>;

const textAlignSchema = z.enum(['left', 'center', 'right', 'justify']).nullable().optional();
const textDirSchema = z.enum(['rtl', 'ltr', 'auto']).nullable().optional();
const lineHeightSchema = z
  .string()
  .refine((v) => ALLOWED_RICH_TEXT_LINE_HEIGHTS.has(v), 'Unsupported line height')
  .nullable()
  .optional();

const stickerAttrsSchema = z
  .strictObject({
    stickerId: z
      .string()
      .refine((v) => ALLOWED_BUILTIN_STICKER_IDS.has(v), 'Unknown built-in sticker')
      .nullable()
      .optional(),
    src: z
      .string()
      .max(1500)
      .refine(isPublicImageUrl, 'Invalid sticker image URL')
      .nullable()
      .optional(),
    label: safeText(120).nullable().optional(),
    size: z.enum(['sm', 'md', 'lg']).nullable().optional(),
    widthPx: z.number().int().min(24).max(480).nullable().optional(),
    align: z.enum(['start', 'center', 'end']).nullable().optional(),
  })
  .refine((v) => Boolean(v.stickerId) !== Boolean(v.src), {
    message: 'Sticker must specify either stickerId or src',
  });

const imageAttrsSchema = z.strictObject({
  src: z.string().max(1500).refine(isPublicImageUrl, 'Invalid image URL'),
  alt: safeText(240).nullable().optional(),
  caption: safeText(300).nullable().optional(),
  width: z.string().max(12).refine(isValidRichImageWidth, 'Invalid image width').nullable().optional(),
  align: z.enum(['start', 'center', 'end']).nullable().optional(),
  rounded: z.boolean().nullable().optional(),
});

const emojiAttrsSchema = z.strictObject({
  native: safeText(32).refine((v) => v.trim().length > 0, 'Emoji cannot be empty'),
  sizePx: z.number().int().min(16).max(160).nullable().optional(),
  label: safeText(120).nullable().optional(),
});

export interface RichTextNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: RichTextMark[];
  content?: RichTextNode[];
}

export interface RichTextDoc {
  type: 'doc';
  content: RichTextNode[];
}

const inlineNodeSchema: z.ZodType<RichTextNode> = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('text'),
    text: safeText(16000),
    marks: z.array(richTextMarkSchema).max(12).optional(),
  }),
  z.strictObject({
    type: z.literal('hardBreak'),
  }),
  z.strictObject({
    type: z.literal('inlineSticker'),
    attrs: stickerAttrsSchema,
  }),
  z.strictObject({
    type: z.literal('emoji'),
    attrs: emojiAttrsSchema,
  }),
]);

const paragraphNodeSchema = z.strictObject({
  type: z.literal('paragraph'),
  attrs: z
    .strictObject({
      textAlign: textAlignSchema,
      dir: textDirSchema,
      lineHeight: lineHeightSchema,
    })
    .optional(),
  content: z.array(inlineNodeSchema).max(400).optional(),
});

const headingNodeSchema = z.strictObject({
  type: z.literal('heading'),
  attrs: z.strictObject({
    level: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    textAlign: textAlignSchema,
    dir: textDirSchema,
    lineHeight: lineHeightSchema,
  }),
  content: z.array(inlineNodeSchema).max(200).optional(),
});

const codeBlockNodeSchema = z.strictObject({
  type: z.literal('codeBlock'),
  attrs: z
    .strictObject({
      language: z
        .string()
        .max(32)
        .regex(/^[a-zA-Z0-9_-]*$/)
        .nullable()
        .optional(),
    })
    .optional(),
  content: z
    .array(
      z.strictObject({
        type: z.literal('text'),
        text: safeText(16000),
      }),
    )
    .max(50)
    .optional(),
});

const horizontalRuleNodeSchema = z.strictObject({
  type: z.literal('horizontalRule'),
});

const imageNodeSchema = z.strictObject({
  type: z.literal('image'),
  attrs: imageAttrsSchema,
});

const stickerBlockNodeSchema = z.strictObject({
  type: z.literal('sticker'),
  attrs: stickerAttrsSchema,
});

const blockNodeSchema: z.ZodType<RichTextNode> = z.lazy(() =>
  z.discriminatedUnion('type', [
    paragraphNodeSchema,
    headingNodeSchema,
    codeBlockNodeSchema,
    horizontalRuleNodeSchema,
    imageNodeSchema,
    stickerBlockNodeSchema,
    z.strictObject({
      type: z.literal('blockquote'),
      attrs: z.strictObject({ dir: textDirSchema }).optional(),
      content: z.array(blockNodeSchema).min(1).max(60),
    }),
    z.strictObject({
      type: z.literal('callout'),
      attrs: z.strictObject({
        tone: z.enum(RICH_TEXT_CALLOUT_TONES),
        title: safeText(160).nullable().optional(),
        dir: textDirSchema,
      }),
      content: z.array(blockNodeSchema).min(1).max(40),
    }),
    z.strictObject({
      type: z.literal('bulletList'),
      attrs: z.strictObject({ dir: textDirSchema }).optional(),
      content: z
        .array(
          z.strictObject({
            type: z.literal('listItem'),
            content: z.array(blockNodeSchema).min(1).max(40),
          }),
        )
        .min(1)
        .max(100),
    }),
    z.strictObject({
      type: z.literal('orderedList'),
      attrs: z
        .strictObject({
          start: z.number().int().min(1).max(9999).nullable().optional(),
          dir: textDirSchema,
        })
        .optional(),
      content: z
        .array(
          z.strictObject({
            type: z.literal('listItem'),
            content: z.array(blockNodeSchema).min(1).max(40),
          }),
        )
        .min(1)
        .max(100),
    }),
    z.strictObject({
      type: z.literal('taskList'),
      attrs: z.strictObject({ dir: textDirSchema }).optional(),
      content: z
        .array(
          z.strictObject({
            type: z.literal('taskItem'),
            attrs: z.strictObject({ checked: z.boolean() }),
            content: z.array(blockNodeSchema).min(1).max(30),
          }),
        )
        .min(1)
        .max(100),
    }),
    z.strictObject({
      type: z.literal('table'),
      content: z
        .array(
          z.strictObject({
            type: z.literal('tableRow'),
            content: z
              .array(
                z.discriminatedUnion('type', [
                  z.strictObject({
                    type: z.literal('tableHeader'),
                    attrs: z
                      .strictObject({
                        colspan: z.number().int().min(1).max(12).nullable().optional(),
                        rowspan: z.number().int().min(1).max(40).nullable().optional(),
                        colwidth: z.array(z.number().int().min(16).max(2000)).max(12).nullable().optional(),
                      })
                      .optional(),
                    content: z.array(blockNodeSchema).min(1).max(20),
                  }),
                  z.strictObject({
                    type: z.literal('tableCell'),
                    attrs: z
                      .strictObject({
                        colspan: z.number().int().min(1).max(12).nullable().optional(),
                        rowspan: z.number().int().min(1).max(40).nullable().optional(),
                        colwidth: z.array(z.number().int().min(16).max(2000)).max(12).nullable().optional(),
                      })
                      .optional(),
                    content: z.array(blockNodeSchema).min(1).max(20),
                  }),
                ]),
              )
              .min(1)
              .max(12),
          }),
        )
        .min(1)
        .max(40),
    }),
  ]),
);

function inspectTreeBounds(node: RichTextNode, depth: number, counter: { count: number }): boolean {
  if (depth > MAX_RICH_DEPTH) return false;
  counter.count += 1;
  if (counter.count > MAX_RICH_NODES) return false;
  if (node.content) {
    for (const child of node.content) {
      if (!inspectTreeBounds(child, depth + 1, counter)) return false;
    }
  }
  return true;
}

export const richTextDocSchema: z.ZodType<RichTextDoc> = z
  .strictObject({
    type: z.literal('doc'),
    content: z.array(blockNodeSchema).min(1).max(200),
  })
  .refine((doc) => inspectTreeBounds(doc, 0, { count: 0 }), {
    message: 'Rich text document exceeds maximum structure depth or node count',
  });

export function emptyRichTextDoc(): RichTextDoc {
  return { type: 'doc', content: [{ type: 'paragraph' }] };
}

export function plainTextToRichTextDoc(raw: string): RichTextDoc {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const paragraphs: RichTextNode[] = [];
  for (const line of lines) {
    paragraphs.push(
      line.length > 0
        ? { type: 'paragraph', content: [{ type: 'text', text: line }] }
        : { type: 'paragraph' },
    );
  }
  return {
    type: 'doc',
    content: paragraphs.length > 0 ? paragraphs : [{ type: 'paragraph' }],
  };
}

export function richTextHasContent(doc: RichTextDoc | null | undefined): boolean {
  if (!doc || !Array.isArray(doc.content)) return false;
  const walk = (node: RichTextNode): boolean => {
    if (node.type === 'text' && typeof node.text === 'string' && node.text.trim().length > 0) {
      return true;
    }
    if (
      node.type === 'image' ||
      node.type === 'sticker' ||
      node.type === 'inlineSticker' ||
      node.type === 'emoji' ||
      node.type === 'horizontalRule'
    ) {
      return true;
    }
    return Array.isArray(node.content) && node.content.some(walk);
  };
  return doc.content.some(walk);
}

export function richTextPlainText(doc: RichTextDoc | null | undefined): string {
  if (!doc || !Array.isArray(doc.content)) return '';
  const parts: string[] = [];
  const walk = (node: RichTextNode) => {
    if (node.type === 'text' && typeof node.text === 'string') {
      parts.push(node.text);
      return;
    }
    if (node.type === 'hardBreak') {
      parts.push('\n');
      return;
    }
    if (node.type === 'emoji') {
      const native = typeof node.attrs?.native === 'string' ? node.attrs.native : '';
      if (native) parts.push(native);
      return;
    }
    if (node.type === 'sticker' || node.type === 'inlineSticker') {
      const label = typeof node.attrs?.label === 'string' ? node.attrs.label : '';
      if (label) parts.push(label);
      return;
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) walk(child);
      if (
        node.type === 'paragraph' ||
        node.type === 'heading' ||
        node.type === 'listItem' ||
        node.type === 'taskItem' ||
        node.type === 'codeBlock' ||
        node.type === 'tableRow'
      ) {
        parts.push('\n');
      }
    }
  };
  for (const child of doc.content) walk(child);
  return parts.join('').replace(/\n{3,}/g, '\n\n').trim();
}

export function extractRichTextImageUrls(doc: RichTextDoc | null | undefined): string[] {
  if (!doc || !Array.isArray(doc.content)) return [];
  const urls = new Set<string>();
  const walk = (node: RichTextNode) => {
    if (
      (node.type === 'image' || node.type === 'sticker' || node.type === 'inlineSticker') &&
      typeof node.attrs?.src === 'string' &&
      node.attrs.src.length > 0
    ) {
      urls.add(node.attrs.src);
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) walk(child);
    }
  };
  for (const child of doc.content) walk(child);
  return Array.from(urls);
}

export function mapRichTextImageUrls(
  doc: RichTextDoc,
  mapper: (url: string) => string,
): RichTextDoc {
  const walk = (node: RichTextNode): RichTextNode => {
    let next = node;
    if (
      (node.type === 'image' || node.type === 'sticker' || node.type === 'inlineSticker') &&
      typeof node.attrs?.src === 'string'
    ) {
      const mapped = mapper(node.attrs.src);
      if (mapped !== node.attrs.src) {
        next = { ...next, attrs: { ...next.attrs, src: mapped } };
      }
    }
    if (Array.isArray(next.content)) {
      next = { ...next, content: next.content.map(walk) };
    }
    return next;
  };
  return {
    type: 'doc',
    content: doc.content.map(walk),
  };
}

function cleanColorHex(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (HEX_COLOR.test(trimmed)) return trimmed.toLowerCase();
  const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(trimmed);
  if (rgb) {
    const nums = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    if (nums.every((n) => n >= 0 && n <= 255)) {
      return '#' + nums.map((n) => n.toString(16).padStart(2, '0')).join('');
    }
  }
  return undefined;
}

function cleanFontFamily(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().replace(/^['"]+|['"]+$/g, '');
  if (ALLOWED_RICH_TEXT_FONTS.has(normalized)) return normalized;
  const first = normalized.split(',')[0]?.trim().replace(/^['"]+|['"]+$/g, '');
  return first && ALLOWED_RICH_TEXT_FONTS.has(first) ? first : undefined;
}

/**
 * Normalizes raw Tiptap JSON into a clean, canonical RichTextDoc that matches
 * both Zod and backend C# strict contracts (stripping null/default/unmapped attrs).
 */
export function normalizeRichTextDoc(raw: unknown): RichTextDoc {
  if (!raw || typeof raw !== 'object' || (raw as { type?: unknown }).type !== 'doc') {
    return emptyRichTextDoc();
  }
  const sourceContent = Array.isArray((raw as { content?: unknown }).content)
    ? ((raw as { content: unknown[] }).content as RichTextNode[])
    : [];

  const cleanMarks = (marks?: unknown[]): RichTextMark[] | undefined => {
    if (!Array.isArray(marks) || marks.length === 0) return undefined;
    const result: RichTextMark[] = [];
    for (const entry of marks) {
      if (!entry || typeof entry !== 'object') continue;
      const m = entry as { type?: unknown; attrs?: Record<string, unknown> };
      switch (m.type) {
        case 'bold':
        case 'italic':
        case 'underline':
        case 'strike':
        case 'code':
        case 'subscript':
        case 'superscript':
          result.push({ type: m.type });
          break;
        case 'textStyle': {
          const attrs: { fontFamily?: string; fontSize?: string; color?: string } = {};
          const fontFamily = cleanFontFamily(m.attrs?.fontFamily);
          if (fontFamily) attrs.fontFamily = fontFamily;
          if (
            typeof m.attrs?.fontSize === 'string' &&
            ALLOWED_RICH_TEXT_FONT_SIZES.has(m.attrs.fontSize.trim())
          ) {
            attrs.fontSize = m.attrs.fontSize.trim();
          }
          const color = cleanColorHex(m.attrs?.color);
          if (color) attrs.color = color;
          if (Object.keys(attrs).length > 0) result.push({ type: 'textStyle', attrs });
          break;
        }
        case 'highlight': {
          const color = cleanColorHex(m.attrs?.color);
          result.push(color ? { type: 'highlight', attrs: { color } } : { type: 'highlight' });
          break;
        }
        case 'link': {
          const href = typeof m.attrs?.href === 'string' ? m.attrs.href.trim() : '';
          if (!isSafeRichTextHref(href)) break;
          const target = m.attrs?.target === '_blank' ? '_blank' : undefined;
          const rel =
            target === '_blank'
              ? 'noopener noreferrer'
              : typeof m.attrs?.rel === 'string' && m.attrs.rel.trim()
                ? m.attrs.rel.trim().slice(0, 80)
                : undefined;
          result.push({
            type: 'link',
            attrs: { href, ...(target ? { target } : {}), ...(rel ? { rel } : {}) },
          });
          break;
        }
        default:
          break;
      }
    }
    return result.length > 0 ? result : undefined;
  };

  const cleanStickerAttrs = (attrs?: Record<string, unknown>) => {
    const stickerId =
      typeof attrs?.stickerId === 'string' && ALLOWED_BUILTIN_STICKER_IDS.has(attrs.stickerId)
        ? attrs.stickerId
        : undefined;
    const src =
      !stickerId && typeof attrs?.src === 'string' && isPublicImageUrl(attrs.src.trim())
        ? attrs.src.trim()
        : undefined;
    if (!stickerId && !src) return null;
    const size =
      attrs?.size === 'sm' || attrs?.size === 'md' || attrs?.size === 'lg' ? attrs.size : 'md';
    const rawWidthPx =
      typeof attrs?.widthPx === 'number' && Number.isFinite(attrs.widthPx)
        ? Math.round(attrs.widthPx)
        : undefined;
    const widthPx =
      rawWidthPx !== undefined && rawWidthPx >= 24 && rawWidthPx <= 480 ? rawWidthPx : undefined;
    const align =
      attrs?.align === 'start' || attrs?.align === 'center' || attrs?.align === 'end'
        ? attrs.align
        : undefined;
    const label =
      typeof attrs?.label === 'string' && attrs.label.trim()
        ? attrs.label.trim().slice(0, 120)
        : undefined;
    return {
      ...(stickerId ? { stickerId } : {}),
      ...(src ? { src } : {}),
      ...(label ? { label } : {}),
      size,
      ...(widthPx !== undefined ? { widthPx } : {}),
      ...(align ? { align } : {}),
    };
  };

  const cleanAlign = (v: unknown) =>
    v === 'left' || v === 'center' || v === 'right' || v === 'justify' ? v : undefined;
  const cleanDir = (v: unknown) => (v === 'rtl' || v === 'ltr' || v === 'auto' ? v : undefined);
  const cleanLineHeight = (v: unknown) =>
    typeof v === 'string' && ALLOWED_RICH_TEXT_LINE_HEIGHTS.has(v.trim()) ? v.trim() : undefined;

  const cleanNode = (node: RichTextNode): RichTextNode | null => {
    if (!node || typeof node !== 'object' || typeof node.type !== 'string') return null;
    const attrs = node.attrs ?? {};
    const children = Array.isArray(node.content)
      ? (node.content.map(cleanNode).filter(Boolean) as RichTextNode[])
      : undefined;

    switch (node.type) {
      case 'text': {
        if (typeof node.text !== 'string' || node.text.length === 0) return null;
        const marks = cleanMarks(node.marks);
        return marks ? { type: 'text', text: node.text, marks } : { type: 'text', text: node.text };
      }
      case 'hardBreak':
        return { type: 'hardBreak' };
      case 'horizontalRule':
        return { type: 'horizontalRule' };
      case 'emoji': {
        const native = typeof attrs.native === 'string' ? attrs.native.trim().slice(0, 32) : '';
        if (!native) return null;
        const rawSize =
          typeof attrs.sizePx === 'number' && Number.isFinite(attrs.sizePx)
            ? Math.round(attrs.sizePx)
            : undefined;
        const sizePx =
          rawSize !== undefined ? Math.max(16, Math.min(160, rawSize)) : undefined;
        const label =
          typeof attrs.label === 'string' && attrs.label.trim()
            ? attrs.label.trim().slice(0, 120)
            : undefined;
        return {
          type: 'emoji',
          attrs: {
            native,
            ...(sizePx !== undefined ? { sizePx } : {}),
            ...(label ? { label } : {}),
          },
        };
      }
      case 'inlineSticker': {
        const s = cleanStickerAttrs(attrs);
        return s ? { type: 'inlineSticker', attrs: s } : null;
      }
      case 'sticker': {
        const s = cleanStickerAttrs(attrs);
        return s ? { type: 'sticker', attrs: s } : null;
      }
      case 'image': {
        const src = typeof attrs.src === 'string' ? attrs.src.trim() : '';
        if (!isPublicImageUrl(src)) return null;
        const alt = typeof attrs.alt === 'string' ? attrs.alt.slice(0, 240) : '';
        const caption =
          typeof attrs.caption === 'string' && attrs.caption.trim()
            ? attrs.caption.trim().slice(0, 300)
            : undefined;
        const width =
          typeof attrs.width === 'string' && isValidRichImageWidth(attrs.width.trim())
            ? attrs.width.trim()
            : '100%';
        const align =
          attrs.align === 'start' || attrs.align === 'center' || attrs.align === 'end'
            ? attrs.align
            : 'center';
        const rounded = typeof attrs.rounded === 'boolean' ? attrs.rounded : true;
        return {
          type: 'image',
          attrs: {
            src,
            alt,
            ...(caption ? { caption } : {}),
            width,
            align,
            rounded,
          },
        };
      }
      case 'paragraph': {
        const textAlign = cleanAlign(attrs.textAlign);
        const dir = cleanDir(attrs.dir);
        const lineHeight = cleanLineHeight(attrs.lineHeight);
        const nextAttrs = {
          ...(textAlign ? { textAlign } : {}),
          ...(dir ? { dir } : {}),
          ...(lineHeight ? { lineHeight } : {}),
        };
        return {
          type: 'paragraph',
          ...(Object.keys(nextAttrs).length > 0 ? { attrs: nextAttrs } : {}),
          ...(children && children.length > 0 ? { content: children } : {}),
        };
      }
      case 'heading': {
        const rawLevel = Number(attrs.level);
        const level = rawLevel >= 1 && rawLevel <= 4 ? (rawLevel as 1 | 2 | 3 | 4) : 2;
        const textAlign = cleanAlign(attrs.textAlign);
        const dir = cleanDir(attrs.dir);
        const lineHeight = cleanLineHeight(attrs.lineHeight);
        return {
          type: 'heading',
          attrs: {
            level,
            ...(textAlign ? { textAlign } : {}),
            ...(dir ? { dir } : {}),
            ...(lineHeight ? { lineHeight } : {}),
          },
          ...(children && children.length > 0 ? { content: children } : {}),
        };
      }
      case 'codeBlock': {
        const lang =
          typeof attrs.language === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(attrs.language)
            ? attrs.language
            : undefined;
        const textChildren = children
          ?.filter((c) => c.type === 'text' && typeof c.text === 'string')
          .map((c) => ({ type: 'text', text: c.text! }));
        return {
          type: 'codeBlock',
          ...(lang ? { attrs: { language: lang } } : {}),
          ...(textChildren && textChildren.length > 0 ? { content: textChildren } : {}),
        };
      }
      case 'blockquote': {
        if (!children || children.length === 0) return null;
        const dir = cleanDir(attrs.dir);
        return {
          type: 'blockquote',
          ...(dir ? { attrs: { dir } } : {}),
          content: children,
        };
      }
      case 'callout': {
        if (!children || children.length === 0) return null;
        const tone = RICH_TEXT_CALLOUT_TONES.includes(
          attrs.tone as (typeof RICH_TEXT_CALLOUT_TONES)[number],
        )
          ? (attrs.tone as (typeof RICH_TEXT_CALLOUT_TONES)[number])
          : 'info';
        const title =
          typeof attrs.title === 'string' && attrs.title.trim()
            ? attrs.title.trim().slice(0, 160)
            : undefined;
        const dir = cleanDir(attrs.dir);
        return {
          type: 'callout',
          attrs: {
            tone,
            ...(title ? { title } : {}),
            ...(dir ? { dir } : {}),
          },
          content: children,
        };
      }
      case 'bulletList': {
        if (!children || children.length === 0) return null;
        const dir = cleanDir(attrs.dir);
        return {
          type: 'bulletList',
          ...(dir ? { attrs: { dir } } : {}),
          content: children,
        };
      }
      case 'orderedList': {
        if (!children || children.length === 0) return null;
        const start =
          typeof attrs.start === 'number' && Number.isInteger(attrs.start) && attrs.start > 1
            ? Math.min(attrs.start, 9999)
            : undefined;
        const dir = cleanDir(attrs.dir);
        const nextAttrs = {
          ...(start ? { start } : {}),
          ...(dir ? { dir } : {}),
        };
        return {
          type: 'orderedList',
          ...(Object.keys(nextAttrs).length > 0 ? { attrs: nextAttrs } : {}),
          content: children,
        };
      }
      case 'listItem': {
        if (!children || children.length === 0) return null;
        return { type: 'listItem', content: children };
      }
      case 'taskList': {
        if (!children || children.length === 0) return null;
        const dir = cleanDir(attrs.dir);
        return {
          type: 'taskList',
          ...(dir ? { attrs: { dir } } : {}),
          content: children,
        };
      }
      case 'taskItem': {
        if (!children || children.length === 0) return null;
        return {
          type: 'taskItem',
          attrs: { checked: Boolean(attrs.checked) },
          content: children,
        };
      }
      case 'table': {
        if (!children || children.length === 0) return null;
        return { type: 'table', content: children };
      }
      case 'tableRow': {
        if (!children || children.length === 0) return null;
        return { type: 'tableRow', content: children };
      }
      case 'tableHeader':
      case 'tableCell': {
        if (!children || children.length === 0) return null;
        const colspan =
          typeof attrs.colspan === 'number' && Number.isInteger(attrs.colspan) && attrs.colspan > 1
            ? Math.min(attrs.colspan, 12)
            : undefined;
        const rowspan =
          typeof attrs.rowspan === 'number' && Number.isInteger(attrs.rowspan) && attrs.rowspan > 1
            ? Math.min(attrs.rowspan, 40)
            : undefined;
        const colwidth = Array.isArray(attrs.colwidth)
          ? attrs.colwidth
              .map((w) => (typeof w === 'number' && Number.isFinite(w) ? Math.round(w) : null))
              .filter((w): w is number => w !== null && w >= 16 && w <= 2000)
              .slice(0, 12)
          : undefined;
        const nextAttrs = {
          ...(colspan ? { colspan } : {}),
          ...(rowspan ? { rowspan } : {}),
          ...(colwidth && colwidth.length > 0 ? { colwidth } : {}),
        };
        return {
          type: node.type,
          ...(Object.keys(nextAttrs).length > 0 ? { attrs: nextAttrs } : {}),
          content: children,
        };
      }
      default:
        return null;
    }
  };

  const cleaned = sourceContent.map(cleanNode).filter(Boolean) as RichTextNode[];
  return {
    type: 'doc',
    content: cleaned.length > 0 ? cleaned : [{ type: 'paragraph' }],
  };
}
