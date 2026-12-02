import { useCallback, useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Bookmark, BookmarkPlus, Columns3, Download, RotateCcw, Trash2 } from 'lucide-react';
import {
  deleteGridLayout,
  listGridLayouts,
  saveGridLayout,
  type AdminGridLayoutRecord,
  type SavedGridLayoutData,
} from '../../api/contracts/dynamic-workspace';

export type GridLayoutColumnOption = {
  key: string;
  label: string;
};

export function GridLayoutBar({
  gridKey,
  currentLayout,
  onApplyLayout,
  canShare = false,
  columns,
  hiddenColumns,
  onToggleColumn,
  onResetColumns,
  onExportCsv,
}: {
  gridKey: string;
  currentLayout: SavedGridLayoutData;
  onApplyLayout: (layout: SavedGridLayoutData) => void;
  canShare?: boolean;
  columns?: readonly GridLayoutColumnOption[];
  hiddenColumns?: ReadonlySet<string>;
  onToggleColumn?: (key: string) => void;
  onResetColumns?: () => void;
  onExportCsv?: () => void;
}) {
  const [layouts, setLayouts] = useState<AdminGridLayoutRecord[]>([]);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [columnsAnchorEl, setColumnsAnchorEl] = useState<HTMLElement | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const appliedDefaultRef = useRef(false);
  const applyRef = useRef(onApplyLayout);
  applyRef.current = onApplyLayout;

  const load = useCallback(async () => {
    try {
      const res = await listGridLayouts(gridKey);
      setLayouts(res.items);
      if (!appliedDefaultRef.current) {
        appliedDefaultRef.current = true;
        const defaultLayout = res.items.find((item) => item.isDefault);
        if (defaultLayout?.layout) {
          applyRef.current(defaultLayout.layout);
        }
      }
    } catch {
      // Non-blocking: core table remains usable if layout metadata is unavailable.
    }
  }, [gridKey]);

  useEffect(() => {
    appliedDefaultRef.current = false;
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیرهٔ نمای جدول ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
      {columns && hiddenColumns && onToggleColumn ? (
        <>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Columns3 size={15} />}
            onClick={(e) => setColumnsAnchorEl(e.currentTarget)}
          >
            ستون‌ها ({columns.length - hiddenColumns.size}/{columns.length})
          </Button>
          <Menu
            anchorEl={columnsAnchorEl}
            open={Boolean(columnsAnchorEl)}
            onClose={() => setColumnsAnchorEl(null)}
          >
            {columns.map((col) => {
              const visible = !hiddenColumns.has(col.key);
              return (
                <MenuItem
                  key={col.key}
                  dense
                  onClick={() => onToggleColumn(col.key)}
                  sx={{ minWidth: 200 }}
                >
                  <Checkbox checked={visible} size="small" sx={{ p: 0.5, mr: 0.75 }} />
                  <Typography variant="body2">{col.label}</Typography>
                </MenuItem>
              );
            })}
            {onResetColumns ? (
              <>
                <Divider />
                <MenuItem
                  dense
                  onClick={() => {
                    onResetColumns();
                    setColumnsAnchorEl(null);
                  }}
                >
                  <RotateCcw size={14} style={{ marginInlineEnd: 8 }} />
                  <Typography variant="body2">نمایش همهٔ ستون‌ها</Typography>
                </MenuItem>
              </>
            ) : null}
          </Menu>
        </>
      ) : null}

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
        onClick={() => {
          setError(null);
          setDialogOpen(true);
        }}
      >
        ذخیره نما
      </Button>
      {onExportCsv ? (
        <Button
          size="small"
          variant="text"
          startIcon={<Download size={15} />}
          onClick={onExportCsv}
        >
          خروجی CSV
        </Button>
      ) : null}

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
                aria-label={`حذف نمای ${item.layoutName}`}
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
            {error ? <Alert severity="error">{error}</Alert> : null}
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
