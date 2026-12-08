import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/core';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import {
  AArrowDown,
  AArrowUp,
  Bold,
  Code,
  Highlighter,
  Italic,
  Link2,
  RemoveFormatting,
  Strikethrough,
  Underline,
} from 'lucide-react';
import { RICH_TEXT_FONT_SIZES } from '@sayman/web-shared/lib/content/rich-text-assets.ts';

function stepFontSize(editor: Editor, delta: -1 | 1) {
  const current = (editor.getAttributes('textStyle') as { fontSize?: string }).fontSize;
  const idx = current ? RICH_TEXT_FONT_SIZES.indexOf(current as (typeof RICH_TEXT_FONT_SIZES)[number]) : 2;
  const nextIdx = Math.max(0, Math.min(RICH_TEXT_FONT_SIZES.length - 1, (idx === -1 ? 2 : idx) + delta));
  editor.chain().focus().setFontSize(RICH_TEXT_FONT_SIZES[nextIdx]).run();
}

export function SelectionBubbleToolbar({
  editor,
  containerEl,
  onOpenLink,
  enabled,
}: {
  editor: Editor;
  containerEl: HTMLElement | null;
  onOpenLink: (anchor: HTMLElement) => void;
  enabled: boolean;
}) {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!enabled || !editor || !containerEl) {
      setCoords(null);
      return;
    }

    const update = () => {
      setTick((t) => t + 1);
      const { state, view } = editor;
      const { selection } = state;
      if (
        !editor.isEditable ||
        selection.empty ||
        !editor.isFocused ||
        editor.isActive('image') ||
        editor.isActive('sticker') ||
        editor.isActive('inlineSticker') ||
        editor.isActive('emoji') ||
        editor.isActive('codeBlock')
      ) {
        setCoords(null);
        return;
      }

      try {
        const from = view.coordsAtPos(selection.from);
        const to = view.coordsAtPos(selection.to);
        const host = containerEl.getBoundingClientRect();
        const midX = (from.left + to.right) / 2 - host.left;
        const top = Math.min(from.top, to.top) - host.top - 48;
        const clampedLeft = Math.max(16, Math.min(host.width - 280, midX - 140));
        setCoords({
          top: Math.max(8, top),
          left: Math.max(8, clampedLeft),
        });
      } catch {
        setCoords(null);
      }
    };

    editor.on('selectionUpdate', update);
    editor.on('transaction', update);
    editor.on('blur', () => {
      setTimeout(() => {
        if (!editor.isFocused) setCoords(null);
      }, 150);
    });

    return () => {
      editor.off('selectionUpdate', update);
      editor.off('transaction', update);
    };
  }, [editor, containerEl, enabled]);

  if (!coords) return null;

  return (
    <Box
      onMouseDown={(e) => e.preventDefault()}
      sx={{
        position: 'absolute',
        top: coords.top,
        left: coords.left,
        zIndex: 35,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.2,
        px: 0.85,
        py: 0.4,
        borderRadius: 99,
        border: '1px solid rgba(255,255,255,0.14)',
        bgcolor: 'rgba(17, 24, 39, 0.94)',
        backdropFilter: 'blur(10px)',
        color: '#f9fafb',
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)',
        '& .MuiIconButton-root': {
          color: '#e5e7eb',
          '&.MuiIconButton-colorPrimary': {
            color: '#93c5fd',
            bgcolor: 'rgba(59, 130, 246, 0.22)',
          },
          '&:hover': {
            bgcolor: 'rgba(255, 255, 255, 0.12)',
          },
        },
        '& .MuiDivider-root': {
          borderColor: 'rgba(255, 255, 255, 0.16)',
        },
      }}
    >
      <Tooltip title="ضخیم">
        <IconButton
          size="small"
          color={editor.isActive('bold') ? 'primary' : 'default'}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold size={14} />
        </IconButton>
      </Tooltip>
      <Tooltip title="کج">
        <IconButton
          size="small"
          color={editor.isActive('italic') ? 'primary' : 'default'}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic size={14} />
        </IconButton>
      </Tooltip>
      <Tooltip title="زیرخط">
        <IconButton
          size="small"
          color={editor.isActive('underline') ? 'primary' : 'default'}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <Underline size={14} />
        </IconButton>
      </Tooltip>
      <Tooltip title="خط‌خورده">
        <IconButton
          size="small"
          color={editor.isActive('strike') ? 'primary' : 'default'}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough size={14} />
        </IconButton>
      </Tooltip>
      <Tooltip title="کد">
        <IconButton
          size="small"
          color={editor.isActive('code') ? 'primary' : 'default'}
          onClick={() => editor.chain().focus().toggleCode().run()}
        >
          <Code size={14} />
        </IconButton>
      </Tooltip>
      <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />
      <Tooltip title="کوچک‌تر کردن فونت">
        <IconButton size="small" onClick={() => stepFontSize(editor, -1)}>
          <AArrowDown size={14} />
        </IconButton>
      </Tooltip>
      <Tooltip title="بزرگ‌تر کردن فونت">
        <IconButton size="small" onClick={() => stepFontSize(editor, 1)}>
          <AArrowUp size={14} />
        </IconButton>
      </Tooltip>
      <Tooltip title="هایلایت زرد">
        <IconButton
          size="small"
          color={editor.isActive('highlight') ? 'primary' : 'default'}
          onClick={() => editor.chain().focus().toggleHighlight({ color: '#fef08a' }).run()}
        >
          <Highlighter size={14} />
        </IconButton>
      </Tooltip>
      <Tooltip title="لینک">
        <IconButton
          size="small"
          color={editor.isActive('link') ? 'primary' : 'default'}
          onClick={(e) => onOpenLink(e.currentTarget)}
        >
          <Link2 size={14} />
        </IconButton>
      </Tooltip>
      <Tooltip title="پاک کردن فرمت">
        <IconButton size="small" onClick={() => editor.chain().focus().unsetAllMarks().run()}>
          <RemoveFormatting size={14} />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
