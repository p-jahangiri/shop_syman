import { useCallback, useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Divider from '@mui/material/Divider';
import FormControl from '@mui/material/FormControl';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  GripVertical,
  Layers,
  Monitor,
  Moon,
  Plus,
  Redo2,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  cmsPageContentSchema,
  plainTextToRichTextDoc,
  type CmsPageBlock,
  type CmsPageContent,
} from '@sayman/web-shared/lib/content/cms-page-contract.ts';
import { CmsPageView } from '@sayman/web-shared/components/content/cms-page-view';
import { cmsPagePreview } from '../content/cms-image-model';
import { BuilderImagePicker } from './builder-image-picker';
import { RichTextEditor, saymanMediaAdapter } from '../../components/rich-text';
import '@sayman/web-shared/components/content/cms-page.css';

type CmsPageLanguage = CmsPageContent['fa'];
const cmsPageLanguageSchema = cmsPageContentSchema.shape.fa;

const uuid = () => crypto.randomUUID().replaceAll('-', '');
const MAX_CMS_BLOCKS = 20;

const CMS_BLOCK_LABELS: Record<CmsPageBlock['kind'], string> = {
  RichText: 'بلوک متن پیشرفته (ادیتور)',
  Text: 'بلوک متن ساده',
  Callout: 'جعبهٔ نکتهٔ برجسته',
  Image: 'بلوک تصویر',
  Links: 'فهرست پیوندها و دکمه‌ها',
};

const VIEWPORT_WIDTHS = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
} as const;

