import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { Trash2 } from 'lucide-react';
import type { AdminGridLayoutRecord } from '../../api/contracts/dynamic-workspace';

const GRID_KEY_OPTIONS = [
  { key: 'inventory', label: 'جدول موجودی و انبار' },
  { key: 'products', label: 'جدول کالاها و تنوع‌ها' },
  { key: 'orders', label: 'جدول سفارش‌ها' },
  { key: 'customers', label: 'جدول مشتریان' },
  { key: 'returns', label: 'جدول مرجوعی‌ها' },
  { key: 'used-items', label: 'جدول کالای کارکرده' },
  { key: 'serial-inventory', label: 'جدول انبار سریالی / IMEI' },
];

export function DynamicLayoutsTab({
  selectedGridKey,
  layouts,
  loading,
  onSelectGridKey,
  onDeleteLayout,
}: {
  selectedGridKey: string;
  layouts: AdminGridLayoutRecord[];
  loading: boolean;
  onSelectGridKey: (gridKey: string) => void;
  onDeleteLayout: (id: string) => Promise<void>;
}) {
  const [confirmLayout, setConfirmLayout] = useState<AdminGridLayoutRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleConfirmDelete() {
    if (!confirmLayout || deleting) return;
    setDeleting(true);
    try {
      await onDeleteLayout(confirmLayout.id);
      setConfirmLayout(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 2 }}>
          <FormControl size="small" sx={{ minWidth: 260 }}>
            <InputLabel>انتخاب جدول</InputLabel>
            <Select
              label="انتخاب جدول"
              value={selectedGridKey}
              onChange={(e) => onSelectGridKey(e.target.value)}
            >
              {GRID_KEY_OPTIONS.map((item) => (
                <MenuItem key={item.key} value={item.key}>
                  {item.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>نام نما</TableCell>
                <TableCell>دامنه</TableCell>
                <TableCell>پیش‌فرض</TableCell>
                <TableCell>تعداد ستون فعال</TableCell>
                <TableCell align="left">عملیات</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {layouts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                    {loading
                      ? 'در حال بارگذاری...'
                      : 'هنوز نمای ذخیره‌شده‌ای برای این جدول ثبت نشده است. از دکمهٔ «نماهای ذخیره» بالای همان جدول می‌توانید نما ذخیره کنید.'}
                  </TableCell>
                </TableRow>
              ) : (
                layouts.map((layout) => (
                  <TableRow key={layout.id} hover>
                    <TableCell>{layout.layoutName}</TableCell>
                    <TableCell>
                      <Chip size="small" label={layout.isShared ? 'اشتراکی (تیم)' : 'شخصی'} />
                    </TableCell>
                    <TableCell>{layout.isDefault ? 'بله' : 'خیر'}</TableCell>
                    <TableCell>{layout.layout.visibleColumns?.length ?? 'همه'}</TableCell>
                    <TableCell align="left">
                      <IconButton
                        size="small"
                        color="error"
                        aria-label={`حذف نمای ${layout.layoutName}`}
                        onClick={() => setConfirmLayout(layout)}
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Box>
      </CardContent>
      <Dialog
        open={Boolean(confirmLayout)}
        onClose={() => !deleting && setConfirmLayout(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>حذف نمای ذخیره‌شده</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            آیا از حذف نمای «{confirmLayout?.layoutName}» مطمئن هستید؟
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmLayout(null)} disabled={deleting}>
            انصراف
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={deleting}
            onClick={() => void handleConfirmDelete()}
          >
            {deleting ? 'در حال حذف…' : 'تأیید و حذف'}
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}
