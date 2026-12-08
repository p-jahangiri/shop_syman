import { Fragment, type CSSProperties, type ReactNode } from 'react';
import {
  resolveRichTextFontCss,
  type RichTextCalloutTone,
} from '../../lib/content/rich-text-assets';
import type {
  RichTextDoc,
  RichTextMark,
  RichTextNode,
} from '../../lib/content/rich-text-contract';
import { BuiltinStickerBadge } from './rich-text-stickers';

const CALLOUT_LABELS: Record<RichTextCalloutTone, { fa: string; en: string; icon: string }> = {
  info: { fa: 'اطلاعات', en: 'Info', icon: 'ℹ️' },
  tip: { fa: 'نکتهٔ کاربردی', en: 'Tip', icon: '💡' },
  success: { fa: 'مزیت و تأیید', en: 'Highlight', icon: '✅' },
  warning: { fa: 'توجه و هشدار', en: 'Warning', icon: '⚠️' },
  promo: { fa: 'پیشنهاد ویژه', en: 'Special Offer', icon: '✨' },
};

export interface RichTextViewProps {
  doc: RichTextDoc;
  locale: 'fa' | 'en';
  link?: (href: string, children: ReactNode) => ReactNode;
  canLink?: (href: string) => boolean;
  resolveImageSrc?: (src: string) => string;
  className?: string;
}

function renderMarks(
  text: string,
  marks: RichTextMark[] | undefined,
  linkRenderer?: (href: string, children: ReactNode) => ReactNode,
  canLink?: (href: string) => boolean,
): ReactNode {
  if (!marks || marks.length === 0) return text;
  return marks.reduce<ReactNode>((acc, mark, index) => {
    const key = `m-${index}`;
    switch (mark.type) {
      case 'bold':
        return <strong key={key}>{acc}</strong>;
      case 'italic':
        return <em key={key}>{acc}</em>;
      case 'underline':
        return <u key={key}>{acc}</u>;
      case 'strike':
        return <s key={key}>{acc}</s>;
      case 'code':
        return (
          <code key={key} className="rt-inline-code">
            {acc}
          </code>
        );
      case 'subscript':
        return <sub key={key}>{acc}</sub>;
      case 'superscript':
        return <sup key={key}>{acc}</sup>;
      case 'highlight': {
        const bg = mark.attrs?.color ?? '#fef08a';
        return (
          <mark key={key} className="rt-highlight" style={{ backgroundColor: bg }}>
            {acc}
          </mark>
        );
      }
      case 'textStyle': {
        const style: CSSProperties = {};
        const fontCss = resolveRichTextFontCss(mark.attrs?.fontFamily);
        if (fontCss) style.fontFamily = fontCss;
        if (mark.attrs?.fontSize) style.fontSize = mark.attrs.fontSize;
        if (mark.attrs?.color) style.color = mark.attrs.color;
        if (Object.keys(style).length === 0) return acc;
        return (
          <span key={key} style={style}>
            {acc}
          </span>
        );
      }
      case 'link': {
        const href = mark.attrs.href;
        const isInternal = href.startsWith('/');
        if (isInternal && canLink && !canLink(href)) return acc;
        if (isInternal && linkRenderer) {
          return <Fragment key={key}>{linkRenderer(href, acc)}</Fragment>;
        }
        const openNewTab = mark.attrs.target === '_blank' || !isInternal;
        return (
          <a
            key={key}
            href={href}
            className="rt-link"
            target={openNewTab ? '_blank' : undefined}
            rel={openNewTab ? 'noopener noreferrer' : mark.attrs.rel ?? undefined}
          >
            {acc}
          </a>
        );
      }
      default:
        return acc;
    }
  }, text);
}

function blockStyle(attrs?: Record<string, unknown>): CSSProperties | undefined {
  const style: CSSProperties = {};
  const align = attrs?.textAlign;
  if (align === 'left' || align === 'center' || align === 'right' || align === 'justify') {
    style.textAlign = align;
  }
  const lineHeight = attrs?.lineHeight;
  if (typeof lineHeight === 'string' && lineHeight) {
    style.lineHeight = lineHeight;
  }
  return Object.keys(style).length > 0 ? style : undefined;
}

function blockDir(attrs?: Record<string, unknown>): 'rtl' | 'ltr' | 'auto' | undefined {
  const dir = attrs?.dir;
  if (dir === 'rtl' || dir === 'ltr' || dir === 'auto') return dir;
  return undefined;
}

