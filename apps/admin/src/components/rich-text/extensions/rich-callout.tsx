import { Node, mergeAttributes } from '@tiptap/core';
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from '@tiptap/react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import { Trash2 } from 'lucide-react';
import {
  RICH_TEXT_CALLOUT_TONES,
  type RichTextCalloutTone,
} from '@sayman/web-shared/lib/content/rich-text-assets.ts';

const TONE_META: Record<RichTextCalloutTone, { label: string; icon: string }> = {
  info: { label: 'اطلاعات', icon: 'ℹ️' },
  tip: { label: 'نکته', icon: '💡' },
  success: { label: 'مزیت', icon: '✅' },
  warning: { label: 'هشدار', icon: '⚠️' },
  promo: { label: 'ویژه', icon: '✨' },
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: {
      insertCallout: (attrs?: { tone?: RichTextCalloutTone; title?: string }) => ReturnType;
    };
  }
}

function CalloutNodeView({ node, updateAttributes, deleteNode, editor }: NodeViewProps) {
  const tone = (node.attrs.tone as RichTextCalloutTone) || 'info';
  const title = typeof node.attrs.title === 'string' ? node.attrs.title : '';
  const meta = TONE_META[tone] ?? TONE_META.info;
  const editable = editor.isEditable;

  return (
    <NodeViewWrapper
      as="aside"
      className={`rt-callout rt-callout-${tone}`}
      data-callout={tone}
      dir={node.attrs.dir || undefined}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}
        contentEditable={false}
      >
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flex: 1, minWidth: 0 }}>
          <span aria-hidden="true">{meta.icon}</span>
          <input
            type="text"
            value={title}
            disabled={!editable}
            maxLength={160}
            placeholder={meta.label}
            aria-label="عنوان جعبهٔ نکته"
            onChange={(e) => updateAttributes({ title: e.target.value })}
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontWeight: 700,
              fontSize: '0.95rem',
              color: 'inherit',
              width: '100%',
              fontFamily: 'inherit',
            }}
          />
        </Stack>
        {editable ? (
          <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center', flexShrink: 0 }}>
            {RICH_TEXT_CALLOUT_TONES.map((t) => (
              <Tooltip key={t} title={TONE_META[t].label}>
                <Box
                  component="button"
                  type="button"
                  onClick={() => updateAttributes({ tone: t })}
                  sx={{
                    border: '1px solid',
                    borderColor: tone === t ? 'primary.main' : 'transparent',
                    bgcolor: tone === t ? 'action.selected' : 'transparent',
                    borderRadius: 1,
                    px: 0.5,
                    py: 0.15,
                    cursor: 'pointer',
                    fontSize: '0.78rem',
                    lineHeight: 1.2,
                  }}
                >
                  {TONE_META[t].icon}
                </Box>
              </Tooltip>
            ))}
            <Tooltip title="حذف جعبهٔ نکته">
              <IconButton size="small" color="error" onClick={deleteNode}>
                <Trash2 size={14} />
              </IconButton>
            </Tooltip>
          </Stack>
        ) : null}
      </Stack>
      <NodeViewContent className="rt-callout-body" />
    </NodeViewWrapper>
  );
}

export const RichCallout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      tone: {
        default: 'info',
        parseHTML: (el) => el.getAttribute('data-callout') || 'info',
        renderHTML: (attrs) => ({ 'data-callout': attrs.tone || 'info' }),
      },
      title: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-callout-title') || '',
        renderHTML: (attrs) => (attrs.title ? { 'data-callout-title': attrs.title } : {}),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'aside[data-callout]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['aside', mergeAttributes({ class: 'rt-callout' }, HTMLAttributes), 0];
  },

  addCommands() {
    return {
      insertCallout:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: {
              tone: attrs?.tone ?? 'info',
              title: attrs?.title ?? '',
            },
            content: [{ type: 'paragraph' }],
          }),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutNodeView);
  },
});
