import { useEffect, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Popover from '@mui/material/Popover';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { Upload } from 'lucide-react';
import {
  BUILTIN_STICKER_PACKS,
  type RichTextStickerItem,
  type RichTextStickerPack,
} from '@sayman/web-shared/lib/content/rich-text-assets.ts';
import { isPublicImageUrl } from '@sayman/web-shared/lib/media/public-image-url.ts';
import { BuiltinStickerBadge } from '@sayman/web-shared/components/content/rich-text-stickers';
import type { RichStickerAttributes } from '../extensions/rich-sticker';
import type { RichTextMediaAdapter, RichTextUploadCapabilities } from '../rich-text-types';

const DEFAULT_MAX_BYTES = 8 * 1024 * 1024;
const DEFAULT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function StickerPopover({
  anchorEl,
  onClose,
  onInsert,
  extraPacks,
  locale = 'fa',
  allowExternal = true,
  mediaAdapter,
  onUploadBusy,
}: {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  onInsert: (attrs: RichStickerAttributes, inline: boolean) => void;
  extraPacks?: readonly RichTextStickerPack[];
  locale?: 'fa' | 'en';
  allowExternal?: boolean;
  mediaAdapter?: RichTextMediaAdapter;
  onUploadBusy?: (busy: boolean) => void;
}) {
  const open = Boolean(anchorEl);
  const [tab, setTab] = useState<'packs' | 'custom'>('packs');
  const [activePack, setActivePack] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [size, setSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [inline, setInline] = useState(false);
  const [customText, setCustomText] = useState('');

  const [customUrl, setCustomUrl] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [caps, setCaps] = useState<RichTextUploadCapabilities | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const canUpload = Boolean(mediaAdapter?.uploadImage);
  const resolveSrc = mediaAdapter?.resolveImageSrc ?? ((v: string) => v);
  const validateUrl = (url: string) =>
    mediaAdapter?.validateImageUrl
      ? mediaAdapter.validateImageUrl(url, allowExternal)
      : isPublicImageUrl(url) && (allowExternal || !url.startsWith('https://'));

  useEffect(() => {
    if (!open || tab !== 'custom' || !mediaAdapter?.getUploadCapabilities) return;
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
  }, [open, tab, mediaAdapter]);

  const allPacks = useMemo(
    () => [...BUILTIN_STICKER_PACKS, ...(extraPacks ?? [])],
    [extraPacks],
  );

  const items = useMemo<RichTextStickerItem[]>(() => {
    const q = search.trim().toLowerCase();
    const list =
      activePack === 'all'
        ? allPacks.flatMap((p) => p.items)
        : (allPacks.find((p) => p.id === activePack)?.items ?? []);
    if (!q) return [...list];
    return list.filter(
      (item) =>
        item.labelFa.toLowerCase().includes(q) ||
        item.labelEn.toLowerCase().includes(q) ||
        item.badgeTextFa.toLowerCase().includes(q) ||
        item.badgeTextEn.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.toLowerCase().includes(q)),
    );
  }, [allPacks, activePack, search]);

  async function handleUploadSticker(file: File | undefined) {
    if (!file || !mediaAdapter?.uploadImage) return;
    setUploadError('');
    if (caps && !caps.configured) {
      setUploadError('سرویس آپلود رسانه آماده نیست؛ می‌توانید لینک HTTPS استیکر را وارد کنید.');
      return;
    }
    const allowedTypes = caps?.contentTypes ?? DEFAULT_MIME_TYPES;
    const maxBytes = caps?.maxBytes ?? DEFAULT_MAX_BYTES;
    if (!allowedTypes.some((t) => t === file.type) || file.size === 0 || file.size > maxBytes) {
      setUploadError('فایل PNG، WebP یا JPEG معتبر (حداکثر ۸ مگابایت) انتخاب کنید.');
      return;
    }
    setUploading(true);
    onUploadBusy?.(true);
    try {
      const url = await mediaAdapter.uploadImage(file);
      setCustomUrl(url);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : 'آپلود استیکر ناموفق بود.');
    } finally {
      setUploading(false);
      onUploadBusy?.(false);
    }
  }

  function insertBuiltin(item: RichTextStickerItem) {
    if (item.customSrc) {
      onInsert(
        {
          src: item.customSrc,
          label: customText.trim() || (locale === 'fa' ? item.labelFa : item.labelEn),
          size,
          align: 'center',
        },
        inline,
      );
    } else {
      onInsert(
        {
          stickerId: item.id,
          label: customText.trim() || null,
          size,
          align: 'center',
        },
        inline,
      );
    }
    onClose();
  }

  function insertCustom() {
    const trimmed = customUrl.trim();
    if (!trimmed || !validateUrl(trimmed)) {
      setUploadError('نشانی استیکر معتبر نیست (آپلود لوکال یا لینک HTTPS معتبر وارد کنید).');
      return;
    }
    onInsert(
      {
        src: trimmed,
        label: customLabel.trim() || (locale === 'fa' ? 'استیکر اختصاصی' : 'Custom sticker'),
        size,
        align: 'center',
      },
      inline,
    );
    setCustomUrl('');
    setCustomLabel('');
    setUploadError('');
    onClose();
  }

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      transformOrigin={{ vertical: 'top', horizontal: 'center' }}
      slotProps={{ paper: { sx: { width: 390, maxWidth: '94vw', borderRadius: 2.5 } } }}
    >
      <Box sx={{ p: 1.5 }}>
        <Tabs
          value={tab}
          onChange={(_, next) => setTab(next)}
          variant="fullWidth"
          sx={{ minHeight: 36, mb: 1.25 }}
        >
          <Tab value="packs" label="پک استیکرهای آماده" sx={{ minHeight: 36, py: 0.5 }} />
          <Tab value="custom" label="استیکر اختصاصی / آپلود" sx={{ minHeight: 36, py: 0.5 }} />
        </Tabs>

        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1.25, flexWrap: 'wrap' }}
        >
          <ToggleButtonGroup
            size="small"
            exclusive
            value={inline ? 'inline' : 'block'}
            onChange={(_, v) => {
              if (v) setInline(v === 'inline');
            }}
          >
            <ToggleButton value="block" sx={{ px: 1, py: 0.25, fontSize: '0.75rem' }}>
              بلوک مستقل
            </ToggleButton>
            <ToggleButton value="inline" sx={{ px: 1, py: 0.25, fontSize: '0.75rem' }}>
              درون متن
            </ToggleButton>
          </ToggleButtonGroup>

          <ToggleButtonGroup
            size="small"
            exclusive
            value={size}
            onChange={(_, v) => {
              if (v) setSize(v);
            }}
          >
            <ToggleButton value="sm" sx={{ px: 0.9, py: 0.25, fontSize: '0.75rem' }}>
              کوچک
            </ToggleButton>
            <ToggleButton value="md" sx={{ px: 0.9, py: 0.25, fontSize: '0.75rem' }}>
              متوسط
            </ToggleButton>
            <ToggleButton value="lg" sx={{ px: 0.9, py: 0.25, fontSize: '0.75rem' }}>
              بزرگ
            </ToggleButton>
          </ToggleButtonGroup>
        </Stack>

        {tab === 'packs' ? (
          <>
            <Stack spacing={0.75} sx={{ mb: 1 }}>
              <TextField
                size="small"
                fullWidth
                placeholder="جست‌وجوی استیکر (مثلاً تخفیف، ارسال، گارانتی)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <TextField
                size="small"
                fullWidth
                placeholder="متن دلخواه روی استیکر (اختیاری؛ پس از درج با موس ریسایز می‌شود)"
                value={customText}
                slotProps={{ htmlInput: { maxLength: 60 } }}
                onChange={(e) => setCustomText(e.target.value)}
              />
            </Stack>

            <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5, mb: 1 }}>
              <Chip
                size="small"
                label="همه"
                color={activePack === 'all' ? 'primary' : 'default'}
                onClick={() => setActivePack('all')}
              />
              {allPacks.map((pack) => (
                <Chip
                  key={pack.id}
                  size="small"
                  label={locale === 'fa' ? pack.labelFa : pack.labelEn}
                  color={activePack === pack.id ? 'primary' : 'default'}
                  onClick={() => setActivePack(pack.id)}
                />
              ))}
            </Stack>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 0.75,
                maxHeight: 245,
                overflowY: 'auto',
                p: 0.25,
              }}
            >
              {items.map((item) => (
                <Box
                  key={item.id}
                  component="button"
                  type="button"
                  onClick={() => insertBuiltin(item)}
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 0.4,
                    p: 1,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'background.default',
                    cursor: 'pointer',
                    transition: 'transform 120ms ease, border-color 120ms ease',
                    '&:hover': {
                      borderColor: 'primary.main',
                      transform: 'translateY(-1px)',
                    },
                  }}
                >
                  {item.customSrc ? (
                    <img
                      src={resolveSrc(item.customSrc)}
                      alt={locale === 'fa' ? item.labelFa : item.labelEn}
                      style={{ height: 42, objectFit: 'contain' }}
                    />
                  ) : (
                    <BuiltinStickerBadge
                      stickerId={item.id}
                      locale={locale}
                      size="sm"
                      customLabel={customText.trim() || undefined}
                    />
                  )}
                  <Typography variant="caption" color="text.secondary">
                    {locale === 'fa' ? item.labelFa : item.labelEn}
                  </Typography>
                </Box>
              ))}
            </Box>
          </>
        ) : (
          <Stack spacing={1.25}>
            {uploadError ? <Alert severity="error">{uploadError}</Alert> : null}

            {canUpload ? (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    void handleUploadSticker(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />

                <Button
                  variant="outlined"
                  fullWidth
                  disabled={uploading}
                  startIcon={uploading ? <CircularProgress size={15} /> : <Upload size={15} />}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploading ? 'در حال آپلود استیکر...' : 'آپلود استیکر از سیستم (PNG / WebP)'}
                </Button>
              </>
            ) : null}

            {allowExternal ? (
              <TextField
                size="small"
                fullWidth
                label="لینک تصویر استیکر (HTTPS)"
                value={customUrl}
                slotProps={{ htmlInput: { dir: 'ltr', placeholder: 'https://example.com/sticker.webp' } }}
                onChange={(e) => {
                  setCustomUrl(e.target.value);
                  setUploadError('');
                }}
              />
            ) : null}

            <TextField
              size="small"
              fullWidth
              label="عنوان توضیحی استیکر (Alt)"
              value={customLabel}
              slotProps={{ htmlInput: { maxLength: 120 } }}
              onChange={(e) => setCustomLabel(e.target.value)}
            />

            {customUrl && validateUrl(customUrl.trim()) ? (
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'center',
                  p: 1,
                  borderRadius: 2,
                  border: '1px dashed',
                  borderColor: 'divider',
                  bgcolor: 'background.default',
                }}
              >
                <img
                  src={resolveSrc(customUrl.trim())}
                  alt={customLabel || 'پیش‌نمایش استیکر'}
                  style={{ maxHeight: 72, objectFit: 'contain' }}
                />
              </Box>
            ) : null}

            <Button
              variant="contained"
              disabled={!customUrl.trim() || uploading}
              onClick={insertCustom}
            >
              درج استیکر اختصاصی
            </Button>
          </Stack>
        )}
      </Box>
    </Popover>
  );
}
