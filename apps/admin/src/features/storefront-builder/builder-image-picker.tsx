import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import IconButton from '@mui/material/IconButton';
import Popover from '@mui/material/Popover';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { ImageEditor } from '../media/media';

const BUILTIN_STORE_IMAGES: Array<{ url: string; label: string }> = [
  { url: '/products/phone-titanium.svg', label: 'گوشی تیتانیوم' },
  { url: '/products/phone-silver.svg', label: 'گوشی نقره‌ای' },
  { url: '/products/phone-green.svg', label: 'گوشی سبز' },
  { url: '/products/laptop.svg', label: 'لپ‌تاپ روشن' },
  { url: '/products/laptop-dark.svg', label: 'لپ‌تاپ تیره' },
  { url: '/products/headphones.svg', label: 'هدفون بی‌سیم' },
  { url: '/products/console.svg', label: 'کنسول بازی' },
  { url: '/products/controller.svg', label: 'دسته بازی' },
  { url: '/products/powerbank.svg', label: 'پاوربانک' },
  { url: '/products/charger.svg', label: 'شارژر سریع' },
  { url: '/products/cable.svg', label: 'کابل شارژ' },
];

export function BuilderImagePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: string;
  onChange: (nextUrl: string | undefined) => void;
}) {
  const [galleryAnchor, setGalleryAnchor] = useState<HTMLElement | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  return (
    <Stack spacing={0.75}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        {value ? (
          <Box
            component="img"
            src={value}
            alt={label}
            sx={{
              width: 44,
              height: 44,
              borderRadius: 1.5,
              objectFit: 'contain',
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'action.hover',
              p: 0.35,
              flexShrink: 0,
            }}
          />
        ) : null}
        <TextField
          size="small"
          fullWidth
          label={label}
          value={value ?? ''}
          slotProps={{ htmlInput: { dir: 'ltr', placeholder: '/products/phone-titanium.svg' } }}
          onChange={(e) => onChange(e.target.value || undefined)}
        />
        {value ? (
          <Tooltip title="حذف تصویر">
            <IconButton size="small" color="error" onClick={() => onChange(undefined)}>
              <Trash2 size={15} />
            </IconButton>
          </Tooltip>
        ) : null}
      </Stack>

      <Stack direction="row" spacing={0.75}>
        <Button
          size="small"
          variant="outlined"
          startIcon={<ImageIcon size={14} />}
          onClick={(e) => setGalleryAnchor(e.currentTarget)}
        >
          گالری آماده
        </Button>
        <Button
          size="small"
          variant={showUpload ? 'contained' : 'outlined'}
          startIcon={<Upload size={14} />}
          onClick={() => setShowUpload((v) => !v)}
        >
          آپلود تصویر
        </Button>
      </Stack>

      <Collapse in={showUpload} unmountOnExit>
        <Box
          sx={{
            p: 1,
            borderRadius: 1.5,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.default',
          }}
        >
          <ImageEditor
            label={`آپلود ${label}`}
            max={1}
            allowExternal={false}
            value={value ? [value] : []}
            onChange={(urls) => {
              onChange(urls[0] || undefined);
              if (urls[0]) setShowUpload(false);
            }}
          />
        </Box>
      </Collapse>

      <Popover
        open={Boolean(galleryAnchor)}
        anchorEl={galleryAnchor}
        onClose={() => setGalleryAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Box sx={{ p: 1.5, width: 300 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontWeight: 700, mb: 1, display: 'block' }}
          >
            انتخاب سریع از تصاویر آمادهٔ فروشگاه
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 0.75,
            }}
          >
            {BUILTIN_STORE_IMAGES.map((item) => {
              const active = value === item.url;
              return (
                <Box
                  key={item.url}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    onChange(item.url);
                    setGalleryAnchor(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onChange(item.url);
                      setGalleryAnchor(null);
                    }
                  }}
                  sx={{
                    p: 0.75,
                    borderRadius: 1.5,
                    cursor: 'pointer',
                    textAlign: 'center',
                    border: '1.5px solid',
                    borderColor: active ? 'primary.main' : 'divider',
                    bgcolor: active ? 'action.selected' : 'transparent',
                  }}
                >
                  <Box
                    component="img"
                    src={item.url}
                    alt={item.label}
                    sx={{
                      width: 48,
                      height: 48,
                      objectFit: 'contain',
                      display: 'block',
                      mx: 'auto',
                    }}
                  />
                  <Typography
                    variant="caption"
                    noWrap
                    sx={{ display: 'block', mt: 0.35, fontSize: '0.68rem' }}
                  >
                    {item.label}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
      </Popover>
    </Stack>
  );
}
