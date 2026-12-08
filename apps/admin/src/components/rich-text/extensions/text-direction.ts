import { Extension } from '@tiptap/core';

export type TextDirectionValue = 'rtl' | 'ltr' | 'auto';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    textDirection: {
      setTextDirection: (dir: TextDirectionValue) => ReturnType;
      unsetTextDirection: () => ReturnType;
    };
  }
}

export const TextDirection = Extension.create<{ types: string[] }>({
  name: 'textDirection',

  addOptions() {
    return {
      types: ['paragraph', 'heading', 'blockquote', 'bulletList', 'orderedList', 'taskList', 'callout'],
    };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          dir: {
            default: null,
            parseHTML: (element) => {
              const dir = element.getAttribute('dir');
              return dir === 'rtl' || dir === 'ltr' || dir === 'auto' ? dir : null;
            },
            renderHTML: (attributes) => {
              if (!attributes.dir) return {};
              return { dir: attributes.dir };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setTextDirection:
        (dir: TextDirectionValue) =>
        ({ commands }) => {
          let updated = false;
          for (const type of this.options.types) {
            if (commands.updateAttributes(type, { dir })) updated = true;
          }
          return updated;
        },
      unsetTextDirection:
        () =>
        ({ commands }) => {
          let updated = false;
          for (const type of this.options.types) {
            if (commands.resetAttributes(type, 'dir')) updated = true;
          }
          return updated;
        },
    };
  },
});
