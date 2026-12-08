import { useState } from 'react';
import type { Editor } from '@tiptap/core';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Popover from '@mui/material/Popover';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  AArrowDown,
  AArrowUp,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Code2,
  Eye,
  Highlighter,
  ImagePlus,
  Italic,
  LayoutTemplate,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Minus,
  Palette,
  Quote,
  Redo2,
  RemoveFormatting,
  Search,
  Smile,
  Sticker,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Table as TableIcon,
  Underline,
  Undo2,
} from 'lucide-react';
import {
  RICH_TEXT_FONT_SIZES,
  RICH_TEXT_FONTS,
  RICH_TEXT_HIGHLIGHT_COLORS,
  RICH_TEXT_LINE_HEIGHTS,
  RICH_TEXT_TEXT_COLORS,
  type RichTextCalloutTone,
  type RichTextLineHeight,
} from '@sayman/web-shared/lib/content/rich-text-assets.ts';
import type {
  RichTextEditorConfig,
  RichTextFeatureFlags,
  RichTextMediaAdapter,
} from './rich-text-types';
import { EmojiPopover } from './popovers/emoji-popover';
import { StickerPopover } from './popovers/sticker-popover';
import { RichImageDialog } from './popovers/image-dialog';
import { LinkPopover } from './popovers/link-popover';
import { TablePopover } from './popovers/table-popover';
import { SnippetsMenu } from './popovers/snippets-menu';

function ToolbarIconButton({
  title,
  active,
  disabled,
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip title={title}>
      <span>
        <IconButton
          size="small"
          disabled={disabled}
          onClick={onClick}
          color={active ? 'primary' : 'default'}
          sx={{
            borderRadius: 1.25,
            p: 0.65,
            bgcolor: active ? 'action.selected' : 'transparent',
          }}
        >
          {children}
        </IconButton>
      </span>
    </Tooltip>
  );
}

const CALLOUT_MENU_ITEMS: Array<{ tone: RichTextCalloutTone; label: string; icon: string }> = [
  { tone: 'info', label: 'جعبهٔ اطلاعات', icon: 'ℹ️' },
  { tone: 'tip', label: 'جعبهٔ نکتهٔ کاربردی', icon: '💡' },
  { tone: 'success', label: 'جعبهٔ مزیت و تأیید', icon: '✅' },
  { tone: 'warning', label: 'جعبهٔ هشدار و توجه', icon: '⚠️' },
  { tone: 'promo', label: 'جعبهٔ پیشنهاد ویژه', icon: '✨' },
];

