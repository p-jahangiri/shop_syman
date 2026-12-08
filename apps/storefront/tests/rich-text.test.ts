import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cmsPageContentSchema,
  publishedCmsPageContent,
} from '@sayman/web-shared/lib/content/cms-page-contract.ts';
import {
  emptyRichTextDoc,
  extractRichTextImageUrls,
  isSafeRichTextHref,
  mapRichTextImageUrls,
  normalizeRichTextDoc,
  plainTextToRichTextDoc,
  richTextDocSchema,
  richTextHasContent,
  richTextPlainText,
  type RichTextDoc,
} from '@sayman/web-shared/lib/content/rich-text-contract.ts';

const blockId = 'a'.repeat(32);
const catalogImage = '/media/catalog/' + 'f'.repeat(32) + '/card.webp';

function sampleRichDoc(): RichTextDoc {
  return {
    type: 'doc',
    content: [
      {
        type: 'sticker',
        attrs: { stickerId: 'promo-sale', size: 'lg', align: 'center', label: 'تخفیف بهاره' },
      },
      {
        type: 'heading',
        attrs: { level: 2, textAlign: 'right', dir: 'rtl' },
        content: [
          {
            type: 'text',
            text: 'راهنمای خرید هوشمند 📱✨',
            marks: [
              {
                type: 'textStyle',
                attrs: { fontFamily: 'Lalezar', fontSize: '28px', color: '#2563eb' },
              },
            ],
          },
        ],
      },
      {
        type: 'paragraph',
        attrs: { textAlign: 'right', dir: 'rtl' },
        content: [
          { type: 'text', text: 'با ' },
          { type: 'inlineSticker', attrs: { stickerId: 'trust-original', size: 'sm' } },
          { type: 'text', text: ' و ' },
          {
            type: 'text',
            text: 'مشاهدهٔ کاتالوگ',
            marks: [
              { type: 'bold' },
              { type: 'highlight', attrs: { color: '#fef08a' } },
              { type: 'link', attrs: { href: '/catalog' } },
            ],
          },
        ],
      },
      {
        type: 'image',
        attrs: {
          src: catalogImage,
          alt: 'تصویر آپلودشدهٔ لوکال',
          caption: 'تصویر محلی فروشگاه',
          width: '75%',
          align: 'center',
          rounded: true,
        },
      },
      {
        type: 'image',
        attrs: {
          src: 'https://cdn.example.com/banners/promo.webp',
          alt: 'External banner',
          width: '100%',
          align: 'center',
          rounded: false,
        },
      },
      {
        type: 'sticker',
        attrs: {
          src: 'https://cdn.example.com/stickers/badge.webp',
          label: 'استیکر اختصاصی',
          size: 'md',
          align: 'center',
        },
      },
      {
        type: 'callout',
        attrs: { tone: 'tip', title: 'نکتهٔ مهم 💡', dir: 'rtl' },
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'پیش از خرید، گارانتی کالا را بررسی کنید.' }],
          },
        ],
      },
      {
        type: 'taskList',
        content: [
          {
            type: 'taskItem',
            attrs: { checked: true },
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'بررسی مشخصات' }] }],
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
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'وضعیت' }] }],
              },
            ],
          },
          {
            type: 'tableRow',
            content: [
              {
                type: 'tableCell',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'ارسال' }] }],
              },
              {
                type: 'tableCell',
                content: [{ type: 'paragraph', content: [{ type: 'text', text: 'فوری 🚀' }] }],
              },
            ],
          },
        ],
      },
    ],
  };
}

test('rich text schema accepts fonts, sizes, colors, local/external images, emojis, stickers, callouts, and tables', () => {
  const doc = sampleRichDoc();
  assert.ok(richTextDocSchema.safeParse(doc).success);
  assert.equal(richTextHasContent(doc), true);
  assert.match(richTextPlainText(doc), /راهنمای خرید هوشمند/);
  assert.deepEqual(extractRichTextImageUrls(doc), [
    catalogImage,
    'https://cdn.example.com/banners/promo.webp',
    'https://cdn.example.com/stickers/badge.webp',
  ]);

  const page = {
    fa: {
      title: 'صفحهٔ پیشرفته',
      description: 'توضیح صفحه',
      blocks: [
        {
          id: blockId,
          kind: 'RichText' as const,
          visibility: 'All' as const,
          heading: 'معرفی کامل',
          richDoc: doc,
        },
      ],
    },
    en: {
      title: 'Rich Page',
      description: 'Page description',
      blocks: [
        {
          id: blockId,
          kind: 'RichText' as const,
          visibility: 'All' as const,
          heading: 'Overview',
          richDoc: plainTextToRichTextDoc('Hello world 🎉'),
        },
      ],
    },
  };
  assert.ok(cmsPageContentSchema.safeParse(page).success);
  publishedCmsPageContent(page);
});

