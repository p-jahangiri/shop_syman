import { Extension } from '@tiptap/core';
import {
  ALLOWED_RICH_TEXT_LINE_HEIGHTS,
  type RichTextLineHeight,
} from '@sayman/web-shared/lib/content/rich-text-assets.ts';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    blockLineHeight: {
      setBlockLineHeight: (lineHeight: RichTextLineHeight) => ReturnType;
      unsetBlockLineHeight: () => ReturnType;
    };
  }
}

export const BlockLineHeight = Extension.create<{ types: string[] }>({
  name: 'blockLineHeight',

  addOptions() {
    return {
      types: ['paragraph', 'heading'],
    };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (element) => {
              const lh = element.style.lineHeight?.trim();
              return lh && ALLOWED_RICH_TEXT_LINE_HEIGHTS.has(lh) ? lh : null;
            },
            renderHTML: (attributes) => {
              if (!attributes.lineHeight) return {};
              return { style: `line-height: ${attributes.lineHeight}` };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setBlockLineHeight:
        (lineHeight: RichTextLineHeight) =>
        ({ commands }) => {
          let updated = false;
          for (const type of this.options.types) {
            if (commands.updateAttributes(type, { lineHeight })) updated = true;
          }
          return updated;
        },
      unsetBlockLineHeight:
        () =>
        ({ commands }) => {
          let updated = false;
          for (const type of this.options.types) {
            if (commands.resetAttributes(type, 'lineHeight')) updated = true;
          }
          return updated;
        },
    };
  },
});
