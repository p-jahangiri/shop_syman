import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { RichTextNode } from '@sayman/web-shared/lib/content/rich-text-contract.ts';
import type { RichTextSnippet } from '../rich-text-types';

const BUILTIN_SNIPPETS: readonly RichTextSnippet[] = [
  {
    id: 'promo-banner',
    icon: '🔥',
    labelFa: 'بخش پیشنهاد ویژه با استیکر',
    labelEn: 'Special Offer Section',
    descriptionFa: 'استیکر تخفیف + تیتر لاله‌زار + توضیح کوتاه',
    descriptionEn: 'Promo badge + bold display title + copy',
    nodes: [
      { type: 'sticker', attrs: { stickerId: 'promo-sale', size: 'lg', align: 'center' } },
      {
        type: 'heading',
        attrs: { level: 2, textAlign: 'center' },
        content: [
          {
            type: 'text',
            text: 'جشنوارهٔ فروش ویژهٔ این هفته',
            marks: [{ type: 'textStyle', attrs: { fontFamily: 'Lalezar', fontSize: '28px' } }],
          },
          { type: 'emoji', attrs: { native: '✨', sizePx: 32, label: 'sparkles' } },
        ],
      },
      {
        type: 'paragraph',
        attrs: { textAlign: 'center' },
        content: [
          { type: 'text', text: 'با ضمانت اصالت و ارسال فوری، بهترین انتخاب را تجربه کنید.' },
        ],
      },
    ],
  },
  {
    id: 'spec-table',
    icon: '📊',
    labelFa: 'جدول مقایسهٔ مشخصات',
    labelEn: 'Comparison Table',
    descriptionFa: 'جدول ۳ ستونه با سرستون آماده',
    descriptionEn: '3-column comparison table',
    nodes: [
      {
        type: 'heading',
        attrs: { level: 3 },
        content: [{ type: 'text', text: 'مقایسهٔ سریع مشخصات' }],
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
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'گزینهٔ اول' }] }],
              },
              {
                type: 'tableHeader',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'گزینهٔ دوم' }] }],
              },
            ],
          },
          {
            type: 'tableRow',
            content: [
              {
                type: 'tableCell',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'گارانتی' }] }],
              },
              {
                type: 'tableCell',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: '۱۸ ماهه شرکتی' }] }],
              },
              {
                type: 'tableCell',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'تضمین سلامت فنی' }] }],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'checklist-highlights',
    icon: '✅',
    labelFa: 'چک‌لیست مزایا و ویژگی‌ها',
    labelEn: 'Key Benefits Checklist',
    descriptionFa: 'فهرست تیک‌دار مزایای کلیدی',
    descriptionEn: 'Checkmark list of benefits',
    nodes: [
      {
        type: 'heading',
        attrs: { level: 3 },
        content: [{ type: 'text', text: 'چرا این محصول را انتخاب کنیم؟' }],
      },
      {
        type: 'taskList',
        content: [
          {
            type: 'taskItem',
            attrs: { checked: true },
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'ضمانت اصالت و رجیستری قانونی' }] }],
          },
          {
            type: 'taskItem',
            attrs: { checked: true },
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'ارسال سریع با بسته‌بندی ایمن' }] }],
          },
          {
            type: 'taskItem',
            attrs: { checked: true },
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'پشتیبانی تخصصی پیش و پس از خرید' }] }],
          },
        ],
      },
    ],
  },
  {
    id: 'faq-callout',
    icon: '💡',
    labelFa: 'کادر پرسش و پاسخ متداول',
    labelEn: 'FAQ Highlight Box',
    descriptionFa: 'جعبهٔ نکته با سؤال و پاسخ آماده',
    descriptionEn: 'Callout box with Q&A',
    nodes: [
      {
        type: 'callout',
        attrs: { tone: 'info', title: 'پرسش متداول: شرایط مرجوعی چگونه است؟' },
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'مطابق سیاست مرجوعی همان دسته‌بندی، تا مهلت تعیین‌شده می‌توانید درخواست بررسی ثبت کنید.',
              },
            ],
          },
        ],
      },
    ],
  },
];

export function SnippetsMenu({
  anchorEl,
  locale,
  extraSnippets,
  onClose,
  onInsert,
}: {
  anchorEl: HTMLElement | null;
  locale: 'fa' | 'en';
  extraSnippets?: readonly RichTextSnippet[];
  onClose: () => void;
  onInsert: (nodes: readonly RichTextNode[]) => void;
}) {
  const snippets = [...BUILTIN_SNIPPETS, ...(extraSnippets ?? [])];
  return (
    <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={onClose}>
      {snippets.map((snippet) => (
        <MenuItem
          key={snippet.id}
          onClick={() => {
            onInsert(snippet.nodes);
            onClose();
          }}
          sx={{ maxWidth: 320 }}
        >
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <span style={{ fontSize: '1.2rem' }}>{snippet.icon ?? '✨'}</span>
            <Stack sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {locale === 'fa' ? snippet.labelFa : snippet.labelEn}
              </Typography>
              {snippet.descriptionFa || snippet.descriptionEn ? (
                <Typography variant="caption" color="text.secondary" noWrap>
                  {locale === 'fa' ? snippet.descriptionFa : snippet.descriptionEn}
                </Typography>
              ) : null}
            </Stack>
          </Stack>
        </MenuItem>
      ))}
    </Menu>
  );
}
