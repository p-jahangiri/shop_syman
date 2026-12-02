import { useCallback, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Bookmark, BookmarkPlus, Trash2 } from 'lucide-react';
import {
  deleteGridLayout,
  listGridLayouts,
  saveGridLayout,
  type AdminGridLayoutRecord,
  type SavedGridLayoutData,
} from '../../api/contracts/dynamic-workspace';

export function GridLayoutBar({
  gridKey,
  currentLayout,
  onApplyLayout,
  canShare = false,
}: {
  gridKey: string;
  currentLayout: SavedGridLayoutData;
  onApplyLayout: (layout: SavedGridLayoutData) => void;
  canShare?: boolean;
}) {
  const [layouts, setLayouts] = useState<AdminGridLayoutRecord[]>([]);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await listGridLayouts(gridKey);
      setLayouts(res.items);
    } catch {
      // Ignore if endpoint unavailable.
    }
  }, [gridKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await saveGridLayout(gridKey, null, {
        layoutName: name.trim(),
        layout: currentLayout,
        isDefault,
        isShared: canShare ? isShared : false,
      });
      setName('');
      setIsDefault(false);
      setIsShared(false);
      setDialogOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
      <Button
        size="small"
        variant="outlined"
        startIcon={<Bookmark size={15} />}
        onClick={(e) => setAnchorEl(e.currentTarget)}
      >
        نماهای ذخیره ({layouts.length})
      </Button>
      <Button
        size="small"
        variant="text"
        startIcon={<BookmarkPlus size={15} />}
        onClick={() => setDialogOpen(true)}
      >
        ذخیره نما
      </Button>

      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
        {layouts.length === 0 ? (
          <MenuItem disabled>هنوز نمایی ذخیره نشده است</MenuItem>
        ) : (
          layouts.map((item) => (
            <MenuItem
              key={item.id}
              sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, minWidth: 220 }}
              onClick={() => {
                onApplyLayout(item.layout);
                setAnchorEl(null);
              }}
            >
              <Stack>
                <Typography variant="body2" sx={{ fontWeight: item.isDefault ? 700 : 400 }}>
                  {item.layoutName}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {item.isShared ? 'اشتراکی تیم' : 'شخصی'}
                </Typography>
              </Stack>
              <IconButton
                size="small"
                color="error"
                onClick={async (e) => {
                  e.stopPropagation();
                  await deleteGridLayout(gridKey, item.id);
                  await load();
                }}
              >
                <Trash2 size={14} />
              </IconButton>
            </MenuItem>
          ))
        )}
      </Menu>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>ذخیره نمای فعلی جدول</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <TextField
              size="small"
              label="نام نما"
              placeholder="مثلاً: نمای کنترل موجودی"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <FormControlLabel
              control={
                <Checkbox checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
              }
              label="تنظیم به‌عنوان نمای پیش‌فرض"
            />
            {canShare ? (
              <FormControlLabel
                control={
                  <Checkbox checked={isShared} onChange={(e) => setIsShared(e.target.checked)} />
                }
                label="اشتراک‌گذاری با همه اعضای تیم"
              />
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>انصراف</Button>
          <Button variant="contained" disabled={saving || !name.trim()} onClick={handleSave}>
            ذخیره
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
