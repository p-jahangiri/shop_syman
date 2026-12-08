import { useEffect, useRef, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  RectangleHorizontal,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  ResizableMediaFrame,
  shouldStopMediaNodeEvent,
} from '../shared/resizable-media-frame';

export interface RichImageAttributes {
  src: string;
  alt?: string;
  caption?: string;
  width?: string;
  align?: 'start' | 'center' | 'end';
  rounded?: boolean;
}

export interface RichImageOptions {
  resolveImageSrc: (src: string) => string;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    richImage: {
      insertRichImage: (attrs: RichImageAttributes) => ReturnType;
    };
  }
}

const WIDTH_OPTIONS = ['25%', '50%', '75%', '100%'] as const;

function RichImageNodeView({
  node,
  selected,
  updateAttributes,
  deleteNode,
  editor,
  extension,
}: NodeViewProps) {
  const attrs = node.attrs as RichImageAttributes;
  const resolveSrc = (extension.options as RichImageOptions).resolveImageSrc;
  const previewSrc = resolveSrc(attrs.src || '');
  const savedWidth = attrs.width || '100%';
  const figureRef = useRef<HTMLElement | null>(null);
  const [liveWidth, setLiveWidth] = useState<string | null>(null);
  const align = attrs.align || 'center';
  const rounded = attrs.rounded !== false;
  const editable = editor.isEditable;

  // Clear local optimistic width only after ProseMirror has applied the committed attribute
  useEffect(() => {
    setLiveWidth(null);
  }, [savedWidth]);

  const effectiveWidth = liveWidth ?? savedWidth;

  function toResponsivePercent(px: number): number {
    const hostWidth = figureRef.current?.clientWidth || 0;
    if (hostWidth <= 80) return 100;
    return Math.max(15, Math.min(100, Math.round((px / hostWidth) * 100)));
  }

  return (
    <NodeViewWrapper
      ref={figureRef}
      as="figure"
      className={`rt-figure rt-align-${align}`}
      data-rich-image=""
    >
      <div
        className="rt-figure-inner"
        style={
          effectiveWidth !== 'auto'
            ? { width: effectiveWidth, maxWidth: '100%' }
            : { maxWidth: '100%' }
        }
      >
        <ResizableMediaFrame
          fullWidth
          editable={editable}
          selected={selected}
          centered={align === 'center'}
          minPx={96}
          maxPx={1200}
          formatBadge={(px) => `${toResponsivePercent(px)}% · ${px}px`}
          onResizeLive={(nextPx) => {
            const pct = toResponsivePercent(nextPx);
            setLiveWidth(`${pct}%`);
          }}
          onResizeCommit={(nextPx) => {
            const pct = toResponsivePercent(nextPx);
            const nextWidth = `${pct}%`;
            setLiveWidth(nextWidth);
            updateAttributes({ width: nextWidth });
          }}
          onResetSize={() => {
            setLiveWidth('100%');
            updateAttributes({ width: '100%' });
          }}
        >
          <img
            src={previewSrc}
            alt={attrs.alt || ''}
            className={`rt-image ${rounded ? 'rt-image-rounded' : ''}`}
            style={{ width: '100%', height: 'auto', display: 'block' }}
            draggable={false}
          />
        </ResizableMediaFrame>

        {editable ? (
          <input
            type="text"
            value={attrs.caption || ''}
            maxLength={300}
            placeholder="زیرنویس تصویر (اختیاری)..."
            aria-label="زیرنویس تصویر"
            onChange={(e) => updateAttributes({ caption: e.target.value })}
            style={{
              width: '100%',
              textAlign: 'center',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: '0.84rem',
              opacity: 0.82,
              color: 'inherit',
              fontFamily: 'inherit',
            }}
          />
        ) : attrs.caption ? (
          <figcaption className="rt-figcaption">{attrs.caption}</figcaption>
        ) : null}

        {selected && editable ? (
          <Box
            data-rt-media-controls="true"
            contentEditable={false}
            sx={{
              mt: 0.5,
              px: 1,
              py: 0.5,
              borderRadius: 2.5,
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
              boxShadow: 3,
            }}
          >
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              {WIDTH_OPTIONS.map((w) => (
                <Button
                  key={w}
                  size="small"
                  variant={effectiveWidth === w ? 'contained' : 'text'}
                  onClick={() => updateAttributes({ width: w })}
                  sx={{ minWidth: 38, px: 0.75, py: 0.25, fontSize: '0.72rem' }}
                >
                  {w}
                </Button>
              ))}
              {!WIDTH_OPTIONS.includes(effectiveWidth as (typeof WIDTH_OPTIONS)[number]) ? (
                <Tooltip title={`عرض فعلی: ${effectiveWidth} (کلیک برای بازنشانی به 100%)`}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<RotateCcw size={12} />}
                    onClick={() => updateAttributes({ width: '100%' })}
                    sx={{ px: 0.75, py: 0.2, fontSize: '0.72rem' }}
                  >
                    {effectiveWidth}
                  </Button>
                </Tooltip>
              ) : null}
              <Tooltip title="تراز ابتدا">
                <IconButton
                  size="small"
                  color={align === 'start' ? 'primary' : 'default'}
                  onClick={() => updateAttributes({ align: 'start' })}
                >
                  <AlignRight size={14} />
                </IconButton>
              </Tooltip>
              <Tooltip title="وسط‌چین">
                <IconButton
                  size="small"
                  color={align === 'center' ? 'primary' : 'default'}
                  onClick={() => updateAttributes({ align: 'center' })}
                >
                  <AlignCenter size={14} />
                </IconButton>
              </Tooltip>
              <Tooltip title="تراز انتها">
                <IconButton
                  size="small"
                  color={align === 'end' ? 'primary' : 'default'}
                  onClick={() => updateAttributes({ align: 'end' })}
                >
                  <AlignLeft size={14} />
                </IconButton>
              </Tooltip>
              <Tooltip title={rounded ? 'گوشهٔ تیز' : 'گوشهٔ گرد'}>
                <IconButton
                  size="small"
                  color={rounded ? 'primary' : 'default'}
                  onClick={() => updateAttributes({ rounded: !rounded })}
                >
                  <RectangleHorizontal size={14} />
                </IconButton>
              </Tooltip>
              <Tooltip title="حذف تصویر">
                <IconButton size="small" color="error" onClick={deleteNode}>
                  <Trash2 size={14} />
                </IconButton>
              </Tooltip>
            </Stack>
          </Box>
        ) : null}
      </div>
    </NodeViewWrapper>
  );
}

export const RichImage = Node.create<RichImageOptions>({
  name: 'image',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addOptions() {
    return {
      resolveImageSrc: (src: string) => src,
    };
  },

  addAttributes() {
    return {
      src: { default: '' },
      alt: { default: '' },
      caption: { default: '' },
      width: { default: '100%' },
      align: { default: 'center' },
      rounded: { default: true },
    };
  },

  parseHTML() {
    return [{ tag: 'img[src]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['img', mergeAttributes({ class: 'rt-image' }, HTMLAttributes)];
  },

  addCommands() {
    return {
      insertRichImage:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: {
              src: attrs.src,
              alt: attrs.alt ?? '',
              caption: attrs.caption ?? '',
              width: attrs.width ?? '100%',
              align: attrs.align ?? 'center',
              rounded: attrs.rounded ?? true,
            },
          }),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(RichImageNodeView, {
      stopEvent: ({ event }) => shouldStopMediaNodeEvent(event),
    });
  },
});