export function RichTextToolbar({
  editor,
  features,
  locale,
  disabled,
  mediaAdapter,
  config,
  showPreview,
  onTogglePreview,
  showFindReplace,
  onToggleFindReplace,
  fullscreen,
  onToggleFullscreen,
  externalImageOpen,
  onExternalImageClose,
  externalEmojiAnchor,
  onExternalEmojiClose,
  externalStickerAnchor,
  onExternalStickerClose,
  externalLinkAnchor,
  onExternalLinkClose,
  onUploadBusy,
}: {
  editor: Editor;
  features: Required<RichTextFeatureFlags>;
  locale: 'fa' | 'en';
  disabled?: boolean;
  mediaAdapter?: RichTextMediaAdapter;
  config?: RichTextEditorConfig;
  showPreview: boolean;
  onTogglePreview: () => void;
  showFindReplace: boolean;
  onToggleFindReplace: () => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  externalImageOpen?: boolean;
  onExternalImageClose?: () => void;
  externalEmojiAnchor?: HTMLElement | null;
  onExternalEmojiClose?: () => void;
  externalStickerAnchor?: HTMLElement | null;
  onExternalStickerClose?: () => void;
  externalLinkAnchor?: HTMLElement | null;
  onExternalLinkClose?: () => void;
  onUploadBusy?: (busy: boolean) => void;
}) {
  const [emojiAnchor, setEmojiAnchor] = useState<HTMLElement | null>(null);
  const [stickerAnchor, setStickerAnchor] = useState<HTMLElement | null>(null);
  const [linkAnchor, setLinkAnchor] = useState<HTMLElement | null>(null);
  const [tableAnchor, setTableAnchor] = useState<HTMLElement | null>(null);
  const [colorAnchor, setColorAnchor] = useState<HTMLElement | null>(null);
  const [highlightAnchor, setHighlightAnchor] = useState<HTMLElement | null>(null);
  const [calloutAnchor, setCalloutAnchor] = useState<HTMLElement | null>(null);
  const [snippetsAnchor, setSnippetsAnchor] = useState<HTMLElement | null>(null);
  const [imageOpen, setImageOpen] = useState(false);
  const [customHex, setCustomHex] = useState('#2563eb');

  const fonts = config?.fonts ?? RICH_TEXT_FONTS;
  const fontSizes = config?.fontSizes ?? RICH_TEXT_FONT_SIZES;
  const lineHeights = config?.lineHeights ?? RICH_TEXT_LINE_HEIGHTS;
  const textColors = config?.textColors ?? RICH_TEXT_TEXT_COLORS;
  const highlightColors = config?.highlightColors ?? RICH_TEXT_HIGHLIGHT_COLORS;

  const textStyleAttrs = editor.getAttributes('textStyle') as {
    fontFamily?: string;
    fontSize?: string;
    color?: string;
  };
  const rawFont = textStyleAttrs.fontFamily ?? '';
  const currentFont = rawFont.trim().replace(/^['"]+|['"]+$/g, '').split(',')[0]?.trim().replace(/^['"]+|['"]+$/g, '') ?? '';
  const currentFontSize = textStyleAttrs.fontSize ?? '';
  const currentColor = textStyleAttrs.color ?? '';
  const currentHighlight = (editor.getAttributes('highlight') as { color?: string }).color ?? '';

  const currentBlock = editor.isActive('heading', { level: 1 })
    ? 'h1'
    : editor.isActive('heading', { level: 2 })
      ? 'h2'
      : editor.isActive('heading', { level: 3 })
        ? 'h3'
        : editor.isActive('heading', { level: 4 })
          ? 'h4'
          : 'p';

  const activeDir =
    (editor.getAttributes('paragraph') as { dir?: string }).dir ??
    (editor.getAttributes('heading') as { dir?: string }).dir ??
    null;

  const activeLineHeight =
    (editor.getAttributes('paragraph') as { lineHeight?: string }).lineHeight ??
    (editor.getAttributes('heading') as { lineHeight?: string }).lineHeight ??
    '';

  const linkAttrs = editor.getAttributes('link') as { href?: string; target?: string };

  function handleBlockChange(val: string) {
    if (val === 'p') {
      editor.chain().focus().setParagraph().run();
      return;
    }
    const level = Number(val.slice(1)) as 1 | 2 | 3 | 4;
    editor.chain().focus().toggleHeading({ level }).run();
  }

  function stepFontSize(delta: -1 | 1) {
    const idx = currentFontSize
      ? fontSizes.indexOf(currentFontSize as (typeof fontSizes)[number])
      : 2;
    const base = idx === -1 ? 2 : idx;
    const nextIdx = Math.max(0, Math.min(fontSizes.length - 1, base + delta));
    editor.chain().focus().setFontSize(fontSizes[nextIdx]).run();
  }

  const effectiveEmojiAnchor = emojiAnchor ?? externalEmojiAnchor ?? null;
  const effectiveStickerAnchor = stickerAnchor ?? externalStickerAnchor ?? null;
  const effectiveLinkAnchor = linkAnchor ?? externalLinkAnchor ?? null;
  const effectiveImageOpen = imageOpen || Boolean(externalImageOpen);

  return (
    <>
      <Box
        className="rt-toolbar"
        sx={{
          px: 1.25,
          py: 0.85,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.default',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 0.5,
          position: 'sticky',
          top: 0,
          zIndex: 12,
        }}
      >
        {/* Undo / Redo */}
        <ToolbarIconButton
          title="بازگشت (Ctrl+Z)"
          disabled={disabled || !editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <Undo2 size={16} />
        </ToolbarIconButton>
        <ToolbarIconButton
          title="تکرار (Ctrl+Y)"
          disabled={disabled || !editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <Redo2 size={16} />
        </ToolbarIconButton>

        <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />

        {/* Block / Heading selector */}
        {features.headings ? (
          <Select
            size="small"
            value={currentBlock}
            disabled={disabled}
            aria-label="نوع تیتر یا پاراگراف"
            onChange={(e) => handleBlockChange(String(e.target.value))}
            sx={{ minWidth: 102, fontSize: '0.8rem', '& .MuiSelect-select': { py: 0.45, px: 1 } }}
          >
            <MenuItem value="p">پاراگراف</MenuItem>
            <MenuItem value="h1" sx={{ fontWeight: 800, fontSize: '1.1rem' }}>
              تیتر ۱
            </MenuItem>
            <MenuItem value="h2" sx={{ fontWeight: 700, fontSize: '1rem' }}>
              تیتر ۲
            </MenuItem>
            <MenuItem value="h3" sx={{ fontWeight: 700, fontSize: '0.92rem' }}>
              تیتر ۳
            </MenuItem>
            <MenuItem value="h4" sx={{ fontWeight: 600, fontSize: '0.85rem' }}>
              تیتر ۴
            </MenuItem>
          </Select>
        ) : null}

        {/* Font Family */}
        {features.fonts ? (
          <Select
            size="small"
            displayEmpty
            value={currentFont}
            disabled={disabled}
            aria-label="انتخاب فونت"
            onChange={(e) => {
              const value = String(e.target.value);
              if (!value) editor.chain().focus().unsetFontFamily().run();
              else editor.chain().focus().setFontFamily(value).run();
            }}
            sx={{ minWidth: 132, fontSize: '0.8rem', '& .MuiSelect-select': { py: 0.45, px: 1 } }}
          >
            <MenuItem value="">فونت پیش‌فرض</MenuItem>
            {fonts.map((font) => (
              <MenuItem key={font.id} value={font.family} sx={{ fontFamily: font.cssFamily }}>
                <Stack>
                  <Typography variant="body2" sx={{ fontFamily: font.cssFamily, fontWeight: 600 }}>
                    {locale === 'fa' ? font.labelFa : font.labelEn}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontFamily: font.cssFamily }}
                  >
                    {locale === 'fa' ? font.sampleFa : font.sampleEn}
                  </Typography>
                </Stack>
              </MenuItem>
            ))}
          </Select>
        ) : null}

        {/* Font Size + Stepper */}
        {features.fontSizes ? (
          <>
            <Select
              size="small"
              displayEmpty
              value={currentFontSize}
              disabled={disabled}
              aria-label="اندازهٔ فونت"
              onChange={(e) => {
                const value = String(e.target.value);
                if (!value) editor.chain().focus().unsetFontSize().run();
                else editor.chain().focus().setFontSize(value).run();
              }}
              sx={{ minWidth: 74, fontSize: '0.8rem', '& .MuiSelect-select': { py: 0.45, px: 0.9 } }}
            >
              <MenuItem value="">سایز</MenuItem>
              {fontSizes.map((sz) => (
                <MenuItem key={sz} value={sz}>
                  {sz}
                </MenuItem>
              ))}
            </Select>
            <ToolbarIconButton
              title="کوچک‌تر کردن اندازهٔ فونت"
              disabled={disabled}
              onClick={() => stepFontSize(-1)}
            >
              <AArrowDown size={15} />
            </ToolbarIconButton>
            <ToolbarIconButton
              title="بزرگ‌تر کردن اندازهٔ فونت"
              disabled={disabled}
              onClick={() => stepFontSize(1)}
            >
              <AArrowUp size={15} />
            </ToolbarIconButton>
          </>
        ) : null}

        {/* Line Height */}
        {features.lineHeight ? (
          <Select
            size="small"
            displayEmpty
            value={activeLineHeight}
            disabled={disabled}
            aria-label="فاصلهٔ خطوط"
            onChange={(e) => {
              const value = String(e.target.value);
              if (!value) editor.chain().focus().unsetBlockLineHeight().run();
              else editor.chain().focus().setBlockLineHeight(value as RichTextLineHeight).run();
            }}
            sx={{ minWidth: 76, fontSize: '0.78rem', '& .MuiSelect-select': { py: 0.45, px: 0.85 } }}
          >
            <MenuItem value="">فاصلهٔ خط</MenuItem>
            {lineHeights.map((lh) => (
              <MenuItem key={lh} value={lh}>
                ×{lh}
              </MenuItem>
            ))}
          </Select>
        ) : null}

        <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />

        {/* Inline Formatting */}
        <ToolbarIconButton
          title="ضخیم (Bold)"
          disabled={disabled}
          active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold size={16} />
        </ToolbarIconButton>
        <ToolbarIconButton
          title="کج (Italic)"
          disabled={disabled}
          active={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic size={16} />
        </ToolbarIconButton>
        <ToolbarIconButton
          title="زیرخط (Underline)"
          disabled={disabled}
          active={editor.isActive('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <Underline size={16} />
        </ToolbarIconButton>
        <ToolbarIconButton
          title="خط‌خورده (Strikethrough)"
          disabled={disabled}
          active={editor.isActive('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough size={16} />
        </ToolbarIconButton>
        <ToolbarIconButton
          title="کد درون‌خطی"
          disabled={disabled}
          active={editor.isActive('code')}
          onClick={() => editor.chain().focus().toggleCode().run()}
        >
          <Code size={16} />
        </ToolbarIconButton>
        <ToolbarIconButton
          title="زیرنویس (Subscript)"
          disabled={disabled}
          active={editor.isActive('subscript')}
          onClick={() => editor.chain().focus().toggleSubscript().run()}
        >
          <SubscriptIcon size={15} />
        </ToolbarIconButton>
        <ToolbarIconButton
          title="بالانویس (Superscript)"
          disabled={disabled}
          active={editor.isActive('superscript')}
          onClick={() => editor.chain().focus().toggleSuperscript().run()}
        >
          <SuperscriptIcon size={15} />
        </ToolbarIconButton>

        {/* Text Color */}
        {features.colors ? (
          <ToolbarIconButton
            title="رنگ متن"
            disabled={disabled}
            active={Boolean(currentColor)}
            onClick={(e) => setColorAnchor(e.currentTarget)}
          >
            <Stack sx={{ alignItems: 'center' }}>
              <Palette size={15} />
              <Box
                sx={{
                  width: 14,
                  height: 3,
                  borderRadius: 1,
                  bgcolor: currentColor || 'text.primary',
                }}
              />
            </Stack>
          </ToolbarIconButton>
        ) : null}

        {/* Highlight Color */}
        {features.highlights ? (
          <ToolbarIconButton
            title="هایلایت متن"
            disabled={disabled}
            active={editor.isActive('highlight')}
            onClick={(e) => setHighlightAnchor(e.currentTarget)}
          >
            <Stack sx={{ alignItems: 'center' }}>
              <Highlighter size={15} />
              <Box
                sx={{
                  width: 14,
                  height: 3,
                  borderRadius: 1,
                  bgcolor: currentHighlight || '#fef08a',
                }}
              />
            </Stack>
          </ToolbarIconButton>
        ) : null}

        <ToolbarIconButton
          title="پاک کردن فرمت‌ها"
          disabled={disabled}
          onClick={() => editor.chain().focus().unsetAllMarks().run()}
        >
          <RemoveFormatting size={15} />
        </ToolbarIconButton>

        <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />

        {/* Alignment & Direction */}
        {features.alignment ? (
          <>
            <ToolbarIconButton
              title="راست‌چین"
              disabled={disabled}
              active={editor.isActive({ textAlign: 'right' })}
              onClick={() => editor.chain().focus().setTextAlign('right').run()}
            >
              <AlignRight size={16} />
            </ToolbarIconButton>
            <ToolbarIconButton
              title="وسط‌چین"
              disabled={disabled}
              active={editor.isActive({ textAlign: 'center' })}
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
            >
              <AlignCenter size={16} />
            </ToolbarIconButton>
            <ToolbarIconButton
              title="چپ‌چین"
              disabled={disabled}
              active={editor.isActive({ textAlign: 'left' })}
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
            >
              <AlignLeft size={16} />
            </ToolbarIconButton>
            <ToolbarIconButton
              title="هم‌تراز (Justify)"
              disabled={disabled}
              active={editor.isActive({ textAlign: 'justify' })}
              onClick={() => editor.chain().focus().setTextAlign('justify').run()}
            >
              <AlignJustify size={16} />
            </ToolbarIconButton>
          </>
        ) : null}

        {features.direction ? (
          <>
            <Tooltip title="جهت راست‌به‌چپ (فارسی)">
              <span>
                <Button
                  size="small"
                  disabled={disabled}
                  variant={activeDir === 'rtl' ? 'contained' : 'text'}
                  onClick={() => editor.chain().focus().setTextDirection('rtl').run()}
                  sx={{ minWidth: 34, px: 0.6, py: 0.25, fontSize: '0.72rem', fontWeight: 700 }}
                >
                  RTL
                </Button>
              </span>
            </Tooltip>
            <Tooltip title="جهت چپ‌به‌راست (English)">
              <span>
                <Button
                  size="small"
                  disabled={disabled}
                  variant={activeDir === 'ltr' ? 'contained' : 'text'}
                  onClick={() => editor.chain().focus().setTextDirection('ltr').run()}
                  sx={{ minWidth: 34, px: 0.6, py: 0.25, fontSize: '0.72rem', fontWeight: 700 }}
                >
                  LTR
                </Button>
              </span>
            </Tooltip>
          </>
        ) : null}

        <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />

        {/* Lists & Blocks */}
        {features.lists ? (
          <>
            <ToolbarIconButton
              title="لیست نقطه‌ای"
              disabled={disabled}
              active={editor.isActive('bulletList')}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <List size={16} />
            </ToolbarIconButton>
            <ToolbarIconButton
              title="لیست شماره‌دار"
              disabled={disabled}
              active={editor.isActive('orderedList')}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered size={16} />
            </ToolbarIconButton>
          </>
        ) : null}

        {features.taskLists ? (
          <ToolbarIconButton
            title="چک‌لیست"
            disabled={disabled}
            active={editor.isActive('taskList')}
            onClick={() => editor.chain().focus().toggleTaskList().run()}
          >
            <ListChecks size={16} />
          </ToolbarIconButton>
        ) : null}

        <ToolbarIconButton
          title="نقل‌قول"
          disabled={disabled}
          active={editor.isActive('blockquote')}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Quote size={16} />
        </ToolbarIconButton>

        {features.callouts ? (
          <ToolbarIconButton
            title="جعبهٔ نکته / کادر برجسته (Callout)"
            disabled={disabled}
            active={editor.isActive('callout')}
            onClick={(e) => setCalloutAnchor(e.currentTarget)}
          >
            <MessageSquarePlus size={16} />
          </ToolbarIconButton>
        ) : null}

        {features.codeBlocks ? (
          <ToolbarIconButton
            title="بلوک کد"
            disabled={disabled}
            active={editor.isActive('codeBlock')}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          >
            <Code2 size={16} />
          </ToolbarIconButton>
        ) : null}

        <ToolbarIconButton
          title="خط جداکننده"
          disabled={disabled}
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
        >
          <Minus size={16} />
        </ToolbarIconButton>

        <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />

        {/* Rich Media & Inserts */}
        {features.links ? (
          <ToolbarIconButton
            title="درج یا ویرایش لینک"
            disabled={disabled}
            active={editor.isActive('link')}
            onClick={(e) => setLinkAnchor(e.currentTarget)}
          >
            <Link2 size={16} />
          </ToolbarIconButton>
        ) : null}

        {features.images ? (
          <ToolbarIconButton
            title="افزودن تصویر (آپلود لوکال / لینک / کتابخانه — با ریسایز موس)"
            disabled={disabled}
            onClick={() => setImageOpen(true)}
          >
            <ImagePlus size={16} />
          </ToolbarIconButton>
        ) : null}

        {features.emojis ? (
          <ToolbarIconButton
            title="درج ایموجی (قابل ریسایز با موس)"
            disabled={disabled}
            onClick={(e) => setEmojiAnchor(e.currentTarget)}
          >
            <Smile size={16} />
          </ToolbarIconButton>
        ) : null}

        {features.stickers ? (
          <ToolbarIconButton
            title="درج استیکر (آماده یا اختصاصی — قابل ریسایز با موس)"
            disabled={disabled}
            onClick={(e) => setStickerAnchor(e.currentTarget)}
          >
            <Sticker size={16} />
          </ToolbarIconButton>
        ) : null}

        {features.tables ? (
          <ToolbarIconButton
            title="جدول"
            disabled={disabled}
            active={editor.isActive('table')}
            onClick={(e) => setTableAnchor(e.currentTarget)}
          >
            <TableIcon size={16} />
          </ToolbarIconButton>
        ) : null}

        {features.snippets ? (
          <ToolbarIconButton
            title="الگوها و بلوک‌های آماده (Templates)"
            disabled={disabled}
            onClick={(e) => setSnippetsAnchor(e.currentTarget)}
          >
            <LayoutTemplate size={16} />
          </ToolbarIconButton>
        ) : null}

        {/* Custom Extensible Toolbar Slot */}
        {config?.renderExtraToolbar ? (
          <>
            <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />
            {config.renderExtraToolbar(editor)}
          </>
        ) : null}

        <Box sx={{ flex: 1 }} />

        {/* Find & Replace, Preview, Fullscreen */}
        {features.findReplace ? (
          <ToolbarIconButton
            title="جست‌وجو و جایگزینی (Ctrl+F)"
            active={showFindReplace}
            onClick={onToggleFindReplace}
          >
            <Search size={16} />
          </ToolbarIconButton>
        ) : null}

        {features.preview ? (
          <ToolbarIconButton
            title={showPreview ? 'بستن پیش‌نمایش زنده' : 'پیش‌نمایش زنده کنار ادیتور'}
            active={showPreview}
            onClick={onTogglePreview}
          >
            <Eye size={16} />
          </ToolbarIconButton>
        ) : null}

        {features.fullscreen ? (
          <ToolbarIconButton
            title={fullscreen ? 'خروج از تمام‌صفحه' : 'حالت تمام‌صفحه'}
            active={fullscreen}
            onClick={onToggleFullscreen}
          >
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </ToolbarIconButton>
        ) : null}
      </Box>

      {/* Text Color Popover */}
      <Popover
        open={Boolean(colorAnchor)}
        anchorEl={colorAnchor}
        onClose={() => setColorAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Box sx={{ p: 1.5, width: 256 }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
            انتخاب رنگ متن
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 0.75, mb: 1.25 }}>
            {textColors.map((swatch) => (
              <Tooltip key={swatch.hex} title={locale === 'fa' ? swatch.labelFa : swatch.labelEn}>
                <Box
                  component="button"
                  type="button"
                  onClick={() => {
                    editor.chain().focus().setColor(swatch.hex).run();
                    setColorAnchor(null);
                  }}
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    bgcolor: swatch.hex,
                    border: '2px solid',
                    borderColor: currentColor === swatch.hex ? 'primary.main' : 'divider',
                    cursor: 'pointer',
                  }}
                />
              </Tooltip>
            ))}
          </Box>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 1 }}>
            <input
              type="color"
              value={customHex}
              onChange={(e) => setCustomHex(e.target.value)}
              aria-label="رنگ دلخواه"
              style={{
                width: 32,
                height: 32,
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
              }}
            />
            <TextField
              size="small"
              value={customHex}
              slotProps={{ htmlInput: { dir: 'ltr', maxLength: 7 } }}
              onChange={(e) => setCustomHex(e.target.value)}
            />
            <Button
              size="small"
              variant="contained"
              onClick={() => {
                if (/^#[0-9a-fA-F]{6}$/.test(customHex)) {
                  editor.chain().focus().setColor(customHex.toLowerCase()).run();
                  setColorAnchor(null);
                }
              }}
            >
              اعمال
            </Button>
          </Stack>
          <Button
            size="small"
            fullWidth
            onClick={() => {
              editor.chain().focus().unsetColor().run();
              setColorAnchor(null);
            }}
          >
            بازنشانی به رنگ پیش‌فرض
          </Button>
        </Box>
      </Popover>

      {/* Highlight Color Popover */}
      <Popover
        open={Boolean(highlightAnchor)}
        anchorEl={highlightAnchor}
        onClose={() => setHighlightAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Box sx={{ p: 1.5, width: 230 }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
            رنگ پس‌زمینه (هایلایت)
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 0.75, mb: 1 }}>
            {highlightColors.map((swatch) => (
              <Tooltip key={swatch.hex} title={locale === 'fa' ? swatch.labelFa : swatch.labelEn}>
                <Box
                  component="button"
                  type="button"
                  onClick={() => {
                    editor.chain().focus().setHighlight({ color: swatch.hex }).run();
                    setHighlightAnchor(null);
                  }}
                  sx={{
                    width: 34,
                    height: 28,
                    borderRadius: 1,
                    bgcolor: swatch.hex,
                    border: '2px solid',
                    borderColor: currentHighlight === swatch.hex ? 'primary.main' : 'divider',
                    cursor: 'pointer',
                  }}
                />
              </Tooltip>
            ))}
          </Box>
          <Button
            size="small"
            fullWidth
            onClick={() => {
              editor.chain().focus().unsetHighlight().run();
              setHighlightAnchor(null);
            }}
          >
            حذف هایلایت
          </Button>
        </Box>
      </Popover>

      {/* Callout Tone Menu */}
      <Menu
        anchorEl={calloutAnchor}
        open={Boolean(calloutAnchor)}
        onClose={() => setCalloutAnchor(null)}
      >
        {CALLOUT_MENU_ITEMS.map((item) => (
          <MenuItem
            key={item.tone}
            onClick={() => {
              editor.chain().focus().insertCallout({ tone: item.tone }).run();
              setCalloutAnchor(null);
            }}
          >
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Stack>
          </MenuItem>
        ))}
      </Menu>

      {/* Snippets / Ready Templates Menu */}
      <SnippetsMenu
        anchorEl={snippetsAnchor}
        locale={locale}
        extraSnippets={config?.extraSnippets}
        onClose={() => setSnippetsAnchor(null)}
        onInsert={(nodes) => editor.chain().focus().insertContent([...nodes]).run()}
      />

      {/* Emoji Popover */}
      <EmojiPopover
        anchorEl={effectiveEmojiAnchor}
        locale={locale}
        onClose={() => {
          setEmojiAnchor(null);
          onExternalEmojiClose?.();
        }}
        onSelect={(emoji, meta) => {
          if (meta?.resizable !== false && features.emojis) {
            editor
              .chain()
              .focus()
              .insertRichEmoji({
                native: emoji,
                sizePx: meta?.sizePx ?? 32,
                label: meta?.label ?? emoji,
              })
              .run();
          } else {
            editor.chain().focus().insertContent(emoji).run();
          }
        }}
      />

      {/* Sticker Popover */}
      <StickerPopover
        anchorEl={effectiveStickerAnchor}
        locale={locale}
        extraPacks={config?.extraStickerPacks}
        allowExternal={features.externalImages}
        mediaAdapter={mediaAdapter}
        onUploadBusy={onUploadBusy}
        onClose={() => {
          setStickerAnchor(null);
          onExternalStickerClose?.();
        }}
        onInsert={(attrs, isInline) => {
          if (isInline) editor.chain().focus().insertInlineSticker(attrs).run();
          else editor.chain().focus().insertBlockSticker(attrs).run();
        }}
      />

      {/* Image Dialog */}
      <RichImageDialog
        open={effectiveImageOpen}
        allowExternal={features.externalImages}
        mediaAdapter={mediaAdapter}
        onUploadBusy={onUploadBusy}
        onClose={() => {
          setImageOpen(false);
          onExternalImageClose?.();
        }}
        onInsert={(attrs) => editor.chain().focus().insertRichImage(attrs).run()}
      />

      {/* Link Popover */}
      <LinkPopover
        anchorEl={effectiveLinkAnchor}
        initialHref={linkAttrs.href ?? ''}
        initialNewTab={linkAttrs.target === '_blank'}
        hasActiveLink={editor.isActive('link')}
        onClose={() => {
          setLinkAnchor(null);
          onExternalLinkClose?.();
        }}
        onApply={(href, openInNewTab) => {
          const chain = editor.chain().focus().extendMarkRange('link');
          if (openInNewTab) {
            chain.setLink({ href, target: '_blank', rel: 'noopener noreferrer' }).run();
          } else {
            chain.setLink({ href, target: null, rel: null }).run();
          }
        }}
        onRemove={() => editor.chain().focus().extendMarkRange('link').unsetLink().run()}
      />

      {/* Table Popover */}
      <TablePopover anchorEl={tableAnchor} editor={editor} onClose={() => setTableAnchor(null)} />
    </>
  );
}
