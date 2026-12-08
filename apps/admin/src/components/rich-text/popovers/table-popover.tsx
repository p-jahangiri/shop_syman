import { useState } from 'react';
import type { Editor } from '@tiptap/core';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Popover from '@mui/material/Popover';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

const GRID_ROWS = 6;
const GRID_COLS = 6;

export function TablePopover({
  anchorEl,
  editor,
  onClose,
}: {
  anchorEl: HTMLElement | null;
  editor: Editor;
  onClose: () => void;
}) {
  const open = Boolean(anchorEl);
  const [hover, setHover] = useState<{ r: number; c: number }>({ r: 3, c: 3 });
  const inTable = editor.isActive('table');

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      transformOrigin={{ vertical: 'top', horizontal: 'center' }}
      slotProps={{ paper: { sx: { width: 280, borderRadius: 2.5 } } }}
    >
      <Box sx={{ p: 1.5 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
          درج جدول ({hover.r.toLocaleString('fa-IR')} × {hover.c.toLocaleString('fa-IR')})
        </Typography>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: `repeat(${GRID_COLS}, 24px)`,
            gap: 0.5,
            justifyContent: 'center',
            mb: 1.25,
          }}
          dir="ltr"
        >
          {Array.from({ length: GRID_ROWS }, (_, rIdx) =>
            Array.from({ length: GRID_COLS }, (_, cIdx) => {
              const r = rIdx + 1;
              const c = cIdx + 1;
              const active = r <= hover.r && c <= hover.c;
              return (
                <Box
                  key={`${r}-${c}`}
                  component="button"
                  type="button"
                  aria-label={`${r} by ${c} table`}
                  onMouseEnter={() => setHover({ r, c })}
                  onFocus={() => setHover({ r, c })}
                  onClick={() => {
                    editor
                      .chain()
                      .focus()
                      .insertTable({ rows: r, cols: c, withHeaderRow: true })
                      .run();
                    onClose();
                  }}
                  sx={{
                    width: 24,
                    height: 24,
                    borderRadius: 0.75,
                    border: '1px solid',
                    borderColor: active ? 'primary.main' : 'divider',
                    bgcolor: active ? 'primary.main' : 'background.default',
                    opacity: active ? 0.85 : 1,
                    cursor: 'pointer',
                    p: 0,
                  }}
                />
              );
            }),
          )}
        </Box>

        {inTable ? (
          <>
            <Divider sx={{ my: 1 }} />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
              مدیریت جدول فعلی:
            </Typography>
            <Stack spacing={0.5}>
              <Stack direction="row" spacing={0.5}>
                <Button
                  size="small"
                  fullWidth
                  variant="outlined"
                  onClick={() => {
                    editor.chain().focus().addRowAfter().run();
                    onClose();
                  }}
                >
                  + سطر پایین
                </Button>
                <Button
                  size="small"
                  fullWidth
                  variant="outlined"
                  onClick={() => {
                    editor.chain().focus().addColumnAfter().run();
                    onClose();
                  }}
                >
                  + ستون بعد
                </Button>
              </Stack>
              <Stack direction="row" spacing={0.5}>
                <Button
                  size="small"
                  fullWidth
                  variant="outlined"
                  color="warning"
                  onClick={() => {
                    editor.chain().focus().deleteRow().run();
                    onClose();
                  }}
                >
                  حذف سطر
                </Button>
                <Button
                  size="small"
                  fullWidth
                  variant="outlined"
                  color="warning"
                  onClick={() => {
                    editor.chain().focus().deleteColumn().run();
                    onClose();
                  }}
                >
                  حذف ستون
                </Button>
              </Stack>
              <Stack direction="row" spacing={0.5}>
                <Button
                  size="small"
                  fullWidth
                  variant="outlined"
                  onClick={() => {
                    editor.chain().focus().toggleHeaderRow().run();
                    onClose();
                  }}
                >
                  تغییر سرستون
                </Button>
                <Button
                  size="small"
                  fullWidth
                  variant="outlined"
                  onClick={() => {
                    editor.chain().focus().mergeOrSplit().run();
                    onClose();
                  }}
                >
                  ادغام / تفکیک
                </Button>
              </Stack>
              <Button
                size="small"
                fullWidth
                color="error"
                onClick={() => {
                  editor.chain().focus().deleteTable().run();
                  onClose();
                }}
              >
                حذف کل جدول
              </Button>
            </Stack>
          </>
        ) : null}
      </Box>
    </Popover>
  );
}
