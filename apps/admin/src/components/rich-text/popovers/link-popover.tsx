import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import FormControlLabel from '@mui/material/FormControlLabel';
import Popover from '@mui/material/Popover';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { isSafeRichTextHref } from '@sayman/web-shared/lib/content/rich-text-contract.ts';

const QUICK_ROUTES = [
  { label: 'کاتالوگ کالاها', href: '/catalog' },
  { label: 'وبلاگ', href: '/blog' },
  { label: 'راهنمای خرید', href: '/guides' },
  { label: 'جست‌وجو با بودجه', href: '/budget-finder' },
  { label: 'پشتیبانی', href: '/support' },
];

export function LinkPopover({
  anchorEl,
  initialHref,
  initialNewTab,
  hasActiveLink,
  onClose,
  onApply,
  onRemove,
}: {
  anchorEl: HTMLElement | null;
  initialHref: string;
  initialNewTab: boolean;
  hasActiveLink: boolean;
  onClose: () => void;
  onApply: (href: string, openInNewTab: boolean) => void;
  onRemove: () => void;
}) {
  const open = Boolean(anchorEl);
  const [href, setHref] = useState(initialHref);
  const [newTab, setNewTab] = useState(initialNewTab);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setHref(initialHref);
      setNewTab(initialNewTab);
      setError('');
    }
  }, [open, initialHref, initialNewTab]);

  function submit() {
    const trimmed = href.trim();
    if (!isSafeRichTextHref(trimmed)) {
      setError('لینک معتبر وارد کنید: مسیر داخلی (/catalog)، نشانی https://، ایمیل (mailto:) یا تلفن (tel:).');
      return;
    }
    onApply(trimmed, newTab);
    onClose();
  }

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      transformOrigin={{ vertical: 'top', horizontal: 'center' }}
      slotProps={{ paper: { sx: { width: 350, maxWidth: '94vw', borderRadius: 2.5 } } }}
    >
      <Box sx={{ p: 1.5 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
          درج یا ویرایش پیوند (لینک)
        </Typography>

        {error ? (
          <Alert severity="error" sx={{ mb: 1 }}>
            {error}
          </Alert>
        ) : null}

        <Stack spacing={1.25}>
          <TextField
            size="small"
            fullWidth
            autoFocus
            label="نشانی لینک"
            value={href}
            slotProps={{ htmlInput: { dir: 'ltr', placeholder: '/catalog یا https://example.com' } }}
            onChange={(e) => {
              setHref(e.target.value);
              setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
          />

          <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
            {QUICK_ROUTES.map((route) => (
              <Chip
                key={route.href}
                size="small"
                variant="outlined"
                label={route.label}
                onClick={() => {
                  setHref(route.href);
                  setNewTab(false);
                  setError('');
                }}
              />
            ))}
          </Stack>

          <FormControlLabel
            control={<Checkbox checked={newTab} onChange={(e) => setNewTab(e.target.checked)} />}
            label="باز شدن در تب جدید"
          />

          <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between' }}>
            {hasActiveLink ? (
              <Button
                size="small"
                color="error"
                onClick={() => {
                  onRemove();
                  onClose();
                }}
              >
                حذف لینک
              </Button>
            ) : (
              <span />
            )}
            <Stack direction="row" spacing={0.75}>
              <Button size="small" onClick={onClose}>
                انصراف
              </Button>
              <Button size="small" variant="contained" onClick={submit}>
                اعمال لینک
              </Button>
            </Stack>
          </Stack>
        </Stack>
      </Box>
    </Popover>
  );
}
