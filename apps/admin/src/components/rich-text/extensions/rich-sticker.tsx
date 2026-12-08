import { useEffect, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import { AlignCenter, AlignLeft, AlignRight, RotateCcw, Trash2 } from 'lucide-react';
import { BuiltinStickerBadge } from '@sayman/web-shared/components/content/rich-text-stickers';
import {
  ResizableMediaFrame,
  shouldStopMediaNodeEvent,
} from '../shared/resizable-media-frame';

export interface RichStickerAttributes {
  stickerId?: string | null;
  src?: string | null;
  label?: string | null;
  size?: 'sm' | 'md' | 'lg';
  widthPx?: number | null;
  align?: 'start' | 'center' | 'end';
}

export interface RichStickerOptions {
  locale: 'fa' | 'en';
  resolveImageSrc: (src: string) => string;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    richSticker: {
      insertBlockSticker: (attrs: RichStickerAttributes) => ReturnType;
      insertInlineSticker: (attrs: RichStickerAttributes) => ReturnType;
    };
  }
}

function StickerControls({
  size,
  hasCustomWidth,
  align,
  inline,
  onSize,
  onResetWidth,
  onAlign,
  onDelete,
}: {
  size: 'sm' | 'md' | 'lg';
  hasCustomWidth: boolean;
  align: 'start' | 'center' | 'end';
  inline: boolean;
  onSize: (s: 'sm' | 'md' | 'lg') => void;
  onResetWidth: () => void;
  onAlign: (a: 'start' | 'center' | 'end') => void;
  onDelete: () => void;
}) {
  return (
    <Box
      data-rt-media-controls="true"
      contentEditable={false}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.25,
        px: 0.75,
        py: 0.25,
        mt: inline ? 0 : 0.5,
        ms: inline ? 0.5 : 0,
        borderRadius: 2.5,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        boxShadow: 3,
        verticalAlign: 'middle',
      }}
    >
      {(['sm', 'md', 'lg'] as const).map((s) => (
        <Button
          key={s}
          size="small"
          variant={!hasCustomWidth && size === s ? 'contained' : 'text'}
          onClick={() => onSize(s)}
          sx={{ minWidth: 26, px: 0.5, py: 0.1, fontSize: '0.7rem' }}
        >
          {s === 'sm' ? 'کوچک' : s === 'md' ? 'متوسط' : 'بزرگ'}
        </Button>
      ))}
      {hasCustomWidth ? (
        <Tooltip title="بازنشانی اندازهٔ دستی">
          <IconButton size="small" onClick={onResetWidth}>
            <RotateCcw size={12} />
          </IconButton>
        </Tooltip>
      ) : null}
      {!inline ? (
        <>
          <Tooltip title="تراز ابتدا">
            <IconButton
              size="small"
              color={align === 'start' ? 'primary' : 'default'}
              onClick={() => onAlign('start')}
            >
              <AlignRight size={13} />
            </IconButton>
          </Tooltip>
          <Tooltip title="وسط‌چین">
            <IconButton
              size="small"
              color={align === 'center' ? 'primary' : 'default'}
              onClick={() => onAlign('center')}
            >
              <AlignCenter size={13} />
            </IconButton>
          </Tooltip>
          <Tooltip title="تراز انتها">
            <IconButton
              size="small"
              color={align === 'end' ? 'primary' : 'default'}
              onClick={() => onAlign('end')}
            >
              <AlignLeft size={13} />
            </IconButton>
          </Tooltip>
        </>
      ) : null}
      <Tooltip title="حذف استیکر">
        <IconButton size="small" color="error" onClick={onDelete}>
          <Trash2 size={13} />
        </IconButton>
      </Tooltip>
    </Box>
  );
}

