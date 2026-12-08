import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import {
  emptyRichTextDoc,
  normalizeRichTextDoc,
} from '@sayman/web-shared/lib/content/rich-text-contract.ts';
import { RichTextView } from '@sayman/web-shared/components/content/rich-text-view';
import '@sayman/web-shared/components/content/rich-text.css';
import { createRichTextExtensions } from './extensions/create-extensions';
import { SelectionBubbleToolbar } from './overlays/bubble-toolbar';
import { FindReplaceBar } from './overlays/find-replace-bar';
import { SlashCommandMenu } from './overlays/slash-menu';
import { RichTextToolbar } from './rich-text-toolbar';
import { resolveEditorFeatures, type RichTextEditorProps } from './rich-text-types';
import './rich-text-editor.css';

const DEFAULT_MAX_BYTES = 8 * 1024 * 1024;
const DEFAULT_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function RichTextEditor({
  value,
  onChange,
  locale = 'fa',
  placeholder,
  disabled = false,
  preset = 'full',
  minHeight = 260,
  maxHeight,
  onUploadBusy,
  mediaAdapter,
  config,
  ariaLabel,
}: RichTextEditorProps) {
  const features = useMemo(
    () => resolveEditorFeatures(preset, config?.features),
    [preset, config?.features],
  );

  const [showPreview, setShowPreview] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [draggingFile, setDraggingFile] = useState(false);
  const [uploadNotice, setUploadNotice] = useState('');
  const [uploadError, setUploadError] = useState('');

  // External triggers driven by SlashCommandMenu or SelectionBubbleToolbar
  const [slashImageOpen, setSlashImageOpen] = useState(false);
  const [slashEmojiAnchor, setSlashEmojiAnchor] = useState<HTMLElement | null>(null);
  const [slashStickerAnchor, setSlashStickerAnchor] = useState<HTMLElement | null>(null);
  const [bubbleLinkAnchor, setBubbleLinkAnchor] = useState<HTMLElement | null>(null);
  const [surfaceEl, setSurfaceEl] = useState<HTMLDivElement | null>(null);

  const lastEmittedRef = useRef<string>('');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onUploadBusyRef = useRef(onUploadBusy);
  onUploadBusyRef.current = onUploadBusy;
  const mediaAdapterRef = useRef(mediaAdapter);
  mediaAdapterRef.current = mediaAdapter;

  const effectivePlaceholder =
    placeholder ??
    (locale === 'fa'
      ? 'محتوا را بنویسید یا «/» را برای دستورات سریع بزنید... تصاویر، استیکرها و ایموجی‌ها با کشیدن از کنار قابل تغییر اندازه‌اند.'
      : 'Type content or press "/" for quick commands... Drag edges on images, stickers & emojis to resize.');

  const extensions = useMemo(
    () =>
      createRichTextExtensions({
        features,
        placeholder: effectivePlaceholder,
        locale,
        mediaAdapter,
        config,
      }),
    [features, effectivePlaceholder, locale, mediaAdapter, config],
  );

  const uploadDroppedImage = useCallback(async (file: File): Promise<string | null> => {
    const uploader = mediaAdapterRef.current?.uploadImage;
    if (!uploader) {
      setUploadError('آپلود مستقیم تصویر برای این ادیتور پیکربندی نشده است؛ از دکمهٔ لینک تصویر استفاده کنید.');
      return null;
    }
    if (!DEFAULT_IMAGE_TYPES.has(file.type)) {
      setUploadError('فقط فایل‌های تصویری JPEG، PNG یا WebP برای آپلود مستقیم مجاز هستند.');
      return null;
    }
    if (file.size === 0 || file.size > DEFAULT_MAX_BYTES) {
      setUploadError('حجم فایل تصویر باید کمتر از ۸ مگابایت باشد.');
      return null;
    }
    setUploadError('');
    setUploadNotice('در حال آپلود تصویر...');
    onUploadBusyRef.current?.(true);
    try {
      return await uploader(file);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'آپلود تصویر ناموفق بود.');
      return null;
    } finally {
      setUploadNotice('');
      onUploadBusyRef.current?.(false);
    }
  }, []);

  const editor = useEditor(
    {
      extensions,
      content: value ?? emptyRichTextDoc(),
      editable: !disabled,
      immediatelyRender: false,
      shouldRerenderOnTransaction: true,
      editorProps: {
        attributes: {
          class: 'rt-content',
          dir: locale === 'fa' ? 'rtl' : 'ltr',
          lang: locale,
          'aria-label': ariaLabel ?? (locale === 'fa' ? 'ویرایشگر متن پیشرفته' : 'Rich text editor'),
        },
        handleDrop(view, event, _slice, moved) {
          if (moved || disabled || !features.images) return false;
          const file = event.dataTransfer?.files?.[0];
          if (!file || !file.type.startsWith('image/')) return false;
          event.preventDefault();
          setDraggingFile(false);
          void uploadDroppedImage(file).then((url) => {
            if (!url) return;
            const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
            const node = view.state.schema.nodes.image?.create({
              src: url,
              alt: file.name.replace(/\.[^.]+$/, '').slice(0, 120),
              width: '100%',
              align: 'center',
              rounded: true,
            });
            if (node) {
              const tr = view.state.tr.insert(coords?.pos ?? view.state.selection.from, node);
              view.dispatch(tr);
            }
          });
          return true;
        },
        handlePaste(view, event) {
          if (disabled || !features.images) return false;
          const file = Array.from(event.clipboardData?.files ?? []).find((f) =>
            f.type.startsWith('image/'),
          );
          if (!file) return false;
          event.preventDefault();
          void uploadDroppedImage(file).then((url) => {
            if (!url) return;
            const node = view.state.schema.nodes.image?.create({
              src: url,
              alt: file.name.replace(/\.[^.]+$/, '').slice(0, 120),
              width: '100%',
              align: 'center',
              rounded: true,
            });
            if (node) {
              view.dispatch(view.state.tr.replaceSelectionWith(node));
            }
          });
          return true;
        },
      },
      onUpdate({ editor: currentEditor }) {
        const normalized = normalizeRichTextDoc(currentEditor.getJSON());
        const serialized = JSON.stringify(normalized);
        if (serialized === lastEmittedRef.current) return;
        lastEmittedRef.current = serialized;
        onChangeRef.current(normalized);
      },
    },
    [extensions],
  );

  // Sync editable state
  useEffect(() => {
    if (editor && editor.isEditable !== !disabled) {
      editor.setEditable(!disabled);
    }
  }, [editor, disabled]);

  // Sync external value changes
  useEffect(() => {
    if (!editor || !value) return;
    const incoming = JSON.stringify(value);
    if (incoming === lastEmittedRef.current) return;
    const current = JSON.stringify(normalizeRichTextDoc(editor.getJSON()));
    if (incoming === current) {
      lastEmittedRef.current = incoming;
      return;
    }
    lastEmittedRef.current = incoming;
    editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);

  // Keyboard shortcuts: Escape closes fullscreen, Ctrl/Cmd+F toggles Find & Replace when focused
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && fullscreen) {
        setFullscreen(false);
      } else if (
        features.findReplace &&
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'f' &&
        editor?.isFocused
      ) {
        e.preventDefault();
        setShowFindReplace((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen, features.findReplace, editor]);

  const charCount = editor?.storage.characterCount?.characters?.() ?? 0;
  const wordCount = editor?.storage.characterCount?.words?.() ?? 0;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));

  return (
    <Box
      className={`rt-editor-shell ${fullscreen ? 'is-fullscreen' : ''} ${disabled ? 'is-disabled' : ''}`}
      onDragEnter={(e) => {
        if (!disabled && features.images && e.dataTransfer.types.includes('Files')) {
          setDraggingFile(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDraggingFile(false);
      }}
      onDrop={() => setDraggingFile(false)}
      sx={{ position: 'relative' }}
    >
      {editor ? (
        <RichTextToolbar
          editor={editor}
          features={features}
          locale={locale}
          disabled={disabled}
          mediaAdapter={mediaAdapter}
          config={config}
          showPreview={showPreview}
          onTogglePreview={() => setShowPreview((v) => !v)}
          showFindReplace={showFindReplace}
          onToggleFindReplace={() => setShowFindReplace((v) => !v)}
          fullscreen={fullscreen}
          onToggleFullscreen={() => setFullscreen((v) => !v)}
          externalImageOpen={slashImageOpen}
          onExternalImageClose={() => setSlashImageOpen(false)}
          externalEmojiAnchor={slashEmojiAnchor}
          onExternalEmojiClose={() => setSlashEmojiAnchor(null)}
          externalStickerAnchor={slashStickerAnchor}
          onExternalStickerClose={() => setSlashStickerAnchor(null)}
          externalLinkAnchor={bubbleLinkAnchor}
          onExternalLinkClose={() => setBubbleLinkAnchor(null)}
          onUploadBusy={onUploadBusy}
        />
      ) : null}

      {editor && showFindReplace && features.findReplace ? (
        <FindReplaceBar editor={editor} onClose={() => setShowFindReplace(false)} />
      ) : null}

      {uploadNotice ? (
        <Alert severity="info" sx={{ borderRadius: 0, py: 0.25 }}>
          {uploadNotice}
        </Alert>
      ) : null}
      {uploadError ? (
        <Alert
          severity="error"
          onClose={() => setUploadError('')}
          sx={{ borderRadius: 0, py: 0.25 }}
        >
          {uploadError}
        </Alert>
      ) : null}

      <Box
        className={showPreview ? 'rt-editor-split' : undefined}
        sx={{
          flex: 1,
          minHeight: fullscreen ? 0 : minHeight,
          maxHeight: fullscreen ? 'none' : maxHeight,
          display: showPreview ? 'grid' : 'flex',
          flexDirection: 'column',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <Box
          ref={setSurfaceEl}
          className="rt-editor-surface"
          onClick={() => {
            if (editor && !editor.isFocused && !disabled) {
              editor.commands.focus();
            }
          }}
          sx={{ minHeight: fullscreen ? 0 : minHeight, position: 'relative' }}
        >
          <EditorContent editor={editor} />

          {editor ? (
            <>
              <SelectionBubbleToolbar
                editor={editor}
                containerEl={surfaceEl}
                enabled={features.bubbleMenu && !disabled}
                onOpenLink={(anchor) => setBubbleLinkAnchor(anchor)}
              />
              <SlashCommandMenu
                editor={editor}
                containerEl={surfaceEl}
                features={features}
                locale={locale}
                onOpenImage={() => setSlashImageOpen(true)}
                onOpenEmoji={(anchor) => setSlashEmojiAnchor(anchor)}
                onOpenSticker={(anchor) => setSlashStickerAnchor(anchor)}
              />
            </>
          ) : null}
        </Box>

        {showPreview ? (
          <Box className="rt-editor-preview-pane">
            <Stack
              direction="row"
              spacing={1}
              sx={{
                alignItems: 'center',
                justifyContent: 'space-between',
                mb: 1.25,
                pb: 0.75,
                borderBottom: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                {locale === 'fa' ? 'پیش‌نمایش زندهٔ ریسپانسیو' : 'Responsive Live Preview'}
              </Typography>
              <Stack direction="row" spacing={0.25}>
                <Tooltip title="نمای دسکتاپ">
                  <IconButton
                    size="small"
                    color={previewViewport === 'desktop' ? 'primary' : 'default'}
                    onClick={() => setPreviewViewport('desktop')}
                  >
                    <Monitor size={14} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="نمای تبلت (768px)">
                  <IconButton
                    size="small"
                    color={previewViewport === 'tablet' ? 'primary' : 'default'}
                    onClick={() => setPreviewViewport('tablet')}
                  >
                    <Tablet size={14} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="نمای موبایل (390px)">
                  <IconButton
                    size="small"
                    color={previewViewport === 'mobile' ? 'primary' : 'default'}
                    onClick={() => setPreviewViewport('mobile')}
                  >
                    <Smartphone size={14} />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>
            <Box
              sx={{
                mx: 'auto',
                width:
                  previewViewport === 'mobile'
                    ? '390px'
                    : previewViewport === 'tablet'
                      ? '768px'
                      : '100%',
                maxWidth: '100%',
                transition: 'width 180ms ease',
                p: previewViewport === 'desktop' ? 0 : 1.5,
                borderRadius: previewViewport === 'desktop' ? 0 : 2,
                border: previewViewport === 'desktop' ? 'none' : '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
              }}
            >
              <RichTextView
                doc={value ?? emptyRichTextDoc()}
                locale={locale}
                resolveImageSrc={mediaAdapter?.resolveImageSrc}
              />
            </Box>
          </Box>
        ) : null}

        {draggingFile ? (
          <div className="rt-editor-drop-overlay">
            تصویر را اینجا رها کنید تا آپلود و درج شود
          </div>
        ) : null}
      </Box>

      {features.stats ? (
        <div className="rt-editor-footer">
          <span>
            {locale === 'fa'
              ? `${wordCount.toLocaleString('fa-IR')} کلمه · ${charCount.toLocaleString('fa-IR')} نویسه · زمان مطالعه ~${readingMinutes.toLocaleString('fa-IR')} دقیقه`
              : `${wordCount.toLocaleString('en-US')} words · ${charCount.toLocaleString('en-US')} chars · ~${readingMinutes} min read`}
            {config?.maxCharacters
              ? ` / ${config.maxCharacters.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}`
              : ''}
          </span>
          <span>
            {locale === 'fa'
              ? 'کلید «/» برای درج سریع · دستگیرهٔ کناری تصاویر، استیکر و ایموجی را با موس بکشید تا تغییر سایز دهند'
              : 'Press "/" for quick commands · Drag side/corner handles on media to resize'}
          </span>
        </div>
      ) : null}
    </Box>
  );
}