export const CMS_PAGE_PRESETS: Array<{
  id: string;
  label: string;
  description: string;
  build: (locale: 'fa' | 'en') => CmsPageLanguage;
}> = [
  {
    id: 'campaign-landing',
    label: 'صفحهٔ فرود کمپین فروش',
    description: 'معرفی جشنواره، مزایای کلیدی و لینک مستقیم به کاتالوگ',
    build: (locale) =>
      locale === 'fa'
        ? {
            title: 'جشنوارهٔ فروش ویژهٔ سایمان',
            description:
              'منتخب گوشی‌ها، لپ‌تاپ‌ها و لوازم جانبی با گارانتی معتبر و شرایط خرید شفاف.',
            blocks: [
              {
                id: uuid(),
                kind: 'Callout',
                visibility: 'All',
                heading: 'تخفیف‌های محدود این هفته',
                text: 'ارسال سریع، ضمانت اصالت کالا و امکان بررسی تخصصی پیش از خرید برای تمام کالاهای منتخب.',
              },
              {
                id: uuid(),
                kind: 'Text',
                visibility: 'All',
                heading: 'چرا از این جشنواره خرید کنیم؟',
                text: 'تمام کالاهای عرضه‌شده با کد رجیستری و گارانتی رسمی ارائه می‌شوند و قیمت‌ها به‌صورت شفاف به‌روزرسانی شده‌اند.',
              },
              {
                id: uuid(),
                kind: 'Links',
                visibility: 'All',
                heading: 'مسیرهای سریع خرید',
                links: [
                  { label: 'مشاهدهٔ همهٔ کالاهای تخفیف‌دار', href: '/catalog' },
                  { label: 'راهنمای خرید اقساطی و چکی', href: '/installments' },
                ],
              },
            ],
          }
        : {
            title: 'Sayman Seasonal Campaign',
            description: 'Curated smartphones, laptops, and accessories with verified warranty.',
            blocks: [
              {
                id: uuid(),
                kind: 'Callout',
                visibility: 'All',
                heading: 'Limited-time highlights',
                text: 'Fast dispatch, authenticity guarantee, and transparent checkout terms.',
              },
              {
                id: uuid(),
                kind: 'Links',
                visibility: 'All',
                heading: 'Quick links',
                links: [{ label: 'Browse catalog', href: '/catalog' }],
              },
            ],
          },
  },
  {
    id: 'brand-trust',
    label: 'صفحهٔ درباره ما و اعتماد',
    description: 'داستان برند، استاندارد کیفیت و راه‌های ارتباط با پشتیبانی',
    build: (locale) =>
      locale === 'fa'
        ? {
            title: 'دربارهٔ فروشگاه دیجیتال سایمان',
            description:
              'تمرکز ما انتخاب دقیق کالای دیجیتال، مشاورهٔ صادقانه و پشتیبانی پاسخ‌گو است.',
            blocks: [
              {
                id: uuid(),
                kind: 'Text',
                visibility: 'All',
                heading: 'داستان و استاندارد سایمان',
                text: 'سایمان با هدف ساده‌کردن خرید مطمئن کالای دیجیتال شکل گرفت؛ از مقایسهٔ دقیق مشخصات تا تحویل ایمن و خدمات پس از فروش.',
              },
              {
                id: uuid(),
                kind: 'Callout',
                visibility: 'All',
                heading: 'تضمین اصالت و شفافیت',
                text: 'هر کالا پیش از ارسال از نظر سلامت فیزیکی، پلمپ و اصالت گارانتی بررسی می‌شود.',
              },
              {
                id: uuid(),
                kind: 'Links',
                visibility: 'All',
                heading: 'ارتباط و راهنما',
                links: [
                  { label: 'صفحهٔ پشتیبانی و پرسش‌های متداول', href: '/support' },
                  { label: 'مشاهدهٔ محصولات فروشگاه', href: '/catalog' },
                ],
              },
            ],
          }
        : {
            title: 'About Sayman Digital Store',
            description:
              'Carefully curated electronics backed by honest guidance and clear support.',
            blocks: [
              {
                id: uuid(),
                kind: 'Text',
                visibility: 'All',
                heading: 'Our quality standard',
                text: 'Every device is verified for authenticity, official warranty, and safe delivery.',
              },
              {
                id: uuid(),
                kind: 'Links',
                visibility: 'All',
                heading: 'Explore',
                links: [{ label: 'Support center', href: '/support' }],
              },
            ],
          },
  },
  {
    id: 'cheque-guide',
    label: 'راهنمای خرید چکی و اقساطی',
    description: 'توضیح مراحل ثبت درخواست، مدارک لازم و لینک پیگیری',
    build: (locale) =>
      locale === 'fa'
        ? {
            title: 'راهنمای گام‌به‌گام خرید چکی',
            description: 'تمام جزئیات سقف خرید، مدارک موردنیاز و مراحل تأیید سفارش چکی در سایمان.',
            blocks: [
              {
                id: uuid(),
                kind: 'Callout',
                visibility: 'All',
                heading: 'شفافیت کامل پیش از ثبت سفارش',
                text: 'مبلغ پیش‌پرداخت و سررسید چک‌ها قبل از نهایی‌کردن سفارش به شکل دقیق نمایش داده می‌شود.',
              },
              {
                id: uuid(),
                kind: 'Text',
                visibility: 'All',
                heading: 'مراحل ثبت درخواست',
                text: '۱) انتخاب کالاهای واجد شرایط خرید چکی ۲) بارگذاری تصویر چک و مدارک هویتی ۳) بررسی کارشناس و تحویل کالا.',
              },
              {
                id: uuid(),
                kind: 'Links',
                visibility: 'All',
                heading: 'شروع خرید',
                links: [
                  { label: 'شرایط و ثبت خرید اقساطی و چکی', href: '/installments' },
                  { label: 'مشاهدهٔ کاتالوگ', href: '/catalog' },
                ],
              },
            ],
          }
        : {
            title: 'Cheque Purchase Guide',
            description: 'Step-by-step overview of eligibility, review, and delivery.',
            blocks: [
              {
                id: uuid(),
                kind: 'Text',
                visibility: 'All',
                heading: 'How it works',
                text: 'Select eligible items, submit required documents, and track approval in your account.',
              },
              {
                id: uuid(),
                kind: 'Links',
                visibility: 'All',
                heading: 'Get started',
                links: [{ label: 'Installments & cheque details', href: '/installments' }],
              },
            ],
          },
  },
  {
    id: 'rich-editorial-showcase',
    label: 'صفحهٔ حرفه‌ای با ادیتور پیشرفته',
    description: 'تیترهای گرافیکی، فونت متنوع، استیکر، ایموجی، کادر نکته و جدول مقایسه',
    build: (locale) =>
      locale === 'fa'
        ? {
            title: 'راهنمای کامل خرید هوشمند از سایمان',
            description: 'مقایسهٔ تخصصی، مزایا و نکات کلیدی خرید مطمئن موبایل و کالای دیجیتال',
            blocks: [
              {
                id: uuid(),
                kind: 'RichText',
                visibility: 'All',
                heading: '',
                richDoc: {
                  type: 'doc',
                  content: [
                    {
                      type: 'sticker',
                      attrs: { stickerId: 'promo-sale', size: 'lg', align: 'center' },
                    },
                    {
                      type: 'heading',
                      attrs: { level: 2, textAlign: 'center' },
                      content: [
                        {
                          type: 'text',
                          text: 'چرا خرید از سایمان انتخاب مطمئن‌تری است؟ ✨',
                          marks: [{ type: 'textStyle', attrs: { fontFamily: 'Lalezar', fontSize: '28px' } }],
                        },
                      ],
                    },
                    {
                      type: 'paragraph',
                      content: [
                        { type: 'text', text: 'تمامی دستگاه‌ها با ' },
                        { type: 'inlineSticker', attrs: { stickerId: 'trust-original', size: 'sm' } },
                        { type: 'text', text: ' و ' },
                        { type: 'inlineSticker', attrs: { stickerId: 'trust-express', size: 'sm' } },
                        { type: 'text', text: ' به دست شما می‌رسند.' },
                      ],
                    },
                    {
                      type: 'callout',
                      attrs: { tone: 'tip', title: 'نکتهٔ طلایی پیش از خرید 💡' },
                      content: [
                        {
                          type: 'paragraph',
                          content: [
                            {
                              type: 'text',
                              text: 'قبل از ثبت نهایی سفارش، گارانتی و شرایط مرجوعی همان دسته را بررسی کنید تا بهترین تصمیم را بگیرید.',
                            },
                          ],
                        },
                      ],
                    },
                    {
                      type: 'table',
                      content: [
                        {
                          type: 'tableRow',
                          content: [
                            {
                              type: 'tableHeader',
                              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'ویژگی' }] }],
                            },
                            {
                              type: 'tableHeader',
                              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'کالای نو' }] }],
                            },
                            {
                              type: 'tableHeader',
                              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'کالای کارکردهٔ کارشناسی‌شده' }] }],
                            },
                          ],
                        },
                        {
                          type: 'tableRow',
                          content: [
                            {
                              type: 'tableCell',
                              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'ضمانت اصالت' }] }],
                            },
                            {
                              type: 'tableCell',
                              content: [{ type: 'paragraph', content: [{ type: 'text', text: '✅ گارانتی شرکتی معتبر' }] }],
                            },
                            {
                              type: 'tableCell',
                              content: [{ type: 'paragraph', content: [{ type: 'text', text: '✅ گزارش سلامت فنی اختصاصی' }] }],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              },
            ],
          }
        : {
            title: 'Smart Shopping Guide at Sayman',
            description: 'Editorial showcase with rich typography, stickers, callouts, and comparison tables.',
            blocks: [
              {
                id: uuid(),
                kind: 'RichText',
                visibility: 'All',
                heading: '',
                richDoc: {
                  type: 'doc',
                  content: [
                    {
                      type: 'sticker',
                      attrs: { stickerId: 'trust-original', size: 'md', align: 'center' },
                    },
                    {
                      type: 'heading',
                      attrs: { level: 2 },
                      content: [{ type: 'text', text: 'Why shop with Sayman? ✨' }],
                    },
                    {
                      type: 'paragraph',
                      content: [
                        {
                          type: 'text',
                          text: 'Every device ships with verified warranty coverage and transparent specs.',
                        },
                      ],
                    },
                  ],
                },
              },
            ],
          },
  },
];