function makeStickerNodeView(inline: boolean) {
  return function StickerNodeView({
    node,
    selected,
    updateAttributes,
    deleteNode,
    editor,
    extension,
  }: NodeViewProps) {
    const attrs = node.attrs as RichStickerAttributes;
    const opts = extension.options as RichStickerOptions;
    const size = attrs.size || 'md';
    const align = attrs.align || 'center';
    const editable = editor.isEditable;
    const locale: 'fa' | 'en' = opts.locale === 'en' ? 'en' : 'fa';
    const savedWidthPx =
      typeof attrs.widthPx === 'number' && attrs.widthPx >= 24 && attrs.widthPx <= 480
        ? attrs.widthPx
        : null;
    const [livePx, setLivePx] = useState<number | null>(null);

    useEffect(() => {
      setLivePx(null);
    }, [savedWidthPx]);

    const activeWidthPx = livePx ?? savedWidthPx;

    const visual = attrs.stickerId ? (
      <BuiltinStickerBadge
        stickerId={attrs.stickerId}
        locale={locale}
        size={size}
        inline={inline}
        customLabel={attrs.label}
        widthPx={activeWidthPx}
      />
    ) : attrs.src ? (
      <img
        src={opts.resolveImageSrc(attrs.src)}
        alt={attrs.label || 'استیکر'}
        className={`rt-custom-sticker rt-custom-sticker-${size} ${inline ? 'rt-custom-sticker-inline' : ''}`}
        style={
          activeWidthPx
            ? { width: `${activeWidthPx}px`, height: 'auto', maxWidth: '100%' }
            : undefined
        }
        draggable={false}
      />
    ) : null;

    const resizable = (
      <ResizableMediaFrame
        inline={inline}
        editable={editable}
        selected={selected}
        centered={!inline && align === 'center'}
        minPx={inline ? 24 : 48}
        maxPx={inline ? 260 : 480}
        valuePx={activeWidthPx}
        onResizeLive={(next) => setLivePx(next)}
        onResizeCommit={(next) => {
          setLivePx(next);
          updateAttributes({ widthPx: next });
        }}
        onResetSize={() => {
          setLivePx(null);
          updateAttributes({ widthPx: null });
        }}
      >
        {visual}
      </ResizableMediaFrame>
    );

    if (inline) {
      return (
        <NodeViewWrapper
          as="span"
          style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}
        >
          {resizable}
          {selected && editable ? (
            <StickerControls
              size={size}
              hasCustomWidth={activeWidthPx !== null}
              align={align}
              inline
              onSize={(s) => updateAttributes({ size: s, widthPx: null })}
              onResetWidth={() => updateAttributes({ widthPx: null })}
              onAlign={(a) => updateAttributes({ align: a })}
              onDelete={deleteNode}
            />
          ) : null}
        </NodeViewWrapper>
      );
    }

    return (
      <NodeViewWrapper as="div" className={`rt-sticker-block rt-align-${align}`}>
        <Stack sx={{ alignItems: 'center' }}>
          {resizable}
          {selected && editable ? (
            <StickerControls
              size={size}
              hasCustomWidth={activeWidthPx !== null}
              align={align}
              inline={false}
              onSize={(s) => updateAttributes({ size: s, widthPx: null })}
              onResetWidth={() => updateAttributes({ widthPx: null })}
              onAlign={(a) => updateAttributes({ align: a })}
              onDelete={deleteNode}
            />
          ) : null}
        </Stack>
      </NodeViewWrapper>
    );
  };
}

const commonStickerAttrs = {
  stickerId: { default: null },
  src: { default: null },
  label: { default: null },
  size: { default: 'md' },
  widthPx: { default: null },
  align: { default: 'center' },
};

export const RichSticker = Node.create<RichStickerOptions>({
  name: 'sticker',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addOptions() {
    return {
      locale: 'fa',
      resolveImageSrc: (src: string) => src,
    };
  },

  addAttributes() {
    return commonStickerAttrs;
  },

  parseHTML() {
    return [{ tag: 'div[data-sticker]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-sticker': '' }, HTMLAttributes)];
  },

  addCommands() {
    return {
      insertBlockSticker:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: 'sticker',
            attrs: {
              stickerId: attrs.stickerId ?? null,
              src: attrs.src ?? null,
              label: attrs.label ?? null,
              size: attrs.size ?? 'md',
              widthPx: attrs.widthPx ?? null,
              align: attrs.align ?? 'center',
            },
          }),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(makeStickerNodeView(false), {
      stopEvent: ({ event }) => shouldStopMediaNodeEvent(event),
    });
  },
});

export const RichInlineSticker = Node.create<RichStickerOptions>({
  name: 'inlineSticker',
  group: 'inline',
  inline: true,
  atom: true,
  draggable: true,
  selectable: true,

  addOptions() {
    return {
      locale: 'fa',
      resolveImageSrc: (src: string) => src,
    };
  },

  addAttributes() {
    return commonStickerAttrs;
  },

  parseHTML() {
    return [{ tag: 'span[data-inline-sticker]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes({ 'data-inline-sticker': '' }, HTMLAttributes)];
  },

  addCommands() {
    return {
      insertInlineSticker:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: 'inlineSticker',
            attrs: {
              stickerId: attrs.stickerId ?? null,
              src: attrs.src ?? null,
              label: attrs.label ?? null,
              size: attrs.size ?? 'sm',
              widthPx: attrs.widthPx ?? null,
            },
          }),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(makeStickerNodeView(true), {
      stopEvent: ({ event }) => shouldStopMediaNodeEvent(event),
    });
  },
});
