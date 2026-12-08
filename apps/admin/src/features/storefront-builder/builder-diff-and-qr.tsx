import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import Popover from '@mui/material/Popover';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Check, Copy, ExternalLink, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { BLOCK_LABELS } from './builder-presets';
import { computeBuilderDiff, type BuilderDiffSummary } from './builder-diff-model';

export { computeBuilderDiff, type BuilderDiffSummary };

export function VisualDiffDialog({
  open,
  diff,
  onClose,
  onConfirmApply,
}: {
  open: boolean;
  diff: BuilderDiffSummary;
  onClose: () => void;
  onConfirmApply: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>بازبینی تغییرات صفحه‌ساز بصری</DialogTitle>
      <DialogContent dividers>
        {diff.totalChanges === 0 ? (
          <Typography variant="body2" color="text.secondary">
            هیچ تغییری نسبت به پیش‌نویس اولیه انجام نشده است.
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
              {diff.added.length > 0 ? (
                <Chip
                  size="small"
                  color="success"
                  label={`+${diff.added.length.toLocaleString('fa-IR')} بخش جدید`}
                />
              ) : null}
              {diff.removed.length > 0 ? (
                <Chip
                  size="small"
                  color="error"
                  label={`-${diff.removed.length.toLocaleString('fa-IR')} بخش حذف‌شده`}
                />
              ) : null}
              {diff.modified.length > 0 ? (
                <Chip
                  size="small"
                  color="warning"
                  label={`${diff.modified.length.toLocaleString('fa-IR')} بخش ویرایش‌شده`}
                />
              ) : null}
              {diff.reordered ? (
                <Chip size="small" color="info" label="تغییر ترتیب بخش‌ها" />
              ) : null}
              {diff.heroChanged ? (
                <Chip size="small" color="primary" label="ویرایش بنر اصلی" />
              ) : null}
              {diff.announcementChanged ? (
                <Chip size="small" color="primary" label="ویرایش نوار اعلان" />
              ) : null}
              {diff.appearanceChanged ? (
                <Chip size="small" color="primary" label="تغییر ظاهر و چیدمان" />
              ) : null}
            </Stack>

            {diff.added.length > 0 ? (
              <Box>
                <Typography variant="caption" color="success.main" sx={{ fontWeight: 700 }}>
                  بخش‌های اضافه‌شده:
                </Typography>
                {diff.added.map((b) => (
                  <Typography key={b.id} variant="body2">
                    + {b.title || BLOCK_LABELS[b.kind]} ({BLOCK_LABELS[b.kind]})
                  </Typography>
                ))}
              </Box>
            ) : null}

            {diff.modified.length > 0 ? (
              <Box>
                <Typography variant="caption" color="warning.main" sx={{ fontWeight: 700 }}>
                  بخش‌های ویرایش‌شده:
                </Typography>
                {diff.modified.map((b) => (
                  <Typography key={b.id} variant="body2">
                    ✎ {b.title || BLOCK_LABELS[b.kind]} ({BLOCK_LABELS[b.kind]})
                  </Typography>
                ))}
              </Box>
            ) : null}

            {diff.removed.length > 0 ? (
              <Box>
                <Typography variant="caption" color="error.main" sx={{ fontWeight: 700 }}>
                  بخش‌های حذف‌شده:
                </Typography>
                {diff.removed.map((b) => (
                  <Typography key={b.id} variant="body2">
                    − {b.title || BLOCK_LABELS[b.kind]} ({BLOCK_LABELS[b.kind]})
                  </Typography>
                ))}
              </Box>
            ) : null}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ادامهٔ ویرایش</Button>
        <Button variant="contained" onClick={onConfirmApply}>
          تأیید و اعمال در پیش‌نویس
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function SharePreviewPopover({
  anchorEl,
  previewUrl,
  storefrontUrl,
  onClose,
}: {
  anchorEl: HTMLElement | null;
  previewUrl: string;
  storefrontUrl: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(storefrontUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <Popover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      transformOrigin={{ vertical: 'top', horizontal: 'center' }}
    >
      <Stack spacing={1.5} sx={{ p: 2, width: 290, alignItems: 'center', textAlign: 'center' }}>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
          <QrCode size={16} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            پیش‌نمایش موبایل و اشتراک‌گذاری
          </Typography>
        </Stack>
        <Box
          sx={{
            p: 1.5,
            borderRadius: 2,
            bgcolor: '#ffffff',
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <QRCodeSVG value={storefrontUrl} size={156} />
        </Box>
        <Typography variant="caption" color="text.secondary">
          کد QR را برای بررسی صفحهٔ فروشگاه در موبایل اسکن کنید یا نشانی زیر را کپی کنید.
        </Typography>
        <TextField
          size="small"
          fullWidth
          value={storefrontUrl}
          slotProps={{ htmlInput: { readOnly: true, dir: 'ltr' } }}
        />
        <Divider flexItem />
        <Stack direction="row" spacing={1} sx={{ width: '100%' }}>
          <Button
            size="small"
            fullWidth
            variant="outlined"
            startIcon={copied ? <Check size={14} /> : <Copy size={14} />}
            onClick={() => void copyLink()}
          >
            {copied ? 'کپی شد' : 'کپی لینک'}
          </Button>
          <Button
            size="small"
            fullWidth
            variant="contained"
            startIcon={<ExternalLink size={14} />}
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            پیش‌نمایش
          </Button>
        </Stack>
      </Stack>
    </Popover>
  );
}
