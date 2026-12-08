import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { Images, Link2, Upload } from 'lucide-react';
import { isPublicImageUrl } from '@sayman/web-shared/lib/media/public-image-url.ts';
import type { RichImageAttributes } from '../extensions/rich-image';
import type { RichTextMediaAdapter, RichTextUploadCapabilities } from '../rich-text-types';

const DEFAULT_MAX_BYTES = 8 * 1024 * 1024;
const DEFAULT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function RichImageDialog({
  open,
  onClose,
  onInsert,
  allowExternal = true,
  mediaAdapter,
  onUploadBusy,
}: {
  open: boolean;
  onClose: () => void;
  onInsert: (attrs: RichImageAttributes) => void;
  allowExternal?: boolean;
  mediaAdapter?: RichTextMediaAdapter;
  onUploadBusy?: (busy: boolean) => void;
}) {
  const canUpload = Boolean(mediaAdapter?.uploadImage);
  const hasLibrary = Boolean(
    mediaAdapter?.renderLibraryPicker || (mediaAdapter?.builtinGallery?.length ?? 0) > 0,
  );
  const initialTab: 'upload' | 'url' | 'library' = canUpload
    ? 'upload'
    : allowExternal
      ? 'url'
      : 'library';

  const [tab, setTab] = useState<'upload' | 'url' | 'library'>(initialTab);
  const [src, setSrc] = useState('');
  const [alt, setAlt] = useState('');
  const [caption, setCaption] = useState('');
  const [width, setWidth] = useState<string>('100%');
  const [align, setAlign] = useState<NonNullable<RichImageAttributes['align']>>('center');
  const [rounded, setRounded] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [caps, setCaps] = useState<RichTextUploadCapabilities | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !mediaAdapter?.getUploadCapabilities) return;
    let alive = true;
    void mediaAdapter
      .getUploadCapabilities()
      .then((data) => {
        if (alive) setCaps(data);
      })
      .catch(() => {
        if (alive) setCaps(null);
      });
    return () => {
      alive = false;
    };
  }, [open, mediaAdapter]);

  const validateUrl = (url: string) =>
    mediaAdapter?.validateImageUrl
      ? mediaAdapter.validateImageUrl(url, allowExternal)
      : isPublicImageUrl(url) && (allowExternal || !url.startsWith('https://'));

  const resolveSrc = mediaAdapter?.resolveImageSrc ?? ((value: string) => value);

  function resetAndClose() {
    setSrc('');
    setAlt('');
    setCaption('');
    setWidth('100%');
    setAlign('center');
    setRounded(true);
    setError('');
    setLibraryOpen(false);
    onClose();
  }

  async function handleFileUpload(file: File | undefined) {
    if (!file || uploading || !mediaAdapter?.uploadImage) return;
    setError('');
    if (caps && !caps.configured) {
      setError('ذخیره‌ساز و اسکن تصویر محلی هنوز پیکربندی نشده است؛ می‌توانید از تب لینک تصویر استفاده کنید.');
      return;
    }
    const allowedTypes = caps?.contentTypes ?? DEFAULT_MIME_TYPES;
    const maxBytes = caps?.maxBytes ?? DEFAULT_MAX_BYTES;
    if (!allowedTypes.some((type) => type === file.type) || file.size === 0 || file.size > maxBytes) {
      setError('فایل JPEG، PNG یا WebP تا ۸ مگابایت انتخاب کنید.');
      return;
    }
    setUploading(true);
    onUploadBusy?.(true);
    try {
      const uploadedUrl = await mediaAdapter.uploadImage(file);
      setSrc(uploadedUrl);
      if (!alt.trim()) {
        setAlt(file.name.replace(/\.[^.]+$/, '').slice(0, 120));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'آپلود تصویر انجام نشد.');
    } finally {
      setUploading(false);
      onUploadBusy?.(false);
    }
  }

  function submit() {
    const cleanSrc = src.trim();
    if (!cleanSrc || !validateUrl(cleanSrc)) {
      setError('لطفاً یک تصویر معتبر آپلود کنید یا نشانی HTTPS معتبر وارد نمایید.');
      return;
    }
    onInsert({
      src: cleanSrc,
      alt: alt.trim(),
      caption: caption.trim(),
      width,
      align,
      rounded,
    });
    resetAndClose();
  }

  const validPreview = Boolean(src.trim() && validateUrl(src.trim()));

  return (
    <Dialog open={open} onClose={uploading ? undefined : resetAndClose} maxWidth="sm" fullWidth>
      <DialogTitle>افزودن تصویر به محتوا</DialogTitle>
      <DialogContent dividers>
        <Tabs
          value={tab}
          onChange={(_, v) => {
            setTab(v);
            setError('');
          }}
          variant="fullWidth"
          sx={{ mb: 2 }}
        >
          {canUpload ? (
            <Tab value="upload" icon={<Upload size={16} />} iconPosition="start" label="آپلود لوکال" />
          ) : null}
          {allowExternal ? (
            <Tab value="url" icon={<Link2 size={16} />} iconPosition="start" label="لینک تصویر (URL)" />
          ) : null}
          {hasLibrary ? (
            <Tab value="library" icon={<Images size={16} />} iconPosition="start" label="کتابخانهٔ تصاویر" />
          ) : null}
        </Tabs>

        {error ? (
          <Alert severity="error" sx={{ mb: 1.5 }}>
            {error}
          </Alert>
        ) : null}

        {tab === 'upload' && canUpload ? (
          <Box
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFileUpload(e.dataTransfer.files?.[0]);
            }}
            sx={{
              p: 3,
              mb: 2,
              borderRadius: 2,
              border: '2px dashed',
              borderColor: 'divider',
              bgcolor: 'background.default',
              textAlign: 'center',
            }}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => {
                void handleFileUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
              فایل تصویر را اینجا بکشید و رها کنید یا از سیستم انتخاب نمایید (JPEG / PNG / WebP تا ۸ مگابایت)
            </Typography>
            <Button
              variant="contained"
              disabled={uploading}
              startIcon={uploading ? <CircularProgress size={16} /> : <Upload size={16} />}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? 'در حال بررسی و آپلود تصویر...' : 'انتخاب فایل از سیستم'}
            </Button>
          </Box>
        ) : null}

        {tab === 'url' ? (
          <Stack spacing={1.25} sx={{ mb: 2 }}>
            <TextField
              fullWidth
              size="small"
              label="نشانی مستقیم تصویر (HTTPS)"
              value={src}
              slotProps={{
                htmlInput: { dir: 'ltr', placeholder: 'https://example.com/banner.webp' },
              }}
              helperText="نشانی باید با https:// شروع شود و بدون نام‌کاربری/رمز یا fragment (#) باشد."
              onChange={(e) => {
                setSrc(e.target.value);
                setError('');
              }}
            />
          </Stack>
        ) : null}

        {tab === 'library' && hasLibrary ? (
          <Stack spacing={1.5} sx={{ mb: 2 }}>
            {mediaAdapter?.renderLibraryPicker ? (
              <>
                <Button
                  variant="outlined"
                  startIcon={<Images size={16} />}
                  onClick={() => setLibraryOpen((v) => !v)}
                >
                  {libraryOpen ? 'بستن کتابخانهٔ آپلودها' : 'باز کردن کتابخانهٔ آپلودها'}
                </Button>
                {libraryOpen ? (
                  <Box
                    sx={{
                      maxHeight: 240,
                      overflowY: 'auto',
                      p: 1,
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 2,
                    }}
                  >
                    {mediaAdapter.renderLibraryPicker({
                      selectedUrl: src,
                      onSelect: (url) => {
                        setSrc(url);
                        setLibraryOpen(false);
                        setError('');
                      },
                      onClose: () => setLibraryOpen(false),
                    })}
                  </Box>
                ) : null}
              </>
            ) : null}

            {mediaAdapter?.builtinGallery?.length ? (
              <>
                <Typography variant="caption" color="text.secondary">
                  تصاویر آماده:
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    gap: 0.75,
                  }}
                >
                  {mediaAdapter.builtinGallery.map((item) => (
                    <Box
                      key={item.url}
                      component="button"
                      type="button"
                      onClick={() => {
                        setSrc(item.url);
                        if (!alt.trim()) setAlt(item.label);
                        setError('');
                      }}
                      sx={{
                        p: 0.75,
                        borderRadius: 1.5,
                        border: '1px solid',
                        borderColor: src === item.url ? 'primary.main' : 'divider',
                        bgcolor: src === item.url ? 'action.selected' : 'background.default',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 0.4,
                      }}
                    >
                      <img
                        src={resolveSrc(item.url)}
                        alt={item.label}
                        style={{ width: 40, height: 40, objectFit: 'contain' }}
                      />
                      <Typography variant="caption" noWrap sx={{ maxWidth: '100%' }}>
                        {item.label}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </>
            ) : null}
          </Stack>
        ) : null}

        {validPreview ? (
          <Box
            sx={{
              mb: 2,
              p: 1.25,
              borderRadius: 2,
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.default',
              textAlign: 'center',
            }}
          >
            <img
              src={resolveSrc(src.trim())}
              alt={alt || 'پیش‌نمایش تصویر'}
              style={{
                maxHeight: 180,
                maxWidth: '100%',
                objectFit: 'contain',
                borderRadius: rounded ? 12 : 0,
              }}
            />
          </Box>
        ) : null}

        <Stack spacing={1.5}>
          <TextField
            size="small"
            fullWidth
            label="توضیح جایگزین تصویر (Alt — مهم برای سئو و دسترس‌پذیری)"
            value={alt}
            slotProps={{ htmlInput: { maxLength: 240 } }}
            onChange={(e) => setAlt(e.target.value)}
          />
          <TextField
            size="small"
            fullWidth
            label="زیرنویس تصویر (اختیاری)"
            value={caption}
            slotProps={{ htmlInput: { maxLength: 300 } }}
            onChange={(e) => setCaption(e.target.value)}
          />

          <Stack
            direction="row"
            spacing={1.5}
            sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
          >
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.4 }}>
                عرض اولیه (پس از درج با موس قابل ریسایز است):
              </Typography>
              <ToggleButtonGroup
                size="small"
                exclusive
                value={width}
                onChange={(_, v) => {
                  if (v) setWidth(v);
                }}
              >
                {(['25%', '50%', '75%', '100%'] as const).map((w) => (
                  <ToggleButton key={w} value={w} sx={{ px: 1, py: 0.25, fontSize: '0.75rem' }}>
                    {w}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>

            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.4 }}>
                چیدمان:
              </Typography>
              <ToggleButtonGroup
                size="small"
                exclusive
                value={align}
                onChange={(_, v) => {
                  if (v) setAlign(v);
                }}
              >
                <ToggleButton value="start" sx={{ px: 1, py: 0.25, fontSize: '0.75rem' }}>
                  ابتدا
                </ToggleButton>
                <ToggleButton value="center" sx={{ px: 1, py: 0.25, fontSize: '0.75rem' }}>
                  وسط
                </ToggleButton>
                <ToggleButton value="end" sx={{ px: 1, py: 0.25, fontSize: '0.75rem' }}>
                  انتها
                </ToggleButton>
              </ToggleButtonGroup>
            </Box>
          </Stack>

          <FormControlLabel
            control={<Checkbox checked={rounded} onChange={(e) => setRounded(e.target.checked)} />}
            label="گوشه‌های گرد برای تصویر"
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={resetAndClose} disabled={uploading}>
          انصراف
        </Button>
        <Button variant="contained" onClick={submit} disabled={!validPreview || uploading}>
          درج تصویر
        </Button>
      </DialogActions>
    </Dialog>
  );
}
