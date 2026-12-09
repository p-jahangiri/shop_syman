import { lazy, Suspense, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { FileText, Sparkles } from 'lucide-react';
import {
  plainTextToRichTextDoc,
  richTextDocSchema,
  richTextPlainText,
  type RichTextDoc,
} from '@sayman/web-shared/lib/content/rich-text-contract.ts';
import { saymanMediaAdapter } from '../../components/rich-text/adapters/sayman-media-adapter';
import { ProductTextField } from './product-editor-fields';

const LazyRichTextEditor = lazy(() =>
  import('../../components/rich-text/rich-text-editor').then((m) => ({
    default: m.RichTextEditor,
  })),
);

function parseRichTextIfJson(raw: string): RichTextDoc | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed = richTextDocSchema.safeParse(JSON.parse(trimmed));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function ProductDescriptionEditor({
  label,
  help,
  path,
  locale,
  value,
  disabled,
  error,
  onChange,
}: {
  label: string;
  help?: string;
  path: string;
  locale: 'fa' | 'en';
  value: string;
  disabled: boolean;
  error?: string;
  onChange: (next: string) => void;
}) {
  const initialRich = useMemo(() => Boolean(parseRichTextIfJson(value)), [value]);
  const [richMode, setRichMode] = useState(initialRich);
  const effectiveRich = richMode || Boolean(parseRichTextIfJson(value));
  const richDoc = useMemo<RichTextDoc>(() => {
    const existing = parseRichTextIfJson(value);
    if (existing) return existing;
    return plainTextToRichTextDoc(value);
  }, [value]);

  const length = value.length;
  const overLimit = length > 8000;

  return (
    <Box data-field-path={path}>
      <Stack
        direction="row"
        spacing={1}
        sx={{
          mb: 1,
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {label}
        </Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography
            variant="caption"
            color={overLimit ? 'error' : 'text.secondary'}
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {length.toLocaleString('fa-IR')} / ۸٬۰۰۰ نویسه
          </Typography>
          <Button
            size="small"
            type="button"
            variant={!effectiveRich ? 'contained' : 'outlined'}
            disabled={disabled}
            startIcon={<FileText size={14} />}
            onClick={() => {
              if (effectiveRich) {
                const existing = parseRichTextIfJson(value);
                if (existing) onChange(richTextPlainText(existing));
              }
              setRichMode(false);
            }}
          >
            متن ساده
          </Button>
          <Button
            size="small"
            type="button"
            variant={effectiveRich ? 'contained' : 'outlined'}
            disabled={disabled}
            startIcon={<Sparkles size={14} />}
            onClick={() => {
              if (!parseRichTextIfJson(value) && value.trim()) {
                onChange(JSON.stringify(plainTextToRichTextDoc(value)));
              }
              setRichMode(true);
            }}
          >
            ویرایشگر پیشرفته
          </Button>
        </Stack>
      </Stack>

      {effectiveRich ? (
        <Box>
          <Suspense
            fallback={
              <Box
                sx={{
                  p: 2,
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 2,
                  color: 'text.secondary',
                }}
              >
                در حال بارگذاری ویرایشگر پیشرفته…
              </Box>
            }
          >
            <LazyRichTextEditor
              value={richDoc}
              locale={locale}
              disabled={disabled}
              preset="compact"
              minHeight={220}
              placeholder={
                locale === 'fa'
                  ? 'توضیحات تخصصی، مزایا، جدول مقایسه یا تصاویر تکمیلی کالا را بنویسید…'
                  : 'Write detailed product overview, highlights, or comparison tables…'
              }
              mediaAdapter={saymanMediaAdapter}
              onChange={(nextDoc) => {
                onChange(JSON.stringify(nextDoc));
              }}
            />
          </Suspense>
          {(error || overLimit) && (
            <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.75 }}>
              {error || 'حجم توضیحات از سقف ۸٬۰۰۰ نویسه بیشتر شده است؛ محتوا را کوتاه‌تر کنید.'}
            </Typography>
          )}
        </Box>
      ) : (
        <ProductTextField
          label={label}
          help={help}
          path={path}
          disabled={disabled}
          error={error}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          multiline
          minRows={3}
          slotProps={{
            htmlInput: {
              dir: locale === 'en' ? 'ltr' : 'rtl',
              maxLength: 8000,
            },
          }}
        />
      )}
    </Box>
  );
}
