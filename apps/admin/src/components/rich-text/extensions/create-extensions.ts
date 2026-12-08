import type { AnyExtension } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { CharacterCount, Placeholder } from '@tiptap/extensions';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { TableKit } from '@tiptap/extension-table';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TextDirection } from './text-direction';
import { BlockLineHeight } from './line-height';
import { RichImage } from './rich-image';
import { RichInlineSticker, RichSticker } from './rich-sticker';
import { RichEmoji } from './rich-emoji';
import { RichCallout } from './rich-callout';
import type {
  RichTextEditorConfig,
  RichTextFeatureFlags,
  RichTextMediaAdapter,
} from '../rich-text-types';

const identityResolve = (src: string) => src;

export function createRichTextExtensions({
  features,
  placeholder,
  locale = 'fa',
  mediaAdapter,
  config,
}: {
  features: Required<RichTextFeatureFlags>;
  placeholder: string;
  locale?: 'fa' | 'en';
  mediaAdapter?: RichTextMediaAdapter;
  config?: RichTextEditorConfig;
}): AnyExtension[] {
  const resolveImageSrc = mediaAdapter?.resolveImageSrc ?? identityResolve;

  const extensions: AnyExtension[] = [
    StarterKit.configure({
      heading: features.headings ? { levels: [1, 2, 3, 4] } : false,
      bulletList: features.lists ? {} : false,
      orderedList: features.lists ? {} : false,
      codeBlock: features.codeBlocks ? {} : false,
      link: features.links
        ? {
            openOnClick: false,
            autolink: true,
            defaultProtocol: 'https',
            HTMLAttributes: {
              class: 'rt-link',
              rel: 'noopener noreferrer',
            },
          }
        : false,
    }),
    Placeholder.configure({ placeholder }),
    CharacterCount.configure({
      limit: config?.maxCharacters ?? null,
    }),
    TextStyle,
    Subscript,
    Superscript,
  ];

  if (features.fonts) extensions.push(FontFamily);
  if (features.fontSizes) extensions.push(FontSize);
  if (features.lineHeight) extensions.push(BlockLineHeight);
  if (features.colors) extensions.push(Color);
  if (features.highlights) extensions.push(Highlight.configure({ multicolor: true }));

  if (features.alignment) {
    extensions.push(
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
    );
  }

  if (features.direction) {
    extensions.push(TextDirection);
  }

  if (features.taskLists) {
    extensions.push(
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
    );
  }

  if (features.tables) {
    extensions.push(
      TableKit.configure({
        table: { resizable: true },
      }),
    );
  }

  if (features.images) {
    extensions.push(RichImage.configure({ resolveImageSrc }));
  }

  if (features.emojis) {
    extensions.push(RichEmoji);
  }

  if (features.stickers) {
    extensions.push(
      RichSticker.configure({ locale, resolveImageSrc }),
      RichInlineSticker.configure({ locale, resolveImageSrc }),
    );
  }

  if (features.callouts) {
    extensions.push(RichCallout);
  }

  if (config?.extraExtensions?.length) {
    extensions.push(...config.extraExtensions);
  }

  return extensions;
}