function renderSticker(
  attrs: Record<string, unknown> | undefined,
  locale: 'fa' | 'en',
  inline: boolean,
  resolveImageSrc?: (src: string) => string,
): ReactNode {
  if (!attrs) return null;
  const size =
    attrs.size === 'sm' || attrs.size === 'md' || attrs.size === 'lg' ? attrs.size : 'md';
  const widthPx =
    typeof attrs.widthPx === 'number' && attrs.widthPx >= 24 && attrs.widthPx <= 480
      ? attrs.widthPx
      : undefined;
  const label = typeof attrs.label === 'string' ? attrs.label : undefined;
  const stickerId = typeof attrs.stickerId === 'string' ? attrs.stickerId : undefined;
  const src = typeof attrs.src === 'string' ? attrs.src : undefined;

  let content: ReactNode = null;
  if (stickerId) {
    content = (
      <BuiltinStickerBadge
        stickerId={stickerId}
        locale={locale}
        size={size}
        inline={inline}
        customLabel={label}
        widthPx={widthPx}
      />
    );
  } else if (src) {
    const resolved = resolveImageSrc ? resolveImageSrc(src) : src;
    content = (
      <img
        src={resolved}
        alt={label ?? (locale === 'fa' ? 'استیکر' : 'Sticker')}
        className={`rt-custom-sticker rt-custom-sticker-${size} ${inline ? 'rt-custom-sticker-inline' : ''}`}
        style={
          widthPx
            ? { width: `${widthPx}px`, height: 'auto', maxWidth: '100%' }
            : undefined
        }
        loading="lazy"
        decoding="async"
      />
    );
  }
  if (!content) return null;
  if (inline) return content;

  const align =
    attrs.align === 'start' || attrs.align === 'center' || attrs.align === 'end'
      ? attrs.align
      : 'center';
  return <div className={`rt-sticker-block rt-align-${align}`}>{content}</div>;
}