test('rich text contract rejects unsafe URLs, disallowed fonts/colors, invalid stickers, and empty documents', () => {
  for (const href of [
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'http://insecure.example/page',
    '//evil.example/path',
    'https://user:pass@evil.example/page',
  ]) {
    assert.equal(isSafeRichTextHref(href), false, `Expected unsafe href to fail: ${href}`);
  }

  for (const href of [
    '/catalog',
    '/pages/about',
    '#specs',
    'mailto:info@sayman.example',
    'tel:+982188888888',
    'https://sayman.example/guide',
  ]) {
    assert.equal(isSafeRichTextHref(href), true, `Expected safe href to pass: ${href}`);
  }

  const invalidDocs: unknown[] = [
    // Disallowed font
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'hi',
              marks: [{ type: 'textStyle', attrs: { fontFamily: 'Comic Sans MS' } }],
            },
          ],
        },
      ],
    },
    // CSS injection color
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'hi',
              marks: [{ type: 'textStyle', attrs: { color: 'red; background:url(x)' } }],
            },
          ],
        },
      ],
    },
    // Unsafe image protocol
    {
      type: 'doc',
      content: [{ type: 'image', attrs: { src: 'http://evil.example/x.png' } }],
    },
    // Unknown sticker ID
    {
      type: 'doc',
      content: [{ type: 'sticker', attrs: { stickerId: 'nonexistent-sticker' } }],
    },
    // Sticker with both stickerId and src
    {
      type: 'doc',
      content: [
        {
          type: 'sticker',
          attrs: { stickerId: 'promo-sale', src: 'https://cdn.example.com/s.webp' },
        },
      ],
    },
    // Forbidden bidi override
    {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: '\u202ehidden' }] }],
    },
  ];

  for (const bad of invalidDocs) {
    assert.equal(richTextDocSchema.safeParse(bad).success, false);
  }

  // Empty rich text block is rejected by CMS page contract
  assert.equal(richTextHasContent(emptyRichTextDoc()), false);
  assert.equal(
    cmsPageContentSchema.safeParse({
      fa: {
        title: 'صفحه',
        description: '',
        blocks: [
          {
            id: blockId,
            kind: 'RichText',
            visibility: 'All',
            heading: '',
            richDoc: emptyRichTextDoc(),
          },
        ],
      },
      en: { title: '', description: '', blocks: [] },
    }).success,
    false,
  );
});

test('normalizeRichTextDoc strips null/unmapped Tiptap metadata and converts rgb colors to hex', () => {
  const rawFromTiptap = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        attrs: { textAlign: null, dir: 'rtl', extraBogus: true },
        content: [
          {
            type: 'text',
            text: 'متن آزمایشی',
            marks: [
              {
                type: 'textStyle',
                attrs: {
                  fontFamily: "'Vazirmatn', sans-serif",
                  fontSize: '18px',
                  color: 'rgb(37, 99, 235)',
                },
              },
              { type: 'link', attrs: { href: 'javascript:alert(1)', target: '_blank' } },
            ],
          },
        ],
      },
    ],
  };

  const normalized = normalizeRichTextDoc(rawFromTiptap);
  assert.ok(richTextDocSchema.safeParse(normalized).success);
  const textNode = normalized.content[0].content?.[0];
  assert.equal(textNode?.marks?.length, 1);
  assert.deepEqual(textNode?.marks?.[0], {
    type: 'textStyle',
    attrs: { fontFamily: 'Vazirmatn', fontSize: '18px', color: '#2563eb' },
  });

  const mapped = mapRichTextImageUrls(sampleRichDoc(), (url) =>
    url.startsWith('/media/catalog/') ? '/api' + url : url,
  );
  assert.ok(extractRichTextImageUrls(mapped).includes('/api' + catalogImage));
});

test('rich text schema supports mouse-resized pixel images, stickers, resizable emoji nodes, and line heights', () => {
  const resizedDoc: RichTextDoc = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        attrs: { dir: 'rtl', lineHeight: '1.75' },
        content: [
          { type: 'text', text: 'تخفیف ویژه ' },
          { type: 'emoji', attrs: { native: '🔥', sizePx: 64, label: 'fire' } },
          { type: 'inlineSticker', attrs: { stickerId: 'promo-hot', size: 'md', widthPx: 148 } },
        ],
      },
      {
        type: 'image',
        attrs: { src: catalogImage, alt: 'Resized image', width: '420px', align: 'center', rounded: true },
      },
      {
        type: 'sticker',
        attrs: { stickerId: 'trust-original', size: 'lg', widthPx: 240, align: 'center' },
      },
    ],
  };

  assert.ok(richTextDocSchema.safeParse(resizedDoc).success);
  assert.equal(richTextHasContent(resizedDoc), true);
  assert.match(richTextPlainText(resizedDoc), /🔥/);

  // Reject out-of-bounds sizes
  for (const invalid of [
    { type: 'doc', content: [{ type: 'image', attrs: { src: catalogImage, width: '10px' } }] },
    { type: 'doc', content: [{ type: 'image', attrs: { src: catalogImage, width: '5000px' } }] },
    { type: 'doc', content: [{ type: 'sticker', attrs: { stickerId: 'promo-sale', widthPx: 10 } }] },
    { type: 'doc', content: [{ type: 'sticker', attrs: { stickerId: 'promo-sale', widthPx: 900 } }] },
    {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'emoji', attrs: { native: '🔥', sizePx: 400 } }] },
      ],
    },
    {
      type: 'doc',
      content: [
        { type: 'paragraph', attrs: { lineHeight: '9.9' }, content: [{ type: 'text', text: 'bad' }] },
      ],
    },
  ]) {
    assert.equal(richTextDocSchema.safeParse(invalid).success, false);
  }
});
