import { useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Popover from '@mui/material/Popover';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

interface EmojiSkin {
  native: string;
}

interface EmojiEntry {
  id: string;
  name: string;
  keywords?: string[];
  skins: EmojiSkin[];
}

interface EmojiCategory {
  id: string;
  emojis: string[];
}

interface EmojiDataset {
  categories: EmojiCategory[];
  emojis: Record<string, EmojiEntry>;
}

const CATEGORY_META: Record<string, { icon: string; labelFa: string; labelEn: string }> = {
  recent: { icon: '🕘', labelFa: 'اخیر', labelEn: 'Recent' },
  people: { icon: '😀', labelFa: 'چهره‌ها', labelEn: 'Smileys' },
  nature: { icon: '🌿', labelFa: 'طبیعت', labelEn: 'Nature' },
  foods: { icon: '🍕', labelFa: 'خوراکی', labelEn: 'Food' },
  activity: { icon: '⚽', labelFa: 'فعالیت', labelEn: 'Activity' },
  places: { icon: '✈️', labelFa: 'سفر', labelEn: 'Travel' },
  objects: { icon: '📱', labelFa: 'اشیا', labelEn: 'Objects' },
  symbols: { icon: '✨', labelFa: 'نمادها', labelEn: 'Symbols' },
  flags: { icon: '🏳️', labelFa: 'پرچم‌ها', labelEn: 'Flags' },
};

const PERSIAN_SEARCH_MAP: Record<string, string[]> = {
  خنده: ['smile', 'grin', 'laugh', 'joy'],
  لبخند: ['smile', 'blush', 'happy'],
  قلب: ['heart', 'love'],
  عشق: ['heart', 'love', 'kiss'],
  آتش: ['fire', 'flame', 'hot'],
  داغ: ['fire', 'hot'],
  ستاره: ['star', 'sparkles'],
  تیک: ['check', 'white_check_mark', 'heavy_check_mark'],
  تایید: ['check', 'ok', 'thumbsup'],
  لایک: ['thumbsup', '+1', 'clap'],
  گوشی: ['phone', 'iphone', 'mobile', 'calling'],
  موبایل: ['phone', 'iphone', 'mobile'],
  هدیه: ['gift', 'present'],
  تخفیف: ['percent', 'label', 'money', 'fire', 'sparkles'],
  پول: ['money', 'dollar', 'credit_card', 'gem'],
  جشن: ['tada', 'party', 'confetti', 'balloon'],
  هشدار: ['warning', 'exclamation', 'alert'],
  نکته: ['bulb', 'memo', 'pin', 'pushpin'],
  ارسال: ['truck', 'package', 'rocket', 'zap'],
  سریع: ['zap', 'rocket', 'dash'],
  باتری: ['battery', 'electric_plug'],
  ساعت: ['clock', 'hourglass', 'stopwatch', 'alarm'],
  ایران: ['flag-ir', 'iran'],
  تاج: ['crown'],
  الماس: ['gem', 'diamond'],
  قفل: ['lock', 'shield'],
  امن: ['shield', 'lock'],
};

const SKIN_TONES = [
  { index: 0, swatch: '#ffd225', label: 'پیش‌فرض' },
  { index: 1, swatch: '#fadcbf', label: 'روشن' },
  { index: 2, swatch: '#e0bb95', label: 'گندمی روشن' },
  { index: 3, swatch: '#bf8f68', label: 'گندمی' },
  { index: 4, swatch: '#9b643d', label: 'برنزه' },
  { index: 5, swatch: '#594539', label: 'تیره' },
];

const RECENT_STORAGE_KEY = 'sayman:rt-recent-emojis';
const DEFAULT_RECENT = ['✨', '🔥', '✅', '📱', '🎉', '💡', '⚡', '❤️', '👍', '🎁', '🛡️', '🚀'];

let cachedDataset: EmojiDataset | null = null;
let loadingPromise: Promise<EmojiDataset> | null = null;

function loadEmojiData(): Promise<EmojiDataset> {
  if (cachedDataset) return Promise.resolve(cachedDataset);
  if (!loadingPromise) {
    loadingPromise = import('@emoji-mart/data').then((mod) => {
      const data = (mod.default ?? mod) as unknown as EmojiDataset;
      cachedDataset = data;
      return data;
    });
  }
  return loadingPromise;
}

function readRecentEmojis(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return DEFAULT_RECENT;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((x) => typeof x === 'string')) {
      return parsed.slice(0, 24);
    }
  } catch {
    // Ignore storage unavailability
  }
  return DEFAULT_RECENT;
}