function renderNode(
  node: RichTextNode,
  key: string,
  locale: 'fa' | 'en',
  linkRenderer?: (href: string, children: ReactNode) => ReactNode,
  canLink?: (href: string) => boolean,
  resolveImageSrc?: (src: string) => string,
): ReactNode {
  const children = node.content?.map((child, idx) =>
    renderNode(child, `${key}-${idx}`, locale, linkRenderer, canLink, resolveImageSrc),
  );

  switch (node.type) {
    case 'text':
      return (
        <Fragment key={key}>
          {renderMarks(node.text ?? '', node.marks, linkRenderer, canLink)}
        </Fragment>
      );
    case 'hardBreak':
      return <br key={key} />;
    case 'emoji': {
      const native = typeof node.attrs?.native === 'string' ? node.attrs.native : '';
      if (!native) return null;
      const sizePx =
        typeof node.attrs?.sizePx === 'number' &&
        node.attrs.sizePx >= 16 &&
        node.attrs.sizePx <= 160
          ? node.attrs.sizePx
          : 28;
      const label = typeof node.attrs?.label === 'string' ? node.attrs.label : native;
      return (
        <span
          key={key}
          className="rt-emoji-node"
          role="img"
          aria-label={label}
          style={{ fontSize: `${sizePx}px` }}
        >
          {native}
        </span>
      );
    }
    case 'inlineSticker':
      return (
        <Fragment key={key}>
          {renderSticker(node.attrs, locale, true, resolveImageSrc)}
        </Fragment>
      );
    case 'sticker':
      return (
        <Fragment key={key}>
          {renderSticker(node.attrs, locale, false, resolveImageSrc)}
        </Fragment>
      );
    case 'paragraph':
      return (
        <p key={key} style={blockStyle(node.attrs)} dir={blockDir(node.attrs)}>
          {children && children.length > 0 ? children : <br />}
        </p>
      );
    case 'heading': {
      const level = Number(node.attrs?.level ?? 2);
      const props = {
        style: blockStyle(node.attrs),
        dir: blockDir(node.attrs),
      };
      if (level === 1) return <h2 key={key} className="rt-h1" {...props}>{children}</h2>;
      if (level === 2) return <h2 key={key} className="rt-h2" {...props}>{children}</h2>;
      if (level === 3) return <h3 key={key} className="rt-h3" {...props}>{children}</h3>;
      return <h4 key={key} className="rt-h4" {...props}>{children}</h4>;
    }
    case 'blockquote':
      return (
        <blockquote key={key} className="rt-blockquote" dir={blockDir(node.attrs)}>
          {children}
        </blockquote>
      );
    case 'callout': {
      const tone = (node.attrs?.tone as RichTextCalloutTone) || 'info';
      const meta = CALLOUT_LABELS[tone] ?? CALLOUT_LABELS.info;
      const customTitle =
        typeof node.attrs?.title === 'string' && node.attrs.title.trim()
          ? node.attrs.title.trim()
          : locale === 'fa'
            ? meta.fa
            : meta.en;
      return (
        <aside
          key={key}
          className={`rt-callout rt-callout-${tone}`}
          dir={blockDir(node.attrs)}
        >
          <div className="rt-callout-title">
            <span aria-hidden="true">{meta.icon}</span>
            <span>{customTitle}</span>
          </div>
          <div className="rt-callout-body">{children}</div>
        </aside>
      );
    }
    case 'bulletList':
      return (
        <ul key={key} className="rt-bullet-list" dir={blockDir(node.attrs)}>
          {children}
        </ul>
      );
    case 'orderedList': {
      const start =
        typeof node.attrs?.start === 'number' && node.attrs.start > 1
          ? node.attrs.start
          : undefined;
      return (
        <ol key={key} className="rt-ordered-list" start={start} dir={blockDir(node.attrs)}>
          {children}
        </ol>
      );
    }
    case 'listItem':
      return <li key={key}>{children}</li>;
    case 'taskList':
      return (
        <ul key={key} className="rt-task-list" dir={blockDir(node.attrs)}>
          {children}
        </ul>
      );
    case 'taskItem': {
      const checked = Boolean(node.attrs?.checked);
      return (
        <li key={key} className={`rt-task-item ${checked ? 'is-checked' : ''}`}>
          <span className="rt-task-box" aria-hidden="true">
            {checked ? '✓' : ''}
          </span>
          <div className="rt-task-content">{children}</div>
        </li>
      );
    }
    case 'codeBlock': {
      const language =
        typeof node.attrs?.language === 'string' && node.attrs.language
          ? node.attrs.language
          : undefined;
      return (
        <pre key={key} className="rt-code-block" dir="ltr" data-language={language}>
          <code>{children}</code>
        </pre>
      );
    }
    case 'horizontalRule':
      return <hr key={key} className="rt-divider" />;
    case 'image': {
      const rawSrc = typeof node.attrs?.src === 'string' ? node.attrs.src : '';
      if (!rawSrc) return null;
      const src = resolveImageSrc ? resolveImageSrc(rawSrc) : rawSrc;
      const alt = typeof node.attrs?.alt === 'string' ? node.attrs.alt : '';
      const caption = typeof node.attrs?.caption === 'string' ? node.attrs.caption : '';
      const width = typeof node.attrs?.width === 'string' ? node.attrs.width : '100%';
      const align =
        node.attrs?.align === 'start' ||
        node.attrs?.align === 'center' ||
        node.attrs?.align === 'end'
          ? node.attrs.align
          : 'center';
      const rounded = node.attrs?.rounded !== false;
      const figureStyle: CSSProperties =
        width && width !== 'auto' ? { width, maxWidth: '100%' } : { maxWidth: '100%' };
      return (
        <figure key={key} className={`rt-figure rt-align-${align}`}>
          <div className="rt-figure-inner" style={figureStyle}>
            <img
              src={src}
              alt={alt}
              className={`rt-image ${rounded ? 'rt-image-rounded' : ''}`}
              loading="lazy"
              decoding="async"
            />
            {caption ? <figcaption className="rt-figcaption">{caption}</figcaption> : null}
          </div>
        </figure>
      );
    }
    case 'table':
      return (
        <div key={key} className="rt-table-wrap">
          <table className="rt-table">
            <tbody>{children}</tbody>
          </table>
        </div>
      );
    case 'tableRow':
      return <tr key={key}>{children}</tr>;
    case 'tableHeader': {
      const colSpan =
        typeof node.attrs?.colspan === 'number' && node.attrs.colspan > 1
          ? node.attrs.colspan
          : undefined;
      const rowSpan =
        typeof node.attrs?.rowspan === 'number' && node.attrs.rowspan > 1
          ? node.attrs.rowspan
          : undefined;
      const colWidths = Array.isArray(node.attrs?.colwidth)
        ? (node.attrs.colwidth as number[])
        : undefined;
      const widthSum =
        colWidths && colWidths.length > 0 ? colWidths.reduce((a, b) => a + b, 0) : undefined;
      return (
        <th
          key={key}
          colSpan={colSpan}
          rowSpan={rowSpan}
          style={widthSum ? { width: `${widthSum}px` } : undefined}
        >
          {children}
        </th>
      );
    }
    case 'tableCell': {
      const colSpan =
        typeof node.attrs?.colspan === 'number' && node.attrs.colspan > 1
          ? node.attrs.colspan
          : undefined;
      const rowSpan =
        typeof node.attrs?.rowspan === 'number' && node.attrs.rowspan > 1
          ? node.attrs.rowspan
          : undefined;
      const colWidths = Array.isArray(node.attrs?.colwidth)
        ? (node.attrs.colwidth as number[])
        : undefined;
      const widthSum =
        colWidths && colWidths.length > 0 ? colWidths.reduce((a, b) => a + b, 0) : undefined;
      return (
        <td
          key={key}
          colSpan={colSpan}
          rowSpan={rowSpan}
          style={widthSum ? { width: `${widthSum}px` } : undefined}
        >
          {children}
        </td>
      );
    }
    default:
      return null;
  }
}

export function RichTextView({
  doc,
  locale,
  link,
  canLink,
  resolveImageSrc,
  className,
}: RichTextViewProps) {
  return (
    <div
      className={className ? `rt-content ${className}` : 'rt-content'}
      lang={locale}
      dir={locale === 'fa' ? 'rtl' : 'ltr'}
    >
      {doc.content.map((node, index) =>
        renderNode(node, `n-${index}`, locale, link, canLink, resolveImageSrc),
      )}
    </div>
  );
}
