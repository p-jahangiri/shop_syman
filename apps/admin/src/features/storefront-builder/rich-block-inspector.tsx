import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Plus } from 'lucide-react';
import { formatJalaliTehran } from '@sayman/web-shared/lib/content/home-blocks-contract.ts';
import type { HomeBlock, TrustBadgeItem } from '@sayman/web-shared/lib/shared/types.ts';
import { BuilderImagePicker } from './builder-image-picker';

function isoToLocalInput(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function localInputToIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

export function RichBlockInspector({
  block,
  onUpdate,
}: {
  block: HomeBlock;
  onUpdate: (patch: Partial<HomeBlock>) => void;
}) {
  if (block.kind === 'hero_slider') {
    const slides = block.slides ?? [];
    return (
      <Stack spacing={1} sx={{ pt: 1 }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            اسلایدها ({slides.length}/8)
          </Typography>
          <Button
            size="small"
            startIcon={<Plus size={14} />}
            disabled={slides.length >= 8}
            onClick={() =>
              onUpdate({
                slides: [
                  ...slides,
                  {
                    eyebrow: 'کمپین جدید',
                    title: 'عنوان اسلاید جدید',
                    description: '',
                    action: 'مشاهده',
                    href: '/catalog',
                    image: '/products/phone-titanium.svg',
                  },
                ],
              })
            }
          >
            افزودن اسلاید
          </Button>
        </Stack>
        {slides.map((slide, idx) => (
          <Box
            key={idx}
            sx={{ p: 1, borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}
          >
            <Stack spacing={1}>
              <TextField
                size="small"
                label="عنوان اسلاید"
                value={slide.title}
                onChange={(e) => {
                  const next = [...slides];
                  next[idx] = { ...slide, title: e.target.value };
                  onUpdate({ slides: next });
                }}
              />
              <TextField
                size="small"
                label="توضیح"
                value={slide.description ?? ''}
                onChange={(e) => {
                  const next = [...slides];
                  next[idx] = { ...slide, description: e.target.value || undefined };
                  onUpdate({ slides: next });
                }}
              />
              <BuilderImagePicker
                label="تصویر اسلاید"
                value={slide.image}
                onChange={(nextUrl) => {
                  const next = [...slides];
                  next[idx] = { ...slide, image: nextUrl };
                  onUpdate({ slides: next });
                }}
              />
              <TextField
                size="small"
                label="لینک دکمه"
                value={slide.href ?? ''}
                slotProps={{ htmlInput: { dir: 'ltr' } }}
                onChange={(e) => {
                  const next = [...slides];
                  next[idx] = { ...slide, href: e.target.value || undefined };
                  onUpdate({ slides: next });
                }}
              />
              <Button
                size="small"
                color="error"
                onClick={() => onUpdate({ slides: slides.filter((_, i) => i !== idx) })}
              >
                حذف اسلاید
              </Button>
            </Stack>
          </Box>
        ))}
      </Stack>
    );
  }

  if (block.kind === 'flash_sale') {
    const localValue = isoToLocalInput(block.endsAt);
    return (
      <TextField
        size="small"
        type="datetime-local"
        label="زمان پایان شمارش معکوس (زمان محلی)"
        value={localValue}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { dir: 'ltr' } }}
        helperText={
          block.endsAt
            ? `معادل شمسی (تهران): ${formatJalaliTehran(block.endsAt)}`
            : 'تاریخ به زمان محلی دستگاه شما انتخاب و به UTC ذخیره می‌شود.'
        }
        onChange={(e) => {
          onUpdate({ endsAt: localInputToIso(e.target.value) });
        }}
      />
    );
  }

  if (block.kind === 'split_feature') {
    return (
      <Stack spacing={1.25}>
        <BuilderImagePicker
          label="تصویر بخش معرفی"
          value={block.image}
          onChange={(nextUrl) => onUpdate({ image: nextUrl })}
        />
        <FormControl size="small" fullWidth>
          <InputLabel>جهت قرارگیری تصویر</InputLabel>
          <Select
            label="جهت قرارگیری تصویر"
            value={block.imageSide ?? 'end'}
            onChange={(e) => onUpdate({ imageSide: e.target.value as 'start' | 'end' })}
          >
            <MenuItem value="end">سمت چپ (پیش‌فرض)</MenuItem>
            <MenuItem value="start">سمت راست</MenuItem>
          </Select>
        </FormControl>
      </Stack>
    );
  }

  if (block.kind === 'trust_badges') {
    const badges = block.badges ?? [];
    return (
      <Stack spacing={1} sx={{ pt: 1 }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            نشان‌های اعتماد ({badges.length}/6)
          </Typography>
          <Button
            size="small"
            startIcon={<Plus size={14} />}
            disabled={badges.length >= 6}
            onClick={() =>
              onUpdate({
                badges: [
                  ...badges,
                  { icon: 'shield', title: 'مزیت جدید', description: 'توضیح کوتاه' },
                ],
              })
            }
          >
            افزودن نشان
          </Button>
        </Stack>
        {badges.map((badge, idx) => (
          <Box
            key={idx}
            sx={{ p: 1, borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}
          >
            <Stack spacing={1}>
              <FormControl size="small" fullWidth>
                <InputLabel>آیکون</InputLabel>
                <Select
                  label="آیکون"
                  value={badge.icon}
                  onChange={(e) => {
                    const next = [...badges];
                    next[idx] = { ...badge, icon: e.target.value as TrustBadgeItem['icon'] };
                    onUpdate({ badges: next });
                  }}
                >
                  <MenuItem value="shield">ضمانت (Shield)</MenuItem>
                  <MenuItem value="truck">ارسال (Truck)</MenuItem>
                  <MenuItem value="credit">پرداخت/چکی (Credit)</MenuItem>
                  <MenuItem value="headset">پشتیبانی (Headset)</MenuItem>
                  <MenuItem value="sparkles">ویژه (Sparkles)</MenuItem>
                  <MenuItem value="award">کیفیت (Award)</MenuItem>
                </Select>
              </FormControl>
              <TextField
                size="small"
                label="عنوان"
                value={badge.title}
                onChange={(e) => {
                  const next = [...badges];
                  next[idx] = { ...badge, title: e.target.value };
                  onUpdate({ badges: next });
                }}
              />
              <TextField
                size="small"
                label="توضیح"
                value={badge.description ?? ''}
                onChange={(e) => {
                  const next = [...badges];
                  next[idx] = { ...badge, description: e.target.value || undefined };
                  onUpdate({ badges: next });
                }}
              />
              <Button
                size="small"
                color="error"
                onClick={() => onUpdate({ badges: badges.filter((_, i) => i !== idx) })}
              >
                حذف
              </Button>
            </Stack>
          </Box>
        ))}
      </Stack>
    );
  }

  if (block.kind === 'faq_block') {
    const faqs = block.faqs ?? [];
    return (
      <Stack spacing={1} sx={{ pt: 1 }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            سؤالات ({faqs.length}/12)
          </Typography>
          <Button
            size="small"
            startIcon={<Plus size={14} />}
            disabled={faqs.length >= 12}
            onClick={() =>
              onUpdate({
                faqs: [...faqs, { question: 'سؤال جدید؟', answer: 'پاسخ کامل در اینجا.' }],
              })
            }
          >
            افزودن سؤال
          </Button>
        </Stack>
        {faqs.map((faq, idx) => (
          <Box
            key={idx}
            sx={{ p: 1, borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}
          >
            <Stack spacing={1}>
              <TextField
                size="small"
                label="پرسش"
                value={faq.question}
                onChange={(e) => {
                  const next = [...faqs];
                  next[idx] = { ...faq, question: e.target.value };
                  onUpdate({ faqs: next });
                }}
              />
              <TextField
                size="small"
                label="پاسخ"
                multiline
                minRows={2}
                value={faq.answer}
                onChange={(e) => {
                  const next = [...faqs];
                  next[idx] = { ...faq, answer: e.target.value };
                  onUpdate({ faqs: next });
                }}
              />
              <Button
                size="small"
                color="error"
                onClick={() => onUpdate({ faqs: faqs.filter((_, i) => i !== idx) })}
              >
                حذف
              </Button>
            </Stack>
          </Box>
        ))}
      </Stack>
    );
  }

  return null;
}
