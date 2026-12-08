import { useEffect, useMemo, useState } from 'react';
import type { Editor } from '@tiptap/core';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { ChevronDown, ChevronUp, Replace, X } from 'lucide-react';

interface TextMatch {
  from: number;
  to: number;
}

function findMatches(editor: Editor, query: string): TextMatch[] {
  const q = query.trim();
  if (!q) return [];
  const lower = q.toLowerCase();
  const results: TextMatch[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    const textLower = node.text.toLowerCase();
    let idx = textLower.indexOf(lower);
    while (idx !== -1) {
      results.push({ from: pos + idx, to: pos + idx + q.length });
      idx = textLower.indexOf(lower, idx + q.length);
    }
  });
  return results;
}

export function FindReplaceBar({
  editor,
  onClose,
}: {
  editor: Editor;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const bump = () => setRevision((r) => r + 1);
    editor.on('update', bump);
    return () => {
      editor.off('update', bump);
    };
  }, [editor]);

  const matches = useMemo(
    () => findMatches(editor, query),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editor, query, revision],
  );

  function selectMatch(index: number) {
    if (matches.length === 0) return;
    const safe = ((index % matches.length) + matches.length) % matches.length;
    setActiveIndex(safe);
    const target = matches[safe];
    editor.chain().focus().setTextSelection({ from: target.from, to: target.to }).run();
  }

  function replaceOne() {
    if (matches.length === 0) return;
    const safe = ((activeIndex % matches.length) + matches.length) % matches.length;
    const target = matches[safe];
    editor
      .chain()
      .focus()
      .insertContentAt({ from: target.from, to: target.to }, replacement)
      .run();
    setRevision((r) => r + 1);
  }

  function replaceAll() {
    if (matches.length === 0) return;
    const tr = editor.state.tr;
    // Apply from end to start so earlier offsets remain valid
    for (let i = matches.length - 1; i >= 0; i--) {
      const m = matches[i];
      tr.insertText(replacement, m.from, m.to);
    }
    editor.view.dispatch(tr);
    setActiveIndex(0);
    setRevision((r) => r + 1);
  }

  return (
    <Box
      sx={{
        px: 1.25,
        py: 0.75,
        borderBottom: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.default',
      }}
    >
      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
        <TextField
          size="small"
          autoFocus
          placeholder="جست‌وجو در متن..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              selectMatch(activeIndex + 1);
            } else if (e.key === 'Escape') {
              onClose();
            }
          }}
          sx={{ minWidth: 165 }}
        />

        <Typography variant="caption" color="text.secondary" sx={{ minWidth: 52, textAlign: 'center' }}>
          {query.trim()
            ? matches.length > 0
              ? `${(Math.min(activeIndex, matches.length - 1) + 1).toLocaleString('fa-IR')} / ${matches.length.toLocaleString('fa-IR')}`
              : '۰ نتیجه'
            : ''}
        </Typography>

        <Tooltip title="نتیجهٔ قبلی">
          <span>
            <IconButton
              size="small"
              disabled={matches.length === 0}
              onClick={() => selectMatch(activeIndex - 1)}
            >
              <ChevronUp size={15} />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="نتیجهٔ بعدی">
          <span>
            <IconButton
              size="small"
              disabled={matches.length === 0}
              onClick={() => selectMatch(activeIndex + 1)}
            >
              <ChevronDown size={15} />
            </IconButton>
          </span>
        </Tooltip>

        <TextField
          size="small"
          placeholder="جایگزینی با..."
          value={replacement}
          onChange={(e) => setReplacement(e.target.value)}
          sx={{ minWidth: 155 }}
        />

        <Button
          size="small"
          variant="outlined"
          disabled={matches.length === 0}
          startIcon={<Replace size={14} />}
          onClick={replaceOne}
        >
          جایگزینی
        </Button>
        <Button
          size="small"
          variant="outlined"
          disabled={matches.length === 0}
          onClick={replaceAll}
        >
          همه ({matches.length.toLocaleString('fa-IR')})
        </Button>

        <Box sx={{ flex: 1 }} />
        <Tooltip title="بستن جست‌وجو">
          <IconButton size="small" onClick={onClose}>
            <X size={15} />
          </IconButton>
        </Tooltip>
      </Stack>
    </Box>
  );
}
