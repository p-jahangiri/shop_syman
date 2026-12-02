import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ArrowDown, ArrowUp, RotateCcw, Save } from 'lucide-react';
import type { DynamicMenuGroupOverride } from '../../api/contracts/dynamic-workspace';

export function DynamicMenuTab({
  menuGroups,
  saving,
  onChange,
  onReset,
  onSave,
}: {
  menuGroups: DynamicMenuGroupOverride[];
  saving: boolean;
  onChange: (next: DynamicMenuGroupOverride[]) => void;
  onReset: () => void;
  onSave: () => void;
}) {
  const moveGroup = (index: number, delta: number) => {
    const next = [...menuGroups];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const movePage = (groupIndex: number, pageIndex: number, delta: number) => {
    const next = menuGroups.map((g) => ({ ...g, pages: [...g.pages] }));
    const pages = next[groupIndex].pages;
    const target = pageIndex + delta;
    if (target < 0 || target >= pages.length) return;
    [pages[pageIndex], pages[target]] = [pages[target], pages[pageIndex]];
    onChange(next);
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2 }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            چیدمان و عنوان‌های منوی کناری پنل
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<RotateCcw size={15} />} onClick={onReset}>
              بازنشانی به پیش‌فرض
            </Button>
            <Button
              variant="contained"
              startIcon={<Save size={15} />}
              disabled={saving}
              onClick={onSave}
            >
              ذخیره ساختار منو
            </Button>
          </Stack>
        </Stack>
        <Stack spacing={2}>
          {menuGroups.map((group, gIdx) => (
            <Box
              key={group.id}
              sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.25 }}>
                <TextField
                  size="small"
                  label="عنوان گروه"
                  value={group.label}
                  onChange={(e) => {
                    const next = [...menuGroups];
                    next[gIdx] = { ...group, label: e.target.value };
                    onChange(next);
                  }}
                />
                <IconButton
                  size="small"
                  aria-label="انتقال گروه به بالا"
                  onClick={() => moveGroup(gIdx, -1)}
                  disabled={gIdx === 0}
                >
                  <ArrowUp size={15} />
                </IconButton>
                <IconButton
                  size="small"
                  aria-label="انتقال گروه به پایین"
                  onClick={() => moveGroup(gIdx, 1)}
                  disabled={gIdx === menuGroups.length - 1}
                >
                  <ArrowDown size={15} />
                </IconButton>
              </Stack>
              <Divider sx={{ mb: 1 }} />
              <Stack spacing={1}>
                {group.pages.map((page, pIdx) => (
                  <Stack
                    key={page.id}
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    sx={{ alignItems: { sm: 'center' } }}
                  >
                    <Chip
                      size="small"
                      label={page.id}
                      sx={{ minWidth: 130, fontFamily: 'monospace' }}
                    />
                    <TextField
                      size="small"
                      aria-label={`عنوان منوی ${page.id}`}
                      value={page.label ?? ''}
                      onChange={(e) => {
                        const next = menuGroups.map((g) => ({ ...g, pages: [...g.pages] }));
                        next[gIdx].pages[pIdx] = { ...page, label: e.target.value };
                        onChange(next);
                      }}
                      sx={{ flex: 1 }}
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          size="small"
                          checked={!page.hidden}
                          disabled={page.id === 'dynamic-studio'}
                          onChange={(e) => {
                            const next = menuGroups.map((g) => ({ ...g, pages: [...g.pages] }));
                            next[gIdx].pages[pIdx] = { ...page, hidden: !e.target.checked };
                            onChange(next);
                          }}
                        />
                      }
                      label={page.hidden ? 'مخفی' : 'نمایش'}
                    />
                    <Stack direction="row" spacing={0.5}>
                      <IconButton
                        size="small"
                        aria-label="انتقال صفحه به بالا"
                        onClick={() => movePage(gIdx, pIdx, -1)}
                        disabled={pIdx === 0}
                      >
                        <ArrowUp size={14} />
                      </IconButton>
                      <IconButton
                        size="small"
                        aria-label="انتقال صفحه به پایین"
                        onClick={() => movePage(gIdx, pIdx, 1)}
                        disabled={pIdx === group.pages.length - 1}
                      >
                        <ArrowDown size={14} />
                      </IconButton>
                    </Stack>
                  </Stack>
                ))}
              </Stack>
            </Box>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}