function createCmsBlock(kind: CmsPageBlock['kind']): CmsPageBlock {
  const base = { id: uuid(), visibility: 'All' as const };
  if (kind === 'RichText')
    return {
      ...base,
      kind,
      heading: '',
      richDoc: plainTextToRichTextDoc('متن پیشرفتهٔ این بخش را در ادیتور ویرایش کنید.'),
    };
  if (kind === 'Image') return { ...base, kind, image: '', alt: 'تصویر بخش' };
  if (kind === 'Links')
    return {
      ...base,
      kind,
      heading: 'لینک‌های مفید',
      links: [{ label: 'مشاهدهٔ فروشگاه', href: '/catalog' }],
    };
  return {
    ...base,
    kind,
    heading: kind === 'Callout' ? 'نکتهٔ مهم' : 'تیتر بخش جدید',
    text: 'متن این بخش را در پنل سمت چپ ویرایش کنید.',
  };
}

export function VisualCmsPageBuilder({
  open,
  locale,
  entityLabel,
  isDemo,
  initialValue,
  onClose,
  onApply,
}: {
  open: boolean;
  locale: 'fa' | 'en';
  entityLabel: string;
  isDemo: boolean;
  initialValue: CmsPageLanguage;
  onClose: () => void;
  onApply: (next: CmsPageLanguage) => void;
}) {
  const [draft, setDraft] = useState<CmsPageLanguage>(() => structuredClone(initialValue));
  const [selectedId, setSelectedId] = useState<string>('header');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [addMenuAnchor, setAddMenuAnchor] = useState<HTMLElement | null>(null);
  const [presetMenuAnchor, setPresetMenuAnchor] = useState<HTMLElement | null>(null);
  const [importError, setImportError] = useState('');
  const [history, setHistory] = useState<CmsPageLanguage[]>([]);
  const [future, setFuture] = useState<CmsPageLanguage[]>([]);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(structuredClone(initialValue));
    setSelectedId('header');
    setHistory([]);
    setFuture([]);
    setImportError('');
  }, [open, initialValue]);

  const commit = useCallback(
    (next: CmsPageLanguage) => {
      setHistory((prev) => [...prev.slice(-19), draft]);
      setFuture([]);
      setDraft(next);
    },
    [draft],
  );

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setFuture((f) => [draft, ...f.slice(0, 19)]);
      setDraft(previous);
      return prev.slice(0, -1);
    });
  }, [draft]);

  const redo = useCallback(() => {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setHistory((h) => [...h.slice(-19), draft]);
      setDraft(next);
      return prev.slice(1);
    });
  }, [draft]);

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draft.blocks.length) return;
    const nextBlocks = [...draft.blocks];
    const [moved] = nextBlocks.splice(index, 1);
    nextBlocks.splice(target, 0, moved);
    commit({ ...draft, blocks: nextBlocks });
  };

  const duplicateBlock = (index: number) => {
    if (draft.blocks.length >= MAX_CMS_BLOCKS) return;
    const copy = structuredClone(draft.blocks[index]);
    copy.id = uuid();
    const nextBlocks = [...draft.blocks];
    nextBlocks.splice(index + 1, 0, copy);
    commit({ ...draft, blocks: nextBlocks });
    setSelectedId(copy.id);
  };

  const deleteBlock = (index: number) => {
    const removed = draft.blocks[index];
    commit({ ...draft, blocks: draft.blocks.filter((_, i) => i !== index) });
    if (selectedId === removed?.id) setSelectedId('header');
  };

  const handleDrop = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) return;
    const nextBlocks = [...draft.blocks];
    const [moved] = nextBlocks.splice(dragIndex, 1);
    nextBlocks.splice(targetIndex, 0, moved);
    commit({ ...draft, blocks: nextBlocks });
    setDragIndex(null);
  };

  const selectedIndex = draft.blocks.findIndex((b) => b.id === selectedId);
  const selectedBlock = selectedIndex >= 0 ? draft.blocks[selectedIndex] : null;

  const updateSelectedBlock = (nextBlock: CmsPageBlock) => {
    if (selectedIndex < 0) return;
    commit({
      ...draft,
      blocks: draft.blocks.map((b, i) => (i === selectedIndex ? nextBlock : b)),
    });
  };

  return (
    <Dialog open={open} onClose={onClose} fullScreen>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          bgcolor: 'background.default',
        }}
      >
        {/* Top Toolbar */}
        <Stack
          direction="row"
          spacing={1}
          sx={{
            px: 2,
            py: 1,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Layers size={18} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              صفحه‌ساز بصری {entityLabel} ({locale === 'fa' ? 'فارسی' : 'انگلیسی'})
            </Typography>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Sparkles size={14} />}
              onClick={(e) => setPresetMenuAnchor(e.currentTarget)}
            >
              قالب آماده
            </Button>
            <Menu
              anchorEl={presetMenuAnchor}
              open={Boolean(presetMenuAnchor)}
              onClose={() => setPresetMenuAnchor(null)}
            >
              {CMS_PAGE_PRESETS.map((preset) => (
                <MenuItem
                  key={preset.id}
                  onClick={() => {
                    commit(preset.build(locale));
                    setSelectedId('header');
                    setPresetMenuAnchor(null);
                  }}
                >
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {preset.label}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {preset.description}
                    </Typography>
                  </Box>
                </MenuItem>
              ))}
            </Menu>
            <Tooltip title="دانلود JSON صفحه">
              <IconButton
                size="small"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(draft, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `sayman-page-${locale}.json`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
              >
                <Download size={16} />
              </IconButton>
            </Tooltip>
            <Tooltip title="وارد کردن JSON صفحه">
              <IconButton size="small" onClick={() => importInputRef.current?.click()}>
                <Upload size={16} />
              </IconButton>
            </Tooltip>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                void file.text().then((raw) => {
                  try {
                    const parsed = cmsPageLanguageSchema.safeParse(JSON.parse(raw));
                    if (!parsed.success) {
                      setImportError('ساختار فایل JSON با قرارداد صفحهٔ محتوایی سازگار نیست.');
                      return;
                    }
                    setImportError('');
                    commit(parsed.data);
                    setSelectedId('header');
                  } catch {
                    setImportError('خواندن فایل JSON ناموفق بود.');
                  }
                });
              }}
            />
          </Stack>

          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Tooltip title="نمای دسکتاپ">
              <IconButton
                size="small"
                color={viewport === 'desktop' ? 'primary' : 'default'}
                onClick={() => setViewport('desktop')}
              >
                <Monitor size={17} />
              </IconButton>
            </Tooltip>
            <Tooltip title="نمای تبلت">
              <IconButton
                size="small"
                color={viewport === 'tablet' ? 'primary' : 'default'}
                onClick={() => setViewport('tablet')}
              >
                <Tablet size={17} />
              </IconButton>
            </Tooltip>
            <Tooltip title="نمای موبایل">
              <IconButton
                size="small"
                color={viewport === 'mobile' ? 'primary' : 'default'}
                onClick={() => setViewport('mobile')}
              >
                <Smartphone size={17} />
              </IconButton>
            </Tooltip>
            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
            <Tooltip title={theme === 'light' ? 'تم تاریک' : 'تم روشن'}>
              <IconButton
                size="small"
                onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              >
                {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
              </IconButton>
            </Tooltip>
            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
            <Tooltip title="بازگشت">
              <span>
                <IconButton size="small" disabled={history.length === 0} onClick={undo}>
                  <Undo2 size={17} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="تکرار">
              <span>
                <IconButton size="small" disabled={future.length === 0} onClick={redo}>
                  <Redo2 size={17} />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>

          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" startIcon={<X size={15} />} onClick={onClose}>
              بستن
            </Button>
            <Button
              size="small"
              variant="contained"
              startIcon={<Check size={15} />}
              onClick={() => {
                onApply(draft);
                onClose();
              }}
            >
              اعمال در فرم
            </Button>
          </Stack>
        </Stack>

        {importError ? (
          <Alert severity="error" onClose={() => setImportError('')} sx={{ borderRadius: 0 }}>
            {importError}
          </Alert>
        ) : null}

        {/* 3-Column Studio Body */}
        <Box
          sx={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '290px minmax(0, 1fr) 340px' },
            overflow: 'hidden',
          }}
        >
          {/* Section Tree */}
          <Box
            sx={{
              borderInlineEnd: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
              p: 1.5,
              overflowY: 'auto',
            }}
          >
            <Stack
              direction="row"
              sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                بخش‌های صفحه ({draft.blocks.length.toLocaleString('fa-IR')}/
                {MAX_CMS_BLOCKS.toLocaleString('fa-IR')})
              </Typography>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Plus size={14} />}
                disabled={draft.blocks.length >= MAX_CMS_BLOCKS}
                onClick={(e) => setAddMenuAnchor(e.currentTarget)}
              >
                افزودن
              </Button>
              <Menu
                anchorEl={addMenuAnchor}
                open={Boolean(addMenuAnchor)}
                onClose={() => setAddMenuAnchor(null)}
              >
                {(Object.keys(CMS_BLOCK_LABELS) as CmsPageBlock['kind'][]).map((kind) => (
                  <MenuItem
                    key={kind}
                    onClick={() => {
                      const created = createCmsBlock(kind);
                      commit({ ...draft, blocks: [...draft.blocks, created] });
                      setSelectedId(created.id);
                      setAddMenuAnchor(null);
                    }}
                  >
                    {CMS_BLOCK_LABELS[kind]}
                  </MenuItem>
                ))}
              </Menu>
            </Stack>

            <Box
              onClick={() => setSelectedId('header')}
              sx={{
                p: 1,
                mb: 1,
                borderRadius: 1.5,
                cursor: 'pointer',
                border: '1px solid',
                borderColor: selectedId === 'header' ? 'primary.main' : 'divider',
                bgcolor: selectedId === 'header' ? 'action.selected' : 'transparent',
                fontWeight: 700,
                fontSize: '0.85rem',
              }}
            >
              سربرگ و سئو صفحه
            </Box>

            <Stack spacing={0.75}>
              {draft.blocks.map((block, index) => (
                <Box
                  key={block.id}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDrop(index)}
                  onClick={() => setSelectedId(block.id)}
                  sx={{
                    p: 0.9,
                    borderRadius: 1.5,
                    cursor: 'pointer',
                    border: '1px solid',
                    borderColor: selectedId === block.id ? 'primary.main' : 'divider',
                    bgcolor: selectedId === block.id ? 'action.selected' : 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 0.5,
                    '& .vb-row-actions': {
                      opacity: selectedId === block.id ? 1 : 0,
                      transition: 'opacity 120ms ease',
                    },
                    '&:hover .vb-row-actions, &:focus-within .vb-row-actions': { opacity: 1 },
                  }}
                >
                  <Stack
                    direction="row"
                    spacing={0.5}
                    sx={{ alignItems: 'center', minWidth: 0, flex: 1 }}
                  >
                    <GripVertical size={14} style={{ flexShrink: 0, opacity: 0.6 }} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                        {('heading' in block && block.heading) ||
                          ('alt' in block && block.alt) ||
                          CMS_BLOCK_LABELS[block.kind]}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap component="div">
                        {CMS_BLOCK_LABELS[block.kind]}
                      </Typography>
                    </Box>
                  </Stack>
                  <Stack
                    className="vb-row-actions"
                    direction="row"
                    spacing={0}
                    sx={{ flexShrink: 0 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <IconButton
                      size="small"
                      disabled={index === 0}
                      onClick={() => moveBlock(index, -1)}
                    >
                      <ArrowUp size={13} />
                    </IconButton>
                    <IconButton
                      size="small"
                      disabled={index === draft.blocks.length - 1}
                      onClick={() => moveBlock(index, 1)}
                    >
                      <ArrowDown size={13} />
                    </IconButton>
                    <IconButton size="small" onClick={() => duplicateBlock(index)}>
                      <Copy size={13} />
                    </IconButton>
                    <IconButton size="small" color="error" onClick={() => deleteBlock(index)}>
                      <Trash2 size={13} />
                    </IconButton>
                  </Stack>
                </Box>
              ))}
            </Stack>
          </Box>

          {/* Center Live Canvas */}
          <Box
            sx={{
              bgcolor: theme === 'dark' ? '#0b0e0c' : '#e9ece8',
              p: 2,
              overflow: 'auto',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-start',
            }}
          >
            <Box
              dir={locale === 'en' ? 'ltr' : 'rtl'}
              sx={{
                width: VIEWPORT_WIDTHS[viewport],
                maxWidth: '100%',
                minHeight: '80vh',
                borderRadius: 2.5,
                p: { xs: 2, md: 4 },
                boxShadow: 4,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: theme === 'dark' ? '#141815' : '#ffffff',
                color: theme === 'dark' ? '#f3f5f2' : '#1b1f1a',
                transition: 'width 200ms ease',
              }}
            >
              <CmsPageView
                content={cmsPagePreview(draft)}
                locale={locale}
                isDemo={isDemo}
                link={(href, label) => (
                  <a href={href} onClick={(e) => e.preventDefault()}>
                    {label}
                  </a>
                )}
              />
            </Box>
          </Box>

          {/* Inspector */}
          <Box
            sx={{
              borderInlineStart: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
              p: 2,
              overflowY: 'auto',
            }}
          >
            {selectedId === 'header' || !selectedBlock ? (
              <Stack spacing={1.5}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  تنظیمات سربرگ و سئو
                </Typography>
                <TextField
                  size="small"
                  label="عنوان صفحه"
                  value={draft.title}
                  onChange={(e) => commit({ ...draft, title: e.target.value })}
                />
                <TextField
                  size="small"
                  label="توضیح متا / زیرتیتر"
                  multiline
                  minRows={3}
                  value={draft.description}
                  onChange={(e) => commit({ ...draft, description: e.target.value })}
                />
              </Stack>
            ) : (
              <Stack spacing={1.5}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  ویرایش {CMS_BLOCK_LABELS[selectedBlock.kind]}
                </Typography>
                <FormControl size="small" fullWidth>
                  <InputLabel>نمایش در دستگاه‌ها</InputLabel>
                  <Select
                    label="نمایش در دستگاه‌ها"
                    value={selectedBlock.visibility}
                    onChange={(e) =>
                      updateSelectedBlock({
                        ...selectedBlock,
                        visibility: e.target.value as CmsPageBlock['visibility'],
                      })
                    }
                  >
                    <MenuItem value="All">همهٔ دستگاه‌ها</MenuItem>
                    <MenuItem value="Desktop">فقط دسکتاپ</MenuItem>
                    <MenuItem value="Mobile">فقط موبایل</MenuItem>
                  </Select>
                </FormControl>

                {selectedBlock.kind === 'RichText' ? (
                  <>
                    <TextField
                      size="small"
                      label="تیتر اختیاری بلوک"
                      value={selectedBlock.heading}
                      onChange={(e) =>
                        updateSelectedBlock({
                          ...selectedBlock,
                          heading: e.target.value,
                        })
                      }
                    />
                    <RichTextEditor
                      value={selectedBlock.richDoc}
                      locale={locale}
                      preset="standard"
                      minHeight={220}
                      mediaAdapter={saymanMediaAdapter}
                      onChange={(nextDoc) =>
                        updateSelectedBlock({
                          ...selectedBlock,
                          richDoc: nextDoc,
                        })
                      }
                    />
                  </>
                ) : selectedBlock.kind === 'Text' || selectedBlock.kind === 'Callout' ? (
                  <>
                    <TextField
                      size="small"
                      label="تیتر بخش"
                      value={selectedBlock.heading}
                      onChange={(e) =>
                        updateSelectedBlock({
                          ...selectedBlock,
                          heading: e.target.value,
                        })
                      }
                    />
                    <TextField
                      size="small"
                      label="متن"
                      multiline
                      minRows={5}
                      value={selectedBlock.text}
                      onChange={(e) =>
                        updateSelectedBlock({ ...selectedBlock, text: e.target.value })
                      }
                    />
                    {selectedBlock.kind === 'Text' ? (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() =>
                          updateSelectedBlock({
                            id: selectedBlock.id,
                            kind: 'RichText',
                            visibility: selectedBlock.visibility,
                            heading: selectedBlock.heading,
                            richDoc: plainTextToRichTextDoc(selectedBlock.text),
                          })
                        }
                      >
                        تبدیل به ویرایشگر متن پیشرفته
                      </Button>
                    ) : null}
                  </>
                ) : selectedBlock.kind === 'Image' ? (
                  <>
                    <BuilderImagePicker
                      label="تصویر بلوک"
                      value={selectedBlock.image || undefined}
                      onChange={(nextUrl) =>
                        updateSelectedBlock({ ...selectedBlock, image: nextUrl ?? '' })
                      }
                    />
                    <TextField
                      size="small"
                      label="متن جایگزین (Alt)"
                      value={selectedBlock.alt}
                      onChange={(e) =>
                        updateSelectedBlock({ ...selectedBlock, alt: e.target.value })
                      }
                    />
                  </>
                ) : (
                  <>
                    <TextField
                      size="small"
                      label="تیتر فهرست پیوندها"
                      value={selectedBlock.heading}
                      onChange={(e) =>
                        updateSelectedBlock({
                          ...selectedBlock,
                          heading: e.target.value,
                        })
                      }
                    />
                    {selectedBlock.links.map((item, idx) => (
                      <Stack
                        key={idx}
                        spacing={1}
                        sx={{
                          p: 1.25,
                          borderRadius: 1.5,
                          border: '1px solid',
                          borderColor: 'divider',
                        }}
                      >
                        <TextField
                          size="small"
                          label={`عنوان پیوند ${(idx + 1).toLocaleString('fa-IR')}`}
                          value={item.label}
                          onChange={(e) =>
                            updateSelectedBlock({
                              ...selectedBlock,
                              links: selectedBlock.links.map((l, i) =>
                                i === idx ? { ...l, label: e.target.value } : l,
                              ),
                            })
                          }
                        />
                        <TextField
                          size="small"
                          label="مسیر داخلی (مثلاً /catalog)"
                          value={item.href}
                          slotProps={{ htmlInput: { dir: 'ltr' } }}
                          onChange={(e) =>
                            updateSelectedBlock({
                              ...selectedBlock,
                              links: selectedBlock.links.map((l, i) =>
                                i === idx ? { ...l, href: e.target.value } : l,
                              ),
                            })
                          }
                        />
                        {selectedBlock.links.length > 1 ? (
                          <Button
                            size="small"
                            color="error"
                            onClick={() =>
                              updateSelectedBlock({
                                ...selectedBlock,
                                links: selectedBlock.links.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            حذف پیوند
                          </Button>
                        ) : null}
                      </Stack>
                    ))}
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Plus size={14} />}
                      disabled={selectedBlock.links.length >= 6}
                      onClick={() =>
                        updateSelectedBlock({
                          ...selectedBlock,
                          links: [...selectedBlock.links, { label: 'لینک جدید', href: '/catalog' }],
                        })
                      }
                    >
                      افزودن پیوند
                    </Button>
                  </>
                )}
              </Stack>
            )}
          </Box>
        </Box>
      </Box>
    </Dialog>
  );
}
