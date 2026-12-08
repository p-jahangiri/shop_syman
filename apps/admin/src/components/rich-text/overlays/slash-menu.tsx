import { useEffect, useMemo, useState } from 'react';
import type { Editor } from '@tiptap/core';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import type { RichTextFeatureFlags } from '../rich-text-types';

export interface SlashCommandItem {
  id: string;
  titleFa: string;
  titleEn: string;
  descFa: string;
  descEn: string;
  icon: string;
  keywords: string[];
  run: () => void;
}

export function SlashCommandMenu({
  editor,
  containerEl,
  features,
  locale,
  onOpenImage,
  onOpenEmoji,
  onOpenSticker,
}: {
  editor: Editor;
  containerEl: HTMLElement | null;
  features: Required<RichTextFeatureFlags>;
  locale: 'fa' | 'en';
  onOpenImage: () => void;
  onOpenEmoji: (anchor: HTMLElement) => void;
  onOpenSticker: (anchor: HTMLElement) => void;
}) {
  const [state, setState] = useState<{
    query: string;
    from: number;
    to: number;
    top: number;
    left: number;
  } | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const allCommands = useMemo<SlashCommandItem[]>(() => {
    const list: SlashCommandItem[] = [];
    if (features.headings) {
      list.push(
        {
          id: 'h1',
          titleFa: 'تیتر ۱ (بزرگ)',
          titleEn: 'Heading 1',
          descFa: 'تیتر اصلی بخش',
          descEn: 'Large section heading',
          icon: 'H1',
          keywords: ['تیتر', 'عنوان', 'h1', 'heading'],
          run: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
        },
        {
          id: 'h2',
          titleFa: 'تیتر ۲',
          titleEn: 'Heading 2',
          descFa: 'زیرتیتر اصلی',
          descEn: 'Medium section heading',
          icon: 'H2',
          keywords: ['تیتر', 'h2', 'heading'],
          run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
        },
        {
          id: 'h3',
          titleFa: 'تیتر ۳',
          titleEn: 'Heading 3',
          descFa: 'زیرتیتر کوچک‌تر',
          descEn: 'Small heading',
          icon: 'H3',
          keywords: ['تیتر', 'h3', 'heading'],
          run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
        },
      );
    }
    if (features.images) {
      list.push({
        id: 'image',
        titleFa: 'تصویر (آپلود یا لینک)',
        titleEn: 'Image (Upload / URL)',
        descFa: 'درج تصویر با قابلیت ریسایز با موس',
        descEn: 'Insert resizable image',
        icon: '🖼️',
        keywords: ['تصویر', 'عکس', 'آپلود', 'image', 'photo', 'img'],
        run: onOpenImage,
      });
    }
    if (features.emojis) {
      list.push({
        id: 'emoji',
        titleFa: 'ایموجی قابل ریسایز',
        titleEn: 'Resizable Emoji',
        descFa: 'انتخاب ایموجی با قابلیت تغییر سایز با موس',
        descEn: 'Pick an emoji',
        icon: '😀',
        keywords: ['ایموجی', 'شکلک', 'emoji', 'smile'],
        run: () => {
          if (containerEl) onOpenEmoji(containerEl);
        },
      });
    }
    if (features.stickers) {
      list.push({
        id: 'sticker',
        titleFa: 'استیکر آماده یا اختصاصی',
        titleEn: 'Sticker',
        descFa: 'نشان‌های فروشگاهی و استیکرهای قابل ریسایز',
        descEn: 'Insert sticker badge or custom sticker',
        icon: '🏷️',
        keywords: ['استیکر', 'برچسب', 'تخفیف', 'sticker', 'badge'],
        run: () => {
          if (containerEl) onOpenSticker(containerEl);
        },
      });
    }
    if (features.callouts) {
      list.push({
        id: 'callout',
        titleFa: 'جعبهٔ نکته (Callout)',
        titleEn: 'Callout Box',
        descFa: 'کادر برجستهٔ اطلاعات، نکته یا پیشنهاد ویژه',
        descEn: 'Highlighted info or promo box',
        icon: '💡',
        keywords: ['نکته', 'کادر', 'هشدار', 'callout', 'tip', 'box'],
        run: () => editor.chain().focus().insertCallout({ tone: 'tip' }).run(),
      });
    }
    if (features.tables) {
      list.push({
        id: 'table',
        titleFa: 'جدول ۳×۳',
        titleEn: 'Table (3×3)',
        descFa: 'درج جدول مقایسه با ردیف سرستون',
        descEn: 'Insert comparison table',
        icon: '📊',
        keywords: ['جدول', 'مقایسه', 'table', 'grid'],
        run: () =>
          editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
      });
    }
    if (features.lists) {
      list.push(
        {
          id: 'bullet',
          titleFa: 'لیست نقطه‌ای',
          titleEn: 'Bullet List',
          descFa: 'فهرست موارد',
          descEn: 'Unordered list',
          icon: '•',
          keywords: ['لیست', 'فهرست', 'list', 'bullet'],
          run: () => editor.chain().focus().toggleBulletList().run(),
        },
        {
          id: 'ordered',
          titleFa: 'لیست شماره‌دار',
          titleEn: 'Numbered List',
          descFa: 'فهرست گام‌به‌گام',
          descEn: 'Ordered list',
          icon: '1.',
          keywords: ['لیست', 'شماره', 'ordered', 'number'],
          run: () => editor.chain().focus().toggleOrderedList().run(),
        },
      );
    }
    if (features.taskLists) {
      list.push({
        id: 'checklist',
        titleFa: 'چک‌لیست',
        titleEn: 'Checklist',
        descFa: 'فهرست با تیک قابل بررسی',
        descEn: 'Task checklist',
        icon: '☑️',
        keywords: ['چک‌لیست', 'تیک', 'task', 'check', 'todo'],
        run: () => editor.chain().focus().toggleTaskList().run(),
      });
    }
    list.push(
      {
        id: 'quote',
        titleFa: 'نقل‌قول',
        titleEn: 'Blockquote',
        descFa: 'متن برجسته یا نقل‌قول',
        descEn: 'Quote block',
        icon: '❝',
        keywords: ['نقل', 'قول', 'quote', 'blockquote'],
        run: () => editor.chain().focus().toggleBlockquote().run(),
      },
      {
        id: 'divider',
        titleFa: 'خط جداکننده',
        titleEn: 'Divider',
        descFa: 'خط افقی بین بخش‌ها',
        descEn: 'Horizontal rule',
        icon: '—',
        keywords: ['خط', 'جداکننده', 'hr', 'divider', 'line'],
        run: () => editor.chain().focus().setHorizontalRule().run(),
      },
    );
    if (features.codeBlocks) {
      list.push({
        id: 'code',
        titleFa: 'بلوک کد / مشخصات فنی',
        titleEn: 'Code Block',
        descFa: 'بلوک متن تک‌عرض (Monospace)',
        descEn: 'Monospace code block',
        icon: '</>',
        keywords: ['کد', 'code', 'pre'],
        run: () => editor.chain().focus().toggleCodeBlock().run(),
      });
    }
    return list;
  }, [editor, features, containerEl, onOpenImage, onOpenEmoji, onOpenSticker]);

  const filtered = useMemo(() => {
    if (!state) return [];
    const q = state.query.trim().toLowerCase();
    if (!q) return allCommands;
    return allCommands.filter(
      (cmd) =>
        cmd.titleFa.toLowerCase().includes(q) ||
        cmd.titleEn.toLowerCase().includes(q) ||
        cmd.keywords.some((k) => k.toLowerCase().includes(q)),
    );
  }, [allCommands, state]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [state?.query]);

  useEffect(() => {
    if (!features.slashCommands || !editor || !containerEl) {
      setState(null);
      return;
    }

    const update = () => {
      if (!editor.isEditable || !editor.isFocused) {
        setState(null);
        return;
      }
      const { selection } = editor.state;
      if (!selection.empty) {
        setState(null);
        return;
      }
      const $from = selection.$from;
      const textBefore = $from.parent.textBetween(0, $from.parentOffset, '\uFFFC', '\uFFFC');
      const match = /(?:^|\s)\/([^\s/]{0,24})$/.exec(textBefore);
      if (!match) {
        setState(null);
        return;
      }
      const query = match[1] ?? '';
      const slashOffset = match[0].startsWith('/') ? match[0].length : match[0].length - 1;
      const from = selection.from - slashOffset;
      const to = selection.from;

      try {
        const coords = editor.view.coordsAtPos(selection.from);
        const host = containerEl.getBoundingClientRect();
        setState({
          query,
          from,
          to,
          top: Math.max(8, coords.bottom - host.top + 6),
          left: Math.max(8, Math.min(host.width - 270, coords.left - host.left)),
        });
      } catch {
        setState(null);
      }
    };

    editor.on('update', update);
    editor.on('selectionUpdate', update);
    return () => {
      editor.off('update', update);
      editor.off('selectionUpdate', update);
    };
  }, [editor, containerEl, features.slashCommands]);

  function executeCommand(item: SlashCommandItem) {
    if (!state) return;
    editor.chain().focus().deleteRange({ from: state.from, to: state.to }).run();
    setState(null);
    item.run();
  }

  useEffect(() => {
    if (!state) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setState(null);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (event.key === 'Enter' && filtered[selectedIndex]) {
        event.preventDefault();
        executeCommand(filtered[selectedIndex]);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  });

  if (!state || filtered.length === 0) return null;

  return (
    <Box
      onMouseDown={(e) => e.preventDefault()}
      sx={{
        position: 'absolute',
        top: state.top,
        left: state.left,
        zIndex: 40,
        width: 268,
        maxHeight: 280,
        overflowY: 'auto',
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        boxShadow: 6,
      }}
    >
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: 'block', px: 1.5, pt: 0.9, pb: 0.4, fontWeight: 700 }}
      >
        {locale === 'fa' ? 'دستورات سریع (/)' : 'Quick Insert (/)'}
      </Typography>
      <List dense sx={{ py: 0.5 }}>
        {filtered.map((item, idx) => (
          <ListItemButton
            key={item.id}
            selected={idx === selectedIndex}
            onClick={() => executeCommand(item)}
            sx={{ py: 0.5, px: 1.25 }}
          >
            <Box
              sx={{
                width: 28,
                height: 28,
                borderRadius: 1,
                bgcolor: 'action.hover',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '0.82rem',
                me: 1,
                flexShrink: 0,
              }}
            >
              {item.icon}
            </Box>
            <ListItemText
              primary={locale === 'fa' ? item.titleFa : item.titleEn}
              secondary={locale === 'fa' ? item.descFa : item.descEn}
              slotProps={{
                primary: { variant: 'body2', sx: { fontWeight: 600 } },
                secondary: { variant: 'caption', noWrap: true },
              }}
            />
          </ListItemButton>
        ))}
      </List>
    </Box>
  );
}
