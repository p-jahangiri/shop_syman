import { useEffect, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { RotateCcw, Trash2 } from 'lucide-react';
import {
  ResizableMediaFrame,
  shouldStopMediaNodeEvent,
} from '../shared/resizable-media-frame';

export interface RichEmojiAttributes {
  native: string;
  sizePx?: number;
  label?: string;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    richEmoji: {
      insertRichEmoji: (attrs: RichEmojiAttributes) => ReturnType;
    };
  }
}

const EMOJI_PRESET_SIZES = [22, 32, 48, 72] as const;

function EmojiNodeView({ node, selected, updateAttributes, deleteNode, editor }: NodeViewProps) {
  const attrs = node.attrs as RichEmojiAttributes;
  const savedPx = typeof attrs.sizePx === 'number' ? attrs.sizePx : 32;
  const [livePx, setLivePx] = useState<number | null>(null);
  const editable = editor.isEditable;

  useEffect(() => {
    setLivePx(null);
  }, [savedPx]);

  const currentPx = livePx ?? savedPx;

  return (
    <NodeViewWrapper
      as="span"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        verticalAlign: 'middle',
        position: 'relative',
      }}
    >
      <ResizableMediaFrame
        inline
        editable={editable}
        selected={selected}
        minPx={16}
        maxPx={160}
        valuePx={currentPx}
        onResizeLive={(next) => setLivePx(next)}
        onResizeCommit={(next) => {
          setLivePx(next);
          updateAttributes({ sizePx: next });
        }}
        onResetSize={() => {
          setLivePx(32);
          updateAttributes({ sizePx: 32 });
        }}
      >
        <span
          className="rt-emoji-node"
          role="img"
          aria-label={attrs.label || attrs.native}
          style={{ fontSize: `${currentPx}px`, paddingInline: '2px' }}
        >
          {attrs.native}
        </span>
      </ResizableMediaFrame>

      {selected && editable ? (
        <Box
          data-rt-media-controls="true"
          contentEditable={false}
          sx={{
            position: 'absolute',
            bottom: 'calc(100% + 6px)',
            insetInlineStart: 0,
            zIndex: 30,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.25,
            px: 0.6,
            py: 0.25,
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
            boxShadow: 3,
            whiteSpace: 'nowrap',
          }}
        >
          {EMOJI_PRESET_SIZES.map((sz) => (
            <Button
              key={sz}
              size="small"
              variant={currentPx === sz ? 'contained' : 'text'}
              onClick={() => updateAttributes({ sizePx: sz })}
              sx={{ minWidth: 28, px: 0.5, py: 0.1, fontSize: '0.7rem' }}
            >
              {sz}
            </Button>
          ))}
          <Tooltip title="بازنشانی سایز (32px)">
            <IconButton size="small" onClick={() => updateAttributes({ sizePx: 32 })}>
              <RotateCcw size={12} />
            </IconButton>
          </Tooltip>
          <Tooltip title="حذف ایموجی">
            <IconButton size="small" color="error" onClick={deleteNode}>
              <Trash2 size={12} />
            </IconButton>
          </Tooltip>
        </Box>
      ) : null}
    </NodeViewWrapper>
  );
}

export const RichEmoji = Node.create({
  name: 'emoji',
  group: 'inline',
  inline: true,
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      native: { default: '✨' },
      sizePx: { default: 32 },
      label: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-rich-emoji]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes({ 'data-rich-emoji': '', class: 'rt-emoji-node' }, HTMLAttributes),
      HTMLAttributes.native ?? '',
    ];
  },

  addCommands() {
    return {
      insertRichEmoji:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: {
              native: attrs.native,
              sizePx: attrs.sizePx ?? 32,
              label: attrs.label ?? '',
            },
          }),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(EmojiNodeView, {
      stopEvent: ({ event }) => shouldStopMediaNodeEvent(event),
    });
  },
});