function saveRecentEmoji(native: string, prev: string[]): string[] {
  const next = [native, ...prev.filter((item) => item !== native)].slice(0, 24);
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage unavailability
  }
  return next;
}

export function EmojiPopover({
  anchorEl,
  onClose,
  onSelect,
  locale = 'fa',
}: {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  onSelect: (emoji: string, meta?: { label?: string; sizePx?: number; resizable?: boolean }) => void;
  locale?: 'fa' | 'en';
}) {
  const open = Boolean(anchorEl);
  const [dataset, setDataset] = useState<EmojiDataset | null>(cachedDataset);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('people');
  const [skinTone, setSkinTone] = useState(0);
  const [sizePx, setSizePx] = useState<number>(32);
  const [recent, setRecent] = useState<string[]>(() => readRecentEmojis());

  useEffect(() => {
    if (!open || dataset) return;
    let alive = true;
    void loadEmojiData().then((data) => {
      if (alive) setDataset(data);
    });
    return () => {
      alive = false;
    };
  }, [open, dataset]);

  const categories = useMemo(() => {
    if (!dataset) return [];
    return [
      { id: 'recent', emojis: [] as string[] },
      ...dataset.categories.filter((c) => c.id in CATEGORY_META),
    ];
  }, [dataset]);

  const visibleEmojis = useMemo(() => {
    if (!dataset) return [];
    const q = query.trim().toLowerCase();
    if (q) {
      const mappedTerms = Object.entries(PERSIAN_SEARCH_MAP)
        .filter(([fa]) => fa.includes(q) || q.includes(fa))
        .flatMap(([, en]) => en);
      const terms = [q, ...mappedTerms];
      const matches: EmojiEntry[] = [];
      for (const entry of Object.values(dataset.emojis)) {
        const hay = `${entry.id} ${entry.name.toLowerCase()} ${(entry.keywords ?? []).join(' ').toLowerCase()}`;
        if (terms.some((term) => hay.includes(term))) {
          matches.push(entry);
          if (matches.length >= 96) break;
        }
      }
      return matches.map((entry) => ({
        key: entry.id,
        label: entry.name,
        native: (entry.skins[skinTone] ?? entry.skins[0])?.native ?? '',
      }));
    }

    if (activeCategory === 'recent') {
      return recent.map((native, idx) => ({
        key: `recent-${idx}`,
        label: native,
        native,
      }));
    }

    const cat = dataset.categories.find((c) => c.id === activeCategory);
    if (!cat) return [];
    return cat.emojis
      .map((id) => dataset.emojis[id])
      .filter((entry): entry is EmojiEntry => Boolean(entry && entry.skins.length > 0))
      .map((entry) => ({
        key: entry.id,
        label: entry.name,
        native: (entry.skins[skinTone] ?? entry.skins[0])?.native ?? '',
      }));
  }, [dataset, query, activeCategory, skinTone, recent]);

  function pick(native: string, label?: string) {
    if (!native) return;
    setRecent((prev) => saveRecentEmoji(native, prev));
    onSelect(native, { label, sizePx, resizable: true });
    onClose();
  }

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      transformOrigin={{ vertical: 'top', horizontal: 'center' }}
      slotProps={{ paper: { sx: { width: 344, maxWidth: '94vw', borderRadius: 2.5, overflow: 'hidden' } } }}
    >
      <Box sx={{ p: 1.25 }}>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 1 }}>
          <TextField
            size="small"
            fullWidth
            autoFocus
            placeholder={
              locale === 'fa' ? 'جست‌وجوی ایموجی (مثلاً آتش، قلب، fire)...' : 'Search emoji...'
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </Stack>

        {!query ? (
          <Stack
            direction="row"
            spacing={0.25}
            sx={{
              overflowX: 'auto',
              pb: 0.75,
              mb: 0.75,
              borderBottom: '1px solid',
              borderColor: 'divider',
            }}
          >
            {categories.map((cat) => {
              const meta = CATEGORY_META[cat.id];
              if (!meta) return null;
              const active = activeCategory === cat.id;
              return (
                <Tooltip key={cat.id} title={locale === 'fa' ? meta.labelFa : meta.labelEn}>
                  <Button
                    size="small"
                    variant={active ? 'contained' : 'text'}
                    onClick={() => setActiveCategory(cat.id)}
                    sx={{ minWidth: 32, px: 0.5, py: 0.35, fontSize: '1rem', lineHeight: 1 }}
                  >
                    {meta.icon}
                  </Button>
                </Tooltip>
              );
            })}
          </Stack>
        ) : null}

        {!dataset ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
            <CircularProgress size={24} />
          </Box>
        ) : visibleEmojis.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
            {locale === 'fa' ? 'ایموجی مطابقی پیدا نشد.' : 'No matching emojis.'}
          </Typography>
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
              gap: 0.35,
              maxHeight: 240,
              overflowY: 'auto',
              pe: 0.25,
            }}
          >
            {visibleEmojis.map((item) => (
              <Tooltip key={item.key} title={item.label} enterDelay={400}>
                <Box
                  component="button"
                  type="button"
                  onClick={() => pick(item.native, item.label)}
                  sx={{
                    border: 'none',
                    bgcolor: 'transparent',
                    borderRadius: 1.25,
                    p: 0.45,
                    fontSize: '1.35rem',
                    lineHeight: 1.1,
                    cursor: 'pointer',
                    transition: 'transform 100ms ease, background-color 100ms ease',
                    '&:hover': {
                      bgcolor: 'action.hover',
                      transform: 'scale(1.16)',
                    },
                  }}
                >
                  {item.native}
                </Box>
              </Tooltip>
            ))}
          </Box>
        )}

        <Stack
          direction="row"
          spacing={0.5}
          sx={{
            mt: 1,
            pt: 0.75,
            borderTop: '1px solid',
            borderColor: 'divider',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 0.5,
          }}
        >
          <Stack direction="row" spacing={0.35} sx={{ alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary">
              {locale === 'fa' ? 'سایز:' : 'Size:'}
            </Typography>
            {[24, 32, 48, 64].map((sz) => (
              <Button
                key={sz}
                size="small"
                variant={sizePx === sz ? 'contained' : 'text'}
                onClick={() => setSizePx(sz)}
                sx={{ minWidth: 26, px: 0.45, py: 0.1, fontSize: '0.7rem' }}
              >
                {sz}
              </Button>
            ))}
          </Stack>
          <Stack direction="row" spacing={0.4} sx={{ alignItems: 'center' }}>
            {SKIN_TONES.map((tone) => (
              <Tooltip key={tone.index} title={tone.label}>
                <Box
                  component="button"
                  type="button"
                  aria-label={tone.label}
                  onClick={() => setSkinTone(tone.index)}
                  sx={{
                    width: 16,
                    height: 16,
                    borderRadius: '50%',
                    bgcolor: tone.swatch,
                    border: '2px solid',
                    borderColor: skinTone === tone.index ? 'primary.main' : 'divider',
                    cursor: 'pointer',
                    p: 0,
                  }}
                />
              </Tooltip>
            ))}
          </Stack>
        </Stack>
      </Box>
    </Popover>
  );
}
