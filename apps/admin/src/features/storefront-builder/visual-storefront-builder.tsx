import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  Monitor,
  Moon,
  Plus,
  Redo2,
  RefreshCw,
  Scan,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
  Trash2,
  Undo2,
  Upload,
  X,
  GitCompareArrows,
  QrCode,
  Palette,
  Maximize2,
  Minimize2,
  BookmarkPlus,
  SlidersHorizontal,
  Save,
} from 'lucide-react';
import {
  evaluateHomeBlocksQuality,
  formatJalaliTehran,
  MAX_HOME_BLOCKS,
  migrateHomeBlocks,
  portableHomeBlocksSchema,
} from '@sayman/web-shared/lib/content/home-blocks-contract.ts';
import { resolveAppearance } from '@sayman/web-shared/lib/content/appearance.ts';
import {
  designTemplateIds,
  designTemplates,
  editableSiteDesign,
  resolveSiteDesign,
  type DesignTemplateId,
  type SiteDesign,
} from '@sayman/web-shared/lib/content/site-design.ts';
import { updateAppearance } from '../content/cms-design-draft';
import { palettePresets } from '@sayman/web-shared/lib/content/palette-presets.ts';
import type {
  HomeBlock,
  HomeBlockProductRule,
  HomeBlockStyle,
  SiteAppearance,
  SiteContent,
} from '@sayman/web-shared/lib/shared/types.ts';
import type { SitePalette } from '@sayman/web-shared/lib/content/site-palette.ts';
import { BLOCK_GROUPS, BLOCK_LABELS, createNewBlock, PAGE_PRESETS } from './builder-presets';
import { RichBlockInspector } from './rich-block-inspector';
import { computeBuilderDiff, SharePreviewPopover, VisualDiffDialog } from './builder-diff-and-qr';
import { BuilderImagePicker } from './builder-image-picker';
import {
  deleteSavedBlockSymbol,
  instantiateSavedBlock,
  loadSavedBlocks,
  saveBlockSymbol,
  type SavedBlockSymbol,
} from './saved-blocks-library';

type BuilderSnapshot = {
  hero: SiteContent['hero'];
  blocks: HomeBlock[];
  announcement: string;
  appearance: SiteAppearance;
  palette?: SitePalette;
  design?: SiteDesign;
  font: 'vazirmatn' | 'noto-arabic' | 'system';
};

const VIEWPORT_WIDTHS = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
} as const;

function isoToLocalInput(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function localInputToIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

const STOREFRONT_ORIGIN =
  typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:3000'
    : 'http://127.0.0.1:3000';

export function VisualStorefrontBuilder({
  open,
  locale,
  initialHero,
  initialBlocks,
  initialAnnouncement = '',
  initialAppearance,
  initialPalette,
  initialDesign,
  initialFont = 'vazirmatn',
  onClose,
  onApply,
  onSaveDraft,
}: {
  open: boolean;
  locale: 'fa' | 'en';
  initialHero: SiteContent['hero'];
  initialBlocks: HomeBlock[];
  initialAnnouncement?: string;
  initialAppearance?: SiteAppearance;
  initialPalette?: SitePalette;
  initialDesign?: SiteDesign;
  initialFont?: 'vazirmatn' | 'noto-arabic' | 'system';
  onClose: () => void;
  onApply: (next: {
    hero: SiteContent['hero'];
    homeBlocks: HomeBlock[];
    announcement?: string;
    appearance?: SiteAppearance;
    palette?: SitePalette;
    design?: SiteDesign;
    font?: 'vazirmatn' | 'noto-arabic' | 'system';
  }) => void;
  onSaveDraft?: (next: {
    hero: SiteContent['hero'];
    homeBlocks: HomeBlock[];
    announcement?: string;
    appearance?: SiteAppearance;
    palette?: SitePalette;
    design?: SiteDesign;
    font?: 'vazirmatn' | 'noto-arabic' | 'system';
  }) => Promise<void>;
}) {
  const [hero, setHero] = useState<SiteContent['hero']>(initialHero);
  const [blocks, setBlocks] = useState<HomeBlock[]>(() => migrateHomeBlocks(initialBlocks));
  const initialResolved = resolveSiteDesign({
    design: initialDesign,
    appearance: initialAppearance,
    font: initialFont,
  });
  const [announcement, setAnnouncement] = useState<string>(initialAnnouncement);
  const [appearance, setAppearance] = useState<SiteAppearance>(initialResolved.appearance);
  const [palette, setPalette] = useState<SitePalette | undefined>(initialPalette);
  const [design, setDesign] = useState<SiteDesign | undefined>(initialDesign);
  const [font, setFont] = useState<'vazirmatn' | 'noto-arabic' | 'system'>(initialResolved.font);
  const [selectedId, setSelectedId] = useState<string>('hero');
  const [inspectorTab, setInspectorTab] = useState<'content' | 'style'>('content');
  const [mobilePane, setMobilePane] = useState<'tree' | 'preview' | 'inspector'>('preview');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [fullscreenPreview, setFullscreenPreview] = useState(false);
  const [xray, setXray] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [addMenuAnchor, setAddMenuAnchor] = useState<HTMLElement | null>(null);
  const [presetMenuAnchor, setPresetMenuAnchor] = useState<HTMLElement | null>(null);
  const [toolsMenuAnchor, setToolsMenuAnchor] = useState<HTMLElement | null>(null);
  const [shareAnchor, setShareAnchor] = useState<HTMLElement | null>(null);
  const [diffOpen, setDiffOpen] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [savedToServer, setSavedToServer] = useState(false);
  const [showIssues, setShowIssues] = useState(false);
  const [importError, setImportError] = useState('');
  const [savedSymbols, setSavedSymbols] = useState<SavedBlockSymbol[]>(() => loadSavedBlocks());
  const [savedNotice, setSavedNotice] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [history, setHistory] = useState<BuilderSnapshot[]>([]);
  const [future, setFuture] = useState<BuilderSnapshot[]>([]);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [previewStatus, setPreviewStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [previewKey, setPreviewKey] = useState(0);
  const previewUrl = `${STOREFRONT_ORIGIN}/${locale}/visual-preview`;
  const storefrontUrl = `${STOREFRONT_ORIGIN}/${locale}`;

  useEffect(() => {
    if (!open || previewStatus !== 'loading') return;
    const timer = window.setTimeout(() => setPreviewStatus('error'), 10000);
    return () => window.clearTimeout(timer);
  }, [open, previewStatus, previewKey]);

  const reloadPreview = () => {
    setPreviewStatus('loading');
    setPreviewKey((k) => k + 1);
  };

  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const nextResolved = resolveSiteDesign({
        design: initialDesign,
        appearance: initialAppearance,
        font: initialFont,
      });
      setHero(initialHero);
      setBlocks(migrateHomeBlocks(initialBlocks));
      setAnnouncement(initialAnnouncement);
      setAppearance(nextResolved.appearance);
      setPalette(initialPalette);
      setDesign(initialDesign);
      setFont(nextResolved.font);
      setFullscreenPreview(false);
      setSelectedId('hero');
      setHistory([]);
      setFuture([]);
      setSaveMessage('');
      setSaveError('');
      setSavedToServer(false);
      setConfirmCloseOpen(false);
    }
    wasOpenRef.current = open;
  }, [
    open,
    initialHero,
    initialBlocks,
    initialAnnouncement,
    initialAppearance,
    initialPalette,
    initialDesign,
    initialFont,
  ]);

  const commitSnapshot = useCallback(
    (patch: Partial<BuilderSnapshot>) => {
      setHistory((prev) => [
        ...prev.slice(-19),
        { hero, blocks, announcement, appearance, palette, design, font },
      ]);
      setFuture([]);
      setSavedToServer(false);
      setSaveMessage('');
      if (patch.hero !== undefined) setHero(patch.hero);
      if (patch.blocks !== undefined) setBlocks(patch.blocks);
      if (patch.announcement !== undefined) setAnnouncement(patch.announcement);
      if (patch.appearance !== undefined) setAppearance(patch.appearance);
      if ('palette' in patch) setPalette(patch.palette);
      if ('design' in patch) setDesign(patch.design);
      if (patch.font !== undefined) setFont(patch.font);
    },
    [hero, blocks, announcement, appearance, palette, design, font],
  );

  const commitChange = useCallback(
    (nextHero: SiteContent['hero'], nextBlocks: HomeBlock[]) => {
      commitSnapshot({ hero: nextHero, blocks: nextBlocks });
    },
    [commitSnapshot],
  );

  const applyDesignTemplate = (templateId: DesignTemplateId) => {
    const tpl = designTemplates[templateId];
    const presetPalette = palettePresets.find((p) => p.id === tpl.palette)?.colors;
    const nextDesign: SiteDesign = {
      schemaVersion: 1,
      template: templateId,
      theme: templateId === 'technology' ? 'dark' : 'light',
    };
    const nextAppearance: SiteAppearance = resolveAppearance(tpl.appearance);
    const syncedBlocks = blocks.map((b) =>
      b.style?.cardStyle &&
      b.style.cardStyle !== 'tech_specs' &&
      b.style.cardStyle !== 'deal_spotlight'
        ? { ...b, style: { ...b.style, cardStyle: undefined } }
        : b,
    );
    commitSnapshot({
      design: nextDesign,
      appearance: nextAppearance,
      blocks: syncedBlocks,
      font: tpl.font,
      ...(presetPalette ? { palette: structuredClone(presetPalette) } : {}),
    });
    setTheme(templateId === 'technology' ? 'dark' : 'light');
  };

  const commitAppearancePatch = useCallback(
    (patch: SiteAppearance, extra?: Partial<BuilderSnapshot>) => {
      const nextAppearance = { ...appearance, ...patch };
      if (!design) {
        commitSnapshot({ ...extra, appearance: nextAppearance });
        return;
      }
      const synced = updateAppearance({ design, appearance, font }, patch);
      commitSnapshot({
        ...extra,
        appearance: nextAppearance,
        design: synced.design ?? design,
      });
    },
    [appearance, design, font, commitSnapshot],
  );

  const commitFontChange = useCallback(
    (nextFont: 'vazirmatn' | 'noto-arabic' | 'system') => {
      if (!design) {
        commitSnapshot({ font: nextFont });
        return;
      }
      const baseDesign = editableSiteDesign({ design, appearance, font });
      commitSnapshot({
        font: nextFont,
        design: {
          ...baseDesign,
          overrides: {
            ...baseDesign.overrides,
            typography: { font: nextFont },
          },
        },
      });
    },
    [appearance, design, font, commitSnapshot],
  );

  const applyGlobalCardStyleToAllBlocks = (cardStyle: NonNullable<SiteAppearance['cards']>) => {
    const nextBlocks = blocks.map((b) =>
      b.kind === 'products' ||
      b.kind === 'collection' ||
      b.kind === 'spotlight' ||
      b.kind === 'flash_sale'
        ? { ...b, style: { ...(b.style ?? {}), cardStyle } }
        : b,
    );
    commitAppearancePatch({ cards: cardStyle }, { blocks: nextBlocks });
  };

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setFuture((f) => [
        { hero, blocks, announcement, appearance, palette, design, font },
        ...f.slice(0, 19),
      ]);
      setHero(previous.hero);
      setBlocks(previous.blocks);
      setAnnouncement(previous.announcement);
      setAppearance(previous.appearance);
      setPalette(previous.palette);
      setDesign(previous.design);
      setFont(previous.font);
      return prev.slice(0, -1);
    });
  }, [hero, blocks, announcement, appearance, palette, design, font]);

  const redo = useCallback(() => {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setHistory((h) => [
        ...h.slice(-19),
        { hero, blocks, announcement, appearance, palette, design, font },
      ]);
      setHero(next.hero);
      setBlocks(next.blocks);
      setAnnouncement(next.announcement);
      setAppearance(next.appearance);
      setPalette(next.palette);
      setDesign(next.design);
      setFont(next.font);
      return prev.slice(1);
    });
  }, [hero, blocks, announcement, appearance, palette, design, font]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, undo, redo]);

  const syncIframe = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'sayman:vb:sync',
        hero,
        blocks,
        announcement,
        appearance,
        palette,
        font,
        selectedId,
        theme,
        viewport,
        previewOnly: fullscreenPreview,
        xray,
      },
      STOREFRONT_ORIGIN,
    );
  }, [
    hero,
    blocks,
    announcement,
    appearance,
    palette,
    font,
    selectedId,
    theme,
    viewport,
    fullscreenPreview,
    xray,
  ]);

  useEffect(() => {
    if (!open) return;
    syncIframe();
  }, [open, syncIframe]);

  const moveBlock = useCallback(
    (index: number, delta: -1 | 1) => {
      const target = index + delta;
      if (target < 0 || target >= blocks.length) return;
      const next = [...blocks];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      commitChange(hero, next);
    },
    [blocks, hero, commitChange],
  );

  const duplicateBlock = useCallback(
    (index: number) => {
      if (blocks.length >= MAX_HOME_BLOCKS) return;
      const source = blocks[index];
      const copy: HomeBlock = {
        ...source,
        id: `${source.kind}_${Date.now().toString(36).slice(-5)}`,
        title: source.title ? `${source.title} (کپی)` : undefined,
      };
      const next = [...blocks];
      next.splice(index + 1, 0, copy);
      commitChange(hero, next);
      setSelectedId(copy.id);
    },
    [blocks, hero, commitChange],
  );

  const toggleBlock = useCallback(
    (index: number) => {
      const next = blocks.map((b, i) => (i === index ? { ...b, enabled: !b.enabled } : b));
      commitChange(hero, next);
    },
    [blocks, hero, commitChange],
  );

  const deleteBlock = useCallback(
    (index: number) => {
      const removed = blocks[index];
      const next = blocks.filter((_, i) => i !== index);
      commitChange(hero, next);
      if (selectedId === removed?.id) setSelectedId('hero');
    },
    [blocks, hero, selectedId, commitChange],
  );

  useEffect(() => {
    if (!open) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== STOREFRONT_ORIGIN) return;
      const data = event.data as
        | { type: 'sayman:vb:ready' }
        | { type: 'sayman:vb:select'; id: string }
        | {
            type: 'sayman:vb:action';
            id: string;
            action: 'up' | 'down' | 'duplicate' | 'toggle' | 'delete';
          }
        | {
            type: 'sayman:vb:inline-edit';
            target: 'hero' | 'announcement' | 'block';
            field: string;
            value: string;
            id?: string;
          }
        | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'sayman:vb:ready') {
        setPreviewStatus('ready');
        syncIframe();
        return;
      }
      if (data.type === 'sayman:vb:select' && typeof data.id === 'string') {
        setSelectedId(data.id);
        return;
      }
      if (data.type === 'sayman:vb:inline-edit' && typeof data.value === 'string') {
        if (data.target === 'announcement') {
          commitSnapshot({ announcement: data.value });
        } else if (
          data.target === 'hero' &&
          (data.field === 'title' || data.field === 'description')
        ) {
          commitChange({ ...hero, [data.field]: data.value }, blocks);
        } else if (
          data.target === 'block' &&
          data.id &&
          (data.field === 'title' || data.field === 'description')
        ) {
          commitChange(
            hero,
            blocks.map((b) => (b.id === data.id ? { ...b, [data.field]: data.value } : b)),
          );
        }
        return;
      }
      if (data.type === 'sayman:vb:action') {
        const idx = blocks.findIndex((b) => b.id === data.id);
        if (idx < 0) return;
        if (data.action === 'up') moveBlock(idx, -1);
        else if (data.action === 'down') moveBlock(idx, 1);
        else if (data.action === 'duplicate') duplicateBlock(idx);
        else if (data.action === 'toggle') toggleBlock(idx);
        else if (data.action === 'delete') deleteBlock(idx);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [
    open,
    hero,
    blocks,
    syncIframe,
    commitChange,
    commitSnapshot,
    moveBlock,
    duplicateBlock,
    toggleBlock,
    deleteBlock,
  ]);

  const quality = useMemo(() => evaluateHomeBlocksQuality(blocks), [blocks]);
  const diff = useMemo(
    () =>
      computeBuilderDiff(
        {
          hero: initialHero,
          blocks: migrateHomeBlocks(initialBlocks),
          announcement: initialAnnouncement,
          appearance: initialAppearance,
        },
        { hero, blocks, announcement, appearance },
      ),
    [
      initialHero,
      initialBlocks,
      initialAnnouncement,
      initialAppearance,
      hero,
      blocks,
      announcement,
      appearance,
    ],
  );
  const selectedBlockIndex = blocks.findIndex((b) => b.id === selectedId);
  const selectedBlock = selectedBlockIndex >= 0 ? blocks[selectedBlockIndex] : null;

  const updateSelectedBlock = (patch: Partial<HomeBlock>) => {
    if (selectedBlockIndex < 0) return;
    const next = blocks.map((b, i) => (i === selectedBlockIndex ? { ...b, ...patch } : b));
    commitChange(hero, next);
  };

  const updateSelectedStyle = (patch: Partial<HomeBlockStyle>) => {
    if (!selectedBlock) return;
    updateSelectedBlock({ style: { ...(selectedBlock.style ?? {}), ...patch } });
  };

  const handleDropOnIndex = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) return;
    const next = [...blocks];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(targetIndex, 0, moved);
    commitChange(hero, next);
    setDragIndex(null);
  };

  const currentPayload = () => ({
    hero,
    homeBlocks: blocks,
    announcement,
    appearance,
    palette,
    design,
    font,
  });

  const handleSaveDirectly = async (closeAfter = false) => {
    const payload = currentPayload();
    onApply(payload);
    if (!onSaveDraft) {
      if (closeAfter) onClose();
      return;
    }
    setSavingDraft(true);
    setSaveError('');
    setSaveMessage('');
    try {
      await onSaveDraft(payload);
      setSavedToServer(true);
      setSaveMessage(
        'پیش‌نویس با موفقیت در سرور ذخیره شد. برای نمایش عمومی، دکمهٔ «انتشار مشترک» را بزنید.',
      );
      if (closeAfter) onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message ? err.message : 'ذخیرهٔ پیش‌نویس در سرور ناموفق بود.',
      );
    } finally {
      setSavingDraft(false);
    }
  };

  const requestClose = () => {
    if (diff.totalChanges > 0 && !savedToServer) {
      setConfirmCloseOpen(true);
      return;
    }
    onClose();
  };

  return (
    <Dialog open={open} onClose={requestClose} fullScreen>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          bgcolor: 'background.default',
        }}
      >
        {/* Top Builder Toolbar */}
        <Stack
          direction="row"
          spacing={1}
          sx={{
            px: 2,
            py: 1,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Layers size={18} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              صفحه‌ساز بصری فروشگاه ({locale === 'fa' ? 'فارسی' : 'انگلیسی'})
            </Typography>
            <Chip
              size="small"
              clickable
              color={quality.score >= 85 ? 'success' : quality.score >= 65 ? 'warning' : 'error'}
              label={`نمره کیفیت: ${quality.score.toLocaleString('fa-IR')}/۱۰۰`}
              onClick={() => setShowIssues((v) => !v)}
            />
            <Button
              size="small"
              variant="outlined"
              startIcon={<Sparkles size={14} />}
              onClick={(e) => setPresetMenuAnchor(e.currentTarget)}
            >
              قالب‌ها و کیت‌ها
            </Button>
            <Menu
              anchorEl={presetMenuAnchor}
              open={Boolean(presetMenuAnchor)}
              onClose={() => setPresetMenuAnchor(null)}
            >
              {PAGE_PRESETS.map((preset) => (
                <MenuItem
                  key={preset.id}
                  onClick={() => {
                    const tpl = designTemplates[preset.designTemplate];
                    const presetPalette = palettePresets.find(
                      (p) => p.id === preset.paletteId,
                    )?.colors;
                    const nextHero = { ...hero, ...preset.heroPatch };
                    const nextDesign: SiteDesign = {
                      schemaVersion: 1,
                      template: preset.designTemplate,
                      theme: preset.theme,
                    };
                    commitSnapshot({
                      hero: nextHero,
                      blocks: preset.build(),
                      announcement: preset.announcement,
                      design: nextDesign,
                      appearance: resolveAppearance(tpl.appearance),
                      font: tpl.font,
                      ...(presetPalette ? { palette: structuredClone(presetPalette) } : {}),
                    });
                    setTheme(preset.theme);
                    setSelectedId('hero');
                    setPresetMenuAnchor(null);
                  }}
                >
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {preset.seasonal ? '★ ' : ''}
                      {preset.label}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {preset.description}
                    </Typography>
                  </Box>
                </MenuItem>
              ))}
            </Menu>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                void file.text().then((raw) => {
                  try {
                    const parsedJson = JSON.parse(raw) as unknown;
                    const candidate = Array.isArray(parsedJson)
                      ? parsedJson
                      : (parsedJson as { homeBlocks?: unknown })?.homeBlocks;
                    const validated = portableHomeBlocksSchema.safeParse(candidate);
                    if (!validated.success) {
                      setImportError('ساختار فایل JSON با قرارداد بلوک‌های فروشگاه سازگار نیست.');
                      return;
                    }
                    setImportError('');
                    commitChange(hero, migrateHomeBlocks(validated.data as HomeBlock[]));
                    setSelectedId('hero');
                  } catch {
                    setImportError('خواندن فایل JSON ناموفق بود.');
                  }
                });
              }}
            />
          </Stack>

          {/* Responsive & Theme Controls */}
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Tooltip title="نمای دسکتاپ">
              <IconButton
                size="small"
                color={viewport === 'desktop' ? 'primary' : 'default'}
                onClick={() => setViewport('desktop')}
              >
                <Monitor size={17} />
              </IconButton>
            </Tooltip>
            <Tooltip title="نمای تبلت (768px)">
              <IconButton
                size="small"
                color={viewport === 'tablet' ? 'primary' : 'default'}
                onClick={() => setViewport('tablet')}
              >
                <Tablet size={17} />
              </IconButton>
            </Tooltip>
            <Tooltip title="نمای موبایل (390px)">
              <IconButton
                size="small"
                color={viewport === 'mobile' ? 'primary' : 'default'}
                onClick={() => setViewport('mobile')}
              >
                <Smartphone size={17} />
              </IconButton>
            </Tooltip>
            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
            <Tooltip title={theme === 'light' ? 'پیش‌نمایش تم تاریک' : 'پیش‌نمایش تم روشن'}>
              <IconButton
                size="small"
                onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              >
                {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
              </IconButton>
            </Tooltip>
            <Button
              size="small"
              variant={fullscreenPreview ? 'contained' : 'outlined'}
              startIcon={fullscreenPreview ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              onClick={() => setFullscreenPreview((v) => !v)}
            >
              {fullscreenPreview ? 'خروج تمام‌صفحه' : 'تمام‌صفحه'}
            </Button>
            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
            <Tooltip title="بازگشت (Ctrl+Z)">
              <span>
                <IconButton size="small" disabled={history.length === 0} onClick={undo}>
                  <Undo2 size={17} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="تکرار (Ctrl+Y)">
              <span>
                <IconButton size="small" disabled={future.length === 0} onClick={redo}>
                  <Redo2 size={17} />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>

          {/* Primary Save / Tools / Close */}
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<SlidersHorizontal size={15} />}
              onClick={(e) => setToolsMenuAnchor(e.currentTarget)}
            >
              ابزارها
            </Button>
            <Menu
              anchorEl={toolsMenuAnchor}
              open={Boolean(toolsMenuAnchor)}
              onClose={() => setToolsMenuAnchor(null)}
            >
              <MenuItem
                onClick={() => {
                  setDiffOpen(true);
                  setToolsMenuAnchor(null);
                }}
              >
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <GitCompareArrows size={15} />
                  <span>بازبینی تغییرات ({diff.totalChanges.toLocaleString('fa-IR')})</span>
                </Stack>
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setShareAnchor(toolsMenuAnchor);
                  setToolsMenuAnchor(null);
                }}
              >
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <QrCode size={15} />
                  <span>کد QR و پیش‌نمایش موبایل</span>
                </Stack>
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setXray((v) => !v);
                  setToolsMenuAnchor(null);
                }}
              >
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Scan size={15} />
                  <span>{xray ? 'خاموش‌کردن حالت X-Ray' : 'نمایش مرز بخش‌ها (X-Ray)'}</span>
                </Stack>
              </MenuItem>
              <Divider />
              <MenuItem
                onClick={() => {
                  const blob = new Blob([JSON.stringify({ homeBlocks: blocks }, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `sayman-layout-${locale}.json`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                  setToolsMenuAnchor(null);
                }}
              >
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Download size={15} />
                  <span>دانلود پشتیبان JSON</span>
                </Stack>
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setToolsMenuAnchor(null);
                  importInputRef.current?.click();
                }}
              >
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Upload size={15} />
                  <span>بارگذاری چیدمان از JSON</span>
                </Stack>
              </MenuItem>
            </Menu>
            <Button
              size="small"
              variant="outlined"
              startIcon={<X size={15} />}
              disabled={savingDraft}
              onClick={requestClose}
            >
              بستن
            </Button>
            <Button
              size="small"
              variant="contained"
              disabled={savingDraft}
              startIcon={
                savingDraft ? <CircularProgress size={14} color="inherit" /> : <Save size={15} />
              }
              onClick={() => void handleSaveDirectly(false)}
            >
              {savingDraft ? 'در حال ذخیره…' : onSaveDraft ? 'ذخیرهٔ پیش‌نویس' : 'اعمال در فرم'}
            </Button>
          </Stack>
        </Stack>

        {saveMessage ? (
          <Alert severity="success" onClose={() => setSaveMessage('')} sx={{ borderRadius: 0 }}>
            {saveMessage}
          </Alert>
        ) : null}
        {saveError ? (
          <Alert severity="error" onClose={() => setSaveError('')} sx={{ borderRadius: 0 }}>
            {saveError}
          </Alert>
        ) : null}

        {importError ? (
          <Alert severity="error" onClose={() => setImportError('')} sx={{ borderRadius: 0 }}>
            {importError}
          </Alert>
        ) : null}
        {showIssues && quality.issues.length > 0 ? (
          <Alert severity="warning" onClose={() => setShowIssues(false)} sx={{ borderRadius: 0 }}>
            {quality.issues.map((issue, idx) => (
              <div key={idx}>• {issue.message}</div>
            ))}
          </Alert>
        ) : null}

        {/* Mobile / Tablet Pane Switcher */}
        {!fullscreenPreview && (
          <Box
            sx={{
              display: { xs: 'block', lg: 'none' },
              borderBottom: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
            }}
          >
            <Tabs
              value={mobilePane}
              onChange={(_, next: 'tree' | 'preview' | 'inspector') => setMobilePane(next)}
              variant="fullWidth"
              aria-label="جابه‌جایی پنل‌های صفحه‌ساز"
            >
              <Tab value="tree" label="ساختار بخش‌ها" />
              <Tab value="preview" label="پیش‌نمایش زنده" />
              <Tab value="inspector" label="تنظیمات بخش" />
            </Tabs>
          </Box>
        )}

        {/* 3-Column Studio Body */}
        <Box
          sx={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: fullscreenPreview
              ? '1fr'
              : { xs: '1fr', lg: '300px minmax(0, 1fr) 340px' },
            overflow: 'hidden',
          }}
        >
          {/* Right Panel (RTL first column): Section Tree */}
          <Box
            sx={{
              display: fullscreenPreview
                ? 'none'
                : { xs: mobilePane === 'tree' ? 'block' : 'none', lg: 'block' },
              borderInlineEnd: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
              p: 1.5,
              overflowY: 'auto',
            }}
          >
            <Stack
              direction="row"
              sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                ساختار صفحه ({blocks.length.toLocaleString('fa-IR')}/
                {MAX_HOME_BLOCKS.toLocaleString('fa-IR')})
              </Typography>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Plus size={14} />}
                disabled={blocks.length >= MAX_HOME_BLOCKS}
                onClick={(e) => setAddMenuAnchor(e.currentTarget)}
              >
                افزودن
              </Button>
              <Menu
                anchorEl={addMenuAnchor}
                open={Boolean(addMenuAnchor)}
                onClose={() => setAddMenuAnchor(null)}
              >
                {savedSymbols.length > 0
                  ? [
                      <MenuItem
                        key="saved-header"
                        disabled
                        sx={{ fontWeight: 800, opacity: '0.85 !important' }}
                      >
                        ★ کتابخانهٔ بلوک‌های ذخیره‌شده (
                        {savedSymbols.length.toLocaleString('fa-IR')})
                      </MenuItem>,
                      ...savedSymbols.map((sym) => (
                        <MenuItem
                          key={sym.id}
                          sx={{
                            ps: 3,
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 1.5,
                          }}
                          onClick={() => {
                            const created = instantiateSavedBlock(sym);
                            commitChange(hero, [...blocks, created]);
                            setSelectedId(created.id);
                            setAddMenuAnchor(null);
                          }}
                        >
                          <span>{sym.name}</span>
                          <IconButton
                            size="small"
                            color="error"
                            aria-label="حذف از کتابخانه"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSavedSymbols((prev) => deleteSavedBlockSymbol(prev, sym.id));
                            }}
                          >
                            <Trash2 size={13} />
                          </IconButton>
                        </MenuItem>
                      )),
                      <Divider key="saved-divider" />,
                    ]
                  : null}
                {BLOCK_GROUPS.flatMap((grp) => [
                  <MenuItem
                    key={grp.group}
                    disabled
                    sx={{ fontWeight: 800, opacity: '0.85 !important' }}
                  >
                    {grp.group}
                  </MenuItem>,
                  ...grp.kinds.map((kind) => (
                    <MenuItem
                      key={kind}
                      sx={{ ps: 3 }}
                      onClick={() => {
                        const created = createNewBlock(kind);
                        commitChange(hero, [...blocks, created]);
                        setSelectedId(created.id);
                        setAddMenuAnchor(null);
                      }}
                    >
                      {BLOCK_LABELS[kind]}
                    </MenuItem>
                  )),
                ])}
              </Menu>
            </Stack>

            {/* Global Theme & Announcement Item */}
            <Box
              onClick={() => setSelectedId('global')}
              sx={{
                p: 1,
                mb: 0.75,
                borderRadius: 1.5,
                cursor: 'pointer',
                border: '1px solid',
                borderColor: selectedId === 'global' ? 'primary.main' : 'divider',
                bgcolor: selectedId === 'global' ? 'action.selected' : 'transparent',
                fontWeight: 700,
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
              }}
            >
              <Palette size={15} />
              ظاهر کلی و نوار اعلان
            </Box>

            {/* Hero Fixed Item */}
            <Box
              onClick={() => setSelectedId('hero')}
              sx={{
                p: 1,
                mb: 1,
                borderRadius: 1.5,
                cursor: 'pointer',
                border: '1px solid',
                borderColor: selectedId === 'hero' ? 'primary.main' : 'divider',
                bgcolor: selectedId === 'hero' ? 'action.selected' : 'transparent',
                fontWeight: 700,
                fontSize: '0.85rem',
              }}
            >
              بنر اصلی (Hero)
            </Box>

            <Stack spacing={0.75}>
              {blocks.map((block, index) => (
                <Box
                  key={block.id}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnIndex(index)}
                  onClick={() => setSelectedId(block.id)}
                  sx={{
                    p: 0.9,
                    borderRadius: 1.5,
                    cursor: 'pointer',
                    border: '1px solid',
                    borderColor: selectedId === block.id ? 'primary.main' : 'divider',
                    bgcolor: selectedId === block.id ? 'action.selected' : 'transparent',
                    opacity: block.enabled ? 1 : 0.55,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 0.5,
                    '& .vb-row-actions': {
                      opacity: selectedId === block.id ? 1 : 0,
                      transition: 'opacity 120ms ease',
                    },
                    '&:hover .vb-row-actions, &:focus-within .vb-row-actions': { opacity: 1 },
                  }}
                >
                  <Stack
                    direction="row"
                    spacing={0.5}
                    sx={{ alignItems: 'center', minWidth: 0, flex: 1 }}
                  >
                    <GripVertical size={14} style={{ flexShrink: 0, opacity: 0.6 }} />
                    <Box sx={{ minWidth: 0 }}>
                      <Tooltip title={block.title || BLOCK_LABELS[block.kind]} placement="left">
                        <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                          {(index + 1).toLocaleString('fa-IR')}.{' '}
                          {block.title || BLOCK_LABELS[block.kind]}
                        </Typography>
                      </Tooltip>
                      <Typography variant="caption" color="text.secondary" noWrap component="div">
                        {BLOCK_LABELS[block.kind]}
                        {!block.enabled ? ' · مخفی' : ''}
                      </Typography>
                    </Box>
                  </Stack>
                  <Stack
                    className="vb-row-actions"
                    direction="row"
                    spacing={0}
                    sx={{ flexShrink: 0 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <IconButton
                      size="small"
                      aria-label="بالا بردن"
                      disabled={index === 0}
                      onClick={() => moveBlock(index, -1)}
                    >
                      <ArrowUp size={13} />
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label="پایین بردن"
                      disabled={index === blocks.length - 1}
                      onClick={() => moveBlock(index, 1)}
                    >
                      <ArrowDown size={13} />
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label={block.enabled ? 'مخفی کردن' : 'نمایش'}
                      onClick={() => toggleBlock(index)}
                    >
                      {block.enabled ? <Eye size={13} /> : <EyeOff size={13} />}
                    </IconButton>
                    <IconButton size="small" aria-label="کپی" onClick={() => duplicateBlock(index)}>
                      <Copy size={13} />
                    </IconButton>
                    <IconButton
                      size="small"
                      color="error"
                      aria-label="حذف"
                      onClick={() => deleteBlock(index)}
                    >
                      <Trash2 size={13} />
                    </IconButton>
                  </Stack>
                </Box>
              ))}
              {blocks.length === 0 ? (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ textAlign: 'center', py: 2, display: 'block' }}
                >
                  هیچ بخشی در صفحه نیست. از دکمهٔ زیر یک بخش اضافه کنید یا قالب آماده انتخاب کنید.
                </Typography>
              ) : null}
              <Button
                fullWidth
                size="small"
                variant="outlined"
                startIcon={<Plus size={14} />}
                disabled={blocks.length >= MAX_HOME_BLOCKS}
                onClick={(e) => setAddMenuAnchor(e.currentTarget)}
                sx={{ mt: 0.75, borderStyle: 'dashed' }}
              >
                افزودن بخش جدید به صفحه
              </Button>
            </Stack>
          </Box>

          {/* Center Canvas: Real Live Storefront iframe */}
          <Box
            sx={{
              bgcolor: theme === 'dark' ? '#0b0e0c' : '#e9ece8',
              p: 2,
              overflow: 'auto',
              display: fullscreenPreview
                ? 'flex'
                : { xs: mobilePane === 'preview' ? 'flex' : 'none', lg: 'flex' },
              justifyContent: 'center',
              alignItems: 'stretch',
            }}
          >
            <Box
              sx={{
                position: 'relative',
                width: VIEWPORT_WIDTHS[viewport],
                maxWidth: '100%',
                height: '100%',
                minHeight: 420,
                borderRadius: 2.5,
                overflow: 'hidden',
                boxShadow: 4,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
                transition: 'width 200ms ease',
              }}
            >
              <iframe
                key={previewKey}
                ref={iframeRef}
                title="پیش‌نمایش زنده فروشگاه"
                src={previewUrl}
                onLoad={syncIframe}
                style={{
                  width: '100%',
                  height: '100%',
                  border: 0,
                  visibility: previewStatus === 'error' ? 'hidden' : 'visible',
                }}
              />
              {previewStatus !== 'ready' ? (
                <Stack
                  spacing={1.5}
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    p: 3,
                    bgcolor: 'background.paper',
                  }}
                >
                  {previewStatus === 'loading' ? (
                    <>
                      <CircularProgress size={28} />
                      <Typography variant="body2">
                        در حال اتصال به پیش‌نمایش زندهٔ فروشگاه…
                      </Typography>
                    </>
                  ) : (
                    <>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        پیش‌نمایش فروشگاه بارگیری نشد
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
                        مطمئن شوید فروشگاه روی «{STOREFRONT_ORIGIN}» در حال اجراست. تغییرات شما در
                        این مدت حفظ می‌شود و با اتصال دوباره نمایش داده می‌شود.
                      </Typography>
                      <Stack direction="row" spacing={1}>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<RefreshCw size={14} />}
                          onClick={reloadPreview}
                        >
                          تلاش دوباره
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<ExternalLink size={14} />}
                          href={previewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          باز کردن در برگهٔ جدید
                        </Button>
                      </Stack>
                    </>
                  )}
                </Stack>
              ) : null}
            </Box>
          </Box>

          {/* Left Panel (RTL last column): Inspector */}
          <Box
            sx={{
              display: fullscreenPreview
                ? 'none'
                : { xs: mobilePane === 'inspector' ? 'block' : 'none', lg: 'block' },
              borderInlineStart: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
              p: 2,
              overflowY: 'auto',
            }}
          >
            {selectedId === 'global' ? (
              <Stack spacing={1.5}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  ظاهر کلی، تم و نوار اعلان فروشگاه
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  قالب طراحی آماده (تغییر فوری رنگ و چیدمان)
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: 0.75,
                  }}
                >
                  {designTemplateIds.map((tplId) => {
                    const tpl = designTemplates[tplId];
                    const active = design?.template === tplId;
                    const swatch = palettePresets.find((p) => p.id === tpl.palette)?.colors;
                    return (
                      <Box
                        key={tplId}
                        role="button"
                        tabIndex={0}
                        onClick={() => applyDesignTemplate(tplId)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            applyDesignTemplate(tplId);
                          }
                        }}
                        sx={{
                          p: 0.85,
                          borderRadius: 1.5,
                          cursor: 'pointer',
                          border: '1.5px solid',
                          borderColor: active ? 'primary.main' : 'divider',
                          bgcolor: active ? 'action.selected' : 'transparent',
                        }}
                      >
                        <Stack
                          direction="row"
                          spacing={0.5}
                          sx={{ alignItems: 'center', mb: 0.35 }}
                        >
                          <Box
                            sx={{
                              width: 12,
                              height: 12,
                              borderRadius: '50%',
                              bgcolor: swatch?.primaryLight ?? '#405833',
                            }}
                          />
                          <Box
                            sx={{
                              width: 12,
                              height: 12,
                              borderRadius: '50%',
                              bgcolor: swatch?.heroLight ?? '#dce7d4',
                              border: '1px solid rgba(128,128,128,0.3)',
                            }}
                          />
                          <Typography variant="caption" sx={{ fontWeight: 700 }} noWrap>
                            {tpl.label}
                          </Typography>
                        </Stack>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontSize: '0.68rem', display: 'block', lineHeight: 1.3 }}
                        >
                          {tpl.description}
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>

                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  پالت رنگی فروشگاه (تغییر آنی رنگ‌ها)
                </Typography>
                <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
                  {palettePresets.map((preset) => {
                    const isSelectedPalette = palette?.primaryLight === preset.colors.primaryLight;
                    return (
                      <Tooltip key={preset.id} title={`${preset.label} — ${preset.description}`}>
                        <Chip
                          size="small"
                          clickable
                          variant={isSelectedPalette ? 'filled' : 'outlined'}
                          color={isSelectedPalette ? 'primary' : 'default'}
                          label={preset.label}
                          icon={
                            <Box
                              component="span"
                              sx={{
                                width: 10,
                                height: 10,
                                borderRadius: '50%',
                                bgcolor: preset.colors.primaryLight,
                                display: 'inline-block',
                                ml: 0.5,
                              }}
                            />
                          }
                          onClick={() => commitSnapshot({ palette: preset.colors })}
                        />
                      </Tooltip>
                    );
                  })}
                </Stack>

                <Divider />
                <TextField
                  size="small"
                  label="متن نوار اعلان بالای سایت"
                  multiline
                  minRows={2}
                  value={announcement}
                  onChange={(e) => commitSnapshot({ announcement: e.target.value })}
                  helperText="روی نوار اعلان در پیش‌نمایش هم می‌توانید مستقیم کلیک و ویرایش کنید."
                />
                <FormControl size="small" fullWidth>
                  <InputLabel>چیدمان بنر اصلی (Hero)</InputLabel>
                  <Select
                    label="چیدمان بنر اصلی (Hero)"
                    value={appearance.heroLayout ?? 'split'}
                    onChange={(e) =>
                      commitAppearancePatch({
                        heroLayout: e.target.value as SiteAppearance['heroLayout'],
                      })
                    }
                  >
                    <MenuItem value="split">دو ستونه (متن + تصویر)</MenuItem>
                    <MenuItem value="compact">فشرده (تمام‌عرض)</MenuItem>
                  </Select>
                </FormControl>
                <FormControl size="small" fullWidth>
                  <InputLabel>سبک کارت محصول پیش‌فرض</InputLabel>
                  <Select
                    label="سبک کارت محصول پیش‌فرض"
                    value={appearance.cards ?? 'classic'}
                    onChange={(e) =>
                      applyGlobalCardStyleToAllBlocks(
                        e.target.value as NonNullable<SiteAppearance['cards']>,
                      )
                    }
                  >
                    <MenuItem value="classic">کلاسیک (سایه و سطح نرم)</MenuItem>
                    <MenuItem value="outline">قاب‌دار (حاشیه دقیق بدون سایه)</MenuItem>
                    <MenuItem value="editorial">مجله‌ای (تصویر بزرگ و وسط‌چین)</MenuItem>
                    <MenuItem value="compact">فشرده (مناسب نمایش پرتعداد)</MenuItem>
                    <MenuItem value="minimal">مینیمال (بدون قاب و خلوت)</MenuItem>
                  </Select>
                </FormControl>
                <FormControl size="small" fullWidth>
                  <InputLabel>گردی گوشه‌ها</InputLabel>
                  <Select
                    label="گردی گوشه‌ها"
                    value={appearance.corners ?? 'rounded'}
                    onChange={(e) =>
                      commitAppearancePatch({
                        corners: e.target.value as SiteAppearance['corners'],
                      })
                    }
                  >
                    <MenuItem value="rounded">گرد (مدرن)</MenuItem>
                    <MenuItem value="soft">نرم و زاویه‌دارتر</MenuItem>
                  </Select>
                </FormControl>
                <FormControl size="small" fullWidth>
                  <InputLabel>فونت فروشگاه</InputLabel>
                  <Select
                    label="فونت فروشگاه"
                    value={font}
                    onChange={(e) =>
                      commitFontChange(e.target.value as 'vazirmatn' | 'noto-arabic' | 'system')
                    }
                  >
                    <MenuItem value="vazirmatn">وزیرمتن (مدرن و خوانا — پیش‌فرض)</MenuItem>
                    <MenuItem value="noto-arabic">نوتو سنس عربی (رسمی و مجله‌ای)</MenuItem>
                    <MenuItem value="system">فونت سیستم (سریع و فنی)</MenuItem>
                  </Select>
                </FormControl>
                <FormControl size="small" fullWidth>
                  <InputLabel>سطح انیمیشن و جلوه‌های حرکتی</InputLabel>
                  <Select
                    label="سطح انیمیشن و جلوه‌های حرکتی"
                    value={appearance.motion ?? 'full'}
                    onChange={(e) =>
                      commitAppearancePatch({
                        motion: e.target.value as SiteAppearance['motion'],
                      })
                    }
                  >
                    <MenuItem value="full">کامل (شناوری بنر، درخشش و انیمیشن نرم)</MenuItem>
                    <MenuItem value="subtle">ملایم (فقط حرکت‌های ظریف)</MenuItem>
                    <MenuItem value="none">خاموش (بدون انیمیشن)</MenuItem>
                  </Select>
                </FormControl>
                <FormControl size="small" fullWidth>
                  <InputLabel>تراکم چیدمان</InputLabel>
                  <Select
                    label="تراکم چیدمان"
                    value={appearance.density ?? 'comfortable'}
                    onChange={(e) =>
                      commitAppearancePatch({
                        density: e.target.value as SiteAppearance['density'],
                      })
                    }
                  >
                    <MenuItem value="comfortable">راحت و باز</MenuItem>
                    <MenuItem value="compact">فشرده</MenuItem>
                  </Select>
                </FormControl>
              </Stack>
            ) : selectedId === 'hero' ? (
              <Stack spacing={1.5}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  تنظیمات بنر اصلی (Hero)
                </Typography>
                <TextField
                  size="small"
                  label="روتیتر (Eyebrow)"
                  value={hero.eyebrow ?? ''}
                  onChange={(e) => commitChange({ ...hero, eyebrow: e.target.value }, blocks)}
                />
                <TextField
                  size="small"
                  label="عنوان اصلی"
                  multiline
                  minRows={2}
                  value={hero.title ?? ''}
                  onChange={(e) => commitChange({ ...hero, title: e.target.value }, blocks)}
                />
                <TextField
                  size="small"
                  label="توضیح کوتاه"
                  multiline
                  minRows={2}
                  value={hero.description ?? ''}
                  onChange={(e) => commitChange({ ...hero, description: e.target.value }, blocks)}
                />
                <TextField
                  size="small"
                  label="متن دکمهٔ اصلی"
                  value={hero.action ?? ''}
                  onChange={(e) => commitChange({ ...hero, action: e.target.value }, blocks)}
                />
                <TextField
                  size="small"
                  label="لینک دکمهٔ اصلی"
                  value={hero.actionHref ?? ''}
                  slotProps={{ htmlInput: { dir: 'ltr' } }}
                  onChange={(e) =>
                    commitChange({ ...hero, actionHref: e.target.value || undefined }, blocks)
                  }
                />
                <TextField
                  size="small"
                  label="متن دکمهٔ دوم"
                  value={hero.secondary ?? ''}
                  onChange={(e) => commitChange({ ...hero, secondary: e.target.value }, blocks)}
                />
                <BuilderImagePicker
                  label="تصویر بنر اصلی"
                  value={hero.image}
                  onChange={(nextUrl) => commitChange({ ...hero, image: nextUrl }, blocks)}
                />
              </Stack>
            ) : selectedBlock ? (
              <Stack spacing={1.5}>
                <Stack
                  direction="row"
                  sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}
                >
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    ویرایش بخش: {BLOCK_LABELS[selectedBlock.kind]}
                  </Typography>
                  <Tooltip title="ذخیرهٔ این بخش در کتابخانه برای استفادهٔ مجدد">
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<BookmarkPlus size={14} />}
                      onClick={() => {
                        const label = selectedBlock.title || BLOCK_LABELS[selectedBlock.kind];
                        setSavedSymbols((prev) => saveBlockSymbol(prev, selectedBlock, label));
                        setSavedNotice(`بخش «${label}» در کتابخانه ذخیره شد.`);
                        setTimeout(() => setSavedNotice(''), 2500);
                      }}
                    >
                      ذخیره
                    </Button>
                  </Tooltip>
                </Stack>
                {savedNotice ? <Alert severity="success">{savedNotice}</Alert> : null}
                <Tabs
                  value={inspectorTab}
                  onChange={(_, v) => setInspectorTab(v)}
                  variant="fullWidth"
                >
                  <Tab value="content" label="محتوا" />
                  <Tab value="style" label="ظاهر و نمایش" />
                </Tabs>

                {inspectorTab === 'content' ? (
                  <Stack spacing={1.5}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={selectedBlock.enabled}
                          onChange={(e) => updateSelectedBlock({ enabled: e.target.checked })}
                        />
                      }
                      label="بخش فعال باشد"
                    />
                    <TextField
                      size="small"
                      label="روتیتر (اختیاری)"
                      value={selectedBlock.eyebrow ?? ''}
                      onChange={(e) =>
                        updateSelectedBlock({ eyebrow: e.target.value || undefined })
                      }
                    />
                    <TextField
                      size="small"
                      label="عنوان بخش"
                      value={selectedBlock.title ?? ''}
                      onChange={(e) => updateSelectedBlock({ title: e.target.value || undefined })}
                    />
                    <TextField
                      size="small"
                      label="توضیح (اختیاری)"
                      multiline
                      minRows={2}
                      value={selectedBlock.description ?? ''}
                      onChange={(e) =>
                        updateSelectedBlock({ description: e.target.value || undefined })
                      }
                    />
                    <TextField
                      size="small"
                      label="متن دکمه (اختیاری)"
                      value={selectedBlock.action ?? ''}
                      onChange={(e) => updateSelectedBlock({ action: e.target.value || undefined })}
                    />
                    <TextField
                      size="small"
                      label="مسیر لینک داخلی (مثلاً /catalog)"
                      value={selectedBlock.href ?? ''}
                      slotProps={{ htmlInput: { dir: 'ltr' } }}
                      onChange={(e) => updateSelectedBlock({ href: e.target.value || undefined })}
                    />
                    {selectedBlock.kind === 'products' ||
                    selectedBlock.kind === 'collection' ||
                    selectedBlock.kind === 'spotlight' ||
                    selectedBlock.kind === 'flash_sale' ? (
                      <>
                        <TextField
                          size="small"
                          type="number"
                          label="تعداد کالا (۱ تا ۲۴)"
                          value={selectedBlock.limit ?? 4}
                          slotProps={{ htmlInput: { min: 1, max: 24, dir: 'ltr' } }}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (n >= 1 && n <= 24) updateSelectedBlock({ limit: n });
                          }}
                        />
                        <FormControl size="small" fullWidth>
                          <InputLabel>منبع هوشمند محصولات</InputLabel>
                          <Select
                            label="منبع هوشمند محصولات"
                            value={selectedBlock.productRule?.source ?? 'manual'}
                            onChange={(e) =>
                              updateSelectedBlock({
                                productRule: {
                                  ...(selectedBlock.productRule ?? { source: 'manual' }),
                                  source: e.target.value as HomeBlockProductRule['source'],
                                },
                              })
                            }
                          >
                            <MenuItem value="manual">انتخاب دستی / پیش‌فرض دسته</MenuItem>
                            <MenuItem value="discounted">خودکار: کالاهای تخفیف‌دار</MenuItem>
                            <MenuItem value="bestsellers">خودکار: پرفروش و منتخب</MenuItem>
                            <MenuItem value="newest">خودکار: جدیدترین محصولات</MenuItem>
                            <MenuItem value="in_stock_only">فقط کالاهای موجود در انبار</MenuItem>
                          </Select>
                        </FormControl>
                        <FormControlLabel
                          control={
                            <Switch
                              checked={Boolean(selectedBlock.productRule?.hideOutOfStock)}
                              onChange={(e) =>
                                updateSelectedBlock({
                                  productRule: {
                                    source: selectedBlock.productRule?.source ?? 'manual',
                                    hideOutOfStock: e.target.checked,
                                  },
                                })
                              }
                            />
                          }
                          label="مخفی‌سازی خودکار کالاهای ناموجود"
                        />
                      </>
                    ) : null}

                    <RichBlockInspector block={selectedBlock} onUpdate={updateSelectedBlock} />

                    {selectedBlock.kind === 'promotions' ||
                    selectedBlock.kind === 'bento_banners' ? (
                      <Stack spacing={1} sx={{ pt: 1 }}>
                        <Stack
                          direction="row"
                          sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                        >
                          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                            بنرهای این ردیف
                          </Typography>
                          <Button
                            size="small"
                            startIcon={<Plus size={14} />}
                            disabled={(selectedBlock.items?.length ?? 0) >= 6}
                            onClick={() =>
                              updateSelectedBlock({
                                items: [
                                  ...(selectedBlock.items ?? []),
                                  {
                                    eyebrow: 'کمپین',
                                    title: 'بنر جدید',
                                    action: 'مشاهده',
                                    href: '/catalog',
                                    image: '/products/phone-titanium.svg',
                                  },
                                ],
                              })
                            }
                          >
                            افزودن بنر
                          </Button>
                        </Stack>
                        {(selectedBlock.items ?? []).map((item, idx) => (
                          <Box
                            key={idx}
                            sx={{
                              p: 1,
                              borderRadius: 1.5,
                              border: '1px solid',
                              borderColor: 'divider',
                            }}
                          >
                            <Stack spacing={1}>
                              <TextField
                                size="small"
                                label="عنوان بنر"
                                value={item.title}
                                onChange={(e) => {
                                  const nextItems = [...(selectedBlock.items ?? [])];
                                  nextItems[idx] = { ...item, title: e.target.value };
                                  updateSelectedBlock({ items: nextItems });
                                }}
                              />
                              <BuilderImagePicker
                                label="تصویر بنر"
                                value={item.image || undefined}
                                onChange={(nextUrl) => {
                                  const nextItems = [...(selectedBlock.items ?? [])];
                                  nextItems[idx] = { ...item, image: nextUrl ?? '' };
                                  updateSelectedBlock({ items: nextItems });
                                }}
                              />
                              <TextField
                                size="small"
                                label="لینک"
                                value={item.href}
                                slotProps={{ htmlInput: { dir: 'ltr' } }}
                                onChange={(e) => {
                                  const nextItems = [...(selectedBlock.items ?? [])];
                                  nextItems[idx] = { ...item, href: e.target.value };
                                  updateSelectedBlock({ items: nextItems });
                                }}
                              />
                              <Button
                                size="small"
                                color="error"
                                onClick={() =>
                                  updateSelectedBlock({
                                    items: (selectedBlock.items ?? []).filter((_, i) => i !== idx),
                                  })
                                }
                              >
                                حذف این بنر
                              </Button>
                            </Stack>
                          </Box>
                        ))}
                      </Stack>
                    ) : null}
                  </Stack>
                ) : (
                  <Stack spacing={1.5}>
                    <FormControl size="small" fullWidth>
                      <InputLabel>فاصله عمودی (Padding)</InputLabel>
                      <Select
                        label="فاصله عمودی (Padding)"
                        value={selectedBlock.style?.paddingY ?? 'md'}
                        onChange={(e) =>
                          updateSelectedStyle({
                            paddingY: e.target.value as HomeBlockStyle['paddingY'],
                          })
                        }
                      >
                        <MenuItem value="none">بدون فاصله</MenuItem>
                        <MenuItem value="sm">کم</MenuItem>
                        <MenuItem value="md">متوسط (پیش‌فرض)</MenuItem>
                        <MenuItem value="lg">زیاد</MenuItem>
                      </Select>
                    </FormControl>

                    <FormControl size="small" fullWidth>
                      <InputLabel>پس‌زمینه بخش</InputLabel>
                      <Select
                        label="پس‌زمینه بخش"
                        value={selectedBlock.style?.background ?? 'default'}
                        onChange={(e) =>
                          updateSelectedStyle({
                            background: e.target.value as HomeBlockStyle['background'],
                          })
                        }
                      >
                        <MenuItem value="default">پیش‌فرض صفحه</MenuItem>
                        <MenuItem value="surface">سطح متمایز</MenuItem>
                        <MenuItem value="accent">رنگ تأکید ملایم</MenuItem>
                        <MenuItem value="dark">تیره شاخص</MenuItem>
                      </Select>
                    </FormControl>

                    <FormControl size="small" fullWidth>
                      <InputLabel>تراز متن</InputLabel>
                      <Select
                        label="تراز متن"
                        value={selectedBlock.style?.textAlign ?? 'start'}
                        onChange={(e) =>
                          updateSelectedStyle({
                            textAlign: e.target.value as HomeBlockStyle['textAlign'],
                          })
                        }
                      >
                        <MenuItem value="start">راست‌چین (پیش‌فرض)</MenuItem>
                        <MenuItem value="center">وسط‌چین</MenuItem>
                      </Select>
                    </FormControl>

                    {selectedBlock.kind === 'products' ||
                    selectedBlock.kind === 'collection' ||
                    selectedBlock.kind === 'spotlight' ||
                    selectedBlock.kind === 'flash_sale' ? (
                      <>
                        <FormControl size="small" fullWidth>
                          <InputLabel>سبک کارت محصول</InputLabel>
                          <Select
                            label="سبک کارت محصول"
                            value={selectedBlock.style?.cardStyle ?? 'classic'}
                            onChange={(e) =>
                              updateSelectedStyle({
                                cardStyle: e.target.value as HomeBlockStyle['cardStyle'],
                              })
                            }
                          >
                            <MenuItem value="classic">کلاسیک</MenuItem>
                            <MenuItem value="minimal">مینیمال مدرن</MenuItem>
                            <MenuItem value="outline">قاب‌دار</MenuItem>
                            <MenuItem value="editorial">مجله‌ای</MenuItem>
                            <MenuItem value="compact">فشرده</MenuItem>
                            <MenuItem value="tech_specs">مشخصات فنی (موبایل/لپ‌تاپ)</MenuItem>
                            <MenuItem value="deal_spotlight">فروش ویژه (تخفیف شاخص)</MenuItem>
                          </Select>
                        </FormControl>
                        <FormControl size="small" fullWidth>
                          <InputLabel>چیدمان</InputLabel>
                          <Select
                            label="چیدمان"
                            value={selectedBlock.style?.layout ?? 'grid'}
                            onChange={(e) =>
                              updateSelectedStyle({
                                layout: e.target.value as HomeBlockStyle['layout'],
                              })
                            }
                          >
                            <MenuItem value="grid">شبکه‌ای (Grid)</MenuItem>
                            <MenuItem value="carousel">اسلایدر افقی (Carousel)</MenuItem>
                          </Select>
                        </FormControl>
                        {(selectedBlock.style?.layout ?? 'grid') === 'grid' ? (
                          <Stack direction="row" spacing={1}>
                            <FormControl size="small" fullWidth>
                              <InputLabel>ستون دسکتاپ</InputLabel>
                              <Select
                                label="ستون دسکتاپ"
                                value={selectedBlock.style?.columnsDesktop ?? 4}
                                onChange={(e) =>
                                  updateSelectedStyle({
                                    columnsDesktop: Number(
                                      e.target.value,
                                    ) as HomeBlockStyle['columnsDesktop'],
                                  })
                                }
                              >
                                <MenuItem value={2}>۲ ستون</MenuItem>
                                <MenuItem value={3}>۳ ستون</MenuItem>
                                <MenuItem value={4}>۴ ستون</MenuItem>
                                <MenuItem value={5}>۵ ستون</MenuItem>
                              </Select>
                            </FormControl>
                            <FormControl size="small" fullWidth>
                              <InputLabel>ستون موبایل</InputLabel>
                              <Select
                                label="ستون موبایل"
                                value={selectedBlock.style?.columnsMobile ?? 2}
                                onChange={(e) =>
                                  updateSelectedStyle({
                                    columnsMobile: Number(
                                      e.target.value,
                                    ) as HomeBlockStyle['columnsMobile'],
                                  })
                                }
                              >
                                <MenuItem value={1}>۱ ستون</MenuItem>
                                <MenuItem value={2}>۲ ستون</MenuItem>
                              </Select>
                            </FormControl>
                          </Stack>
                        ) : null}
                      </>
                    ) : null}

                    <Divider />
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      نمایش در دستگاه‌ها
                    </Typography>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={selectedBlock.visibility?.desktop ?? true}
                          onChange={(e) =>
                            updateSelectedBlock({
                              visibility: {
                                desktop: e.target.checked,
                                mobile: selectedBlock.visibility?.mobile ?? true,
                              },
                            })
                          }
                        />
                      }
                      label="نمایش در دسکتاپ"
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={selectedBlock.visibility?.mobile ?? true}
                          onChange={(e) =>
                            updateSelectedBlock({
                              visibility: {
                                desktop: selectedBlock.visibility?.desktop ?? true,
                                mobile: e.target.checked,
                              },
                            })
                          }
                        />
                      }
                      label="نمایش در موبایل"
                    />
                    <Divider />
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      زمان‌بندی نمایش کمپین (با تطبیق شمسی)
                    </Typography>
                    <TextField
                      size="small"
                      type="datetime-local"
                      label="شروع نمایش (اختیاری، زمان محلی شما)"
                      value={isoToLocalInput(selectedBlock.startsAt)}
                      slotProps={{ inputLabel: { shrink: true }, htmlInput: { dir: 'ltr' } }}
                      helperText={
                        selectedBlock.startsAt
                          ? `معادل شمسی (تهران): ${formatJalaliTehran(selectedBlock.startsAt)}`
                          : undefined
                      }
                      onChange={(e) =>
                        updateSelectedBlock({
                          startsAt: localInputToIso(e.target.value),
                        })
                      }
                    />
                    <TextField
                      size="small"
                      type="datetime-local"
                      label="پایان نمایش (اختیاری، زمان محلی شما)"
                      value={isoToLocalInput(selectedBlock.endsAt)}
                      slotProps={{ inputLabel: { shrink: true }, htmlInput: { dir: 'ltr' } }}
                      helperText={
                        selectedBlock.endsAt
                          ? `معادل شمسی (تهران): ${formatJalaliTehran(selectedBlock.endsAt)}`
                          : undefined
                      }
                      onChange={(e) =>
                        updateSelectedBlock({
                          endsAt: localInputToIso(e.target.value),
                        })
                      }
                    />
                  </Stack>
                )}
              </Stack>
            ) : null}
          </Box>
        </Box>
      </Box>
      <VisualDiffDialog
        open={diffOpen}
        diff={diff}
        onClose={() => setDiffOpen(false)}
        onConfirmApply={() => {
          setDiffOpen(false);
          onApply({ hero, homeBlocks: blocks, announcement, appearance, palette, design, font });
          onClose();
        }}
      />
      <SharePreviewPopover
        anchorEl={shareAnchor}
        previewUrl={previewUrl}
        storefrontUrl={storefrontUrl}
        onClose={() => setShareAnchor(null)}
      />
      <Dialog
        open={confirmCloseOpen}
        onClose={() => setConfirmCloseOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>تغییرات ذخیره‌نشده دارید</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {diff.totalChanges.toLocaleString('fa-IR')} تغییر انجام داده‌اید که هنوز در سرور ذخیره
            نشده است. چطور مایلید ادامه دهید؟
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmCloseOpen(false)}>ادامهٔ ویرایش</Button>
          <Button
            color="error"
            onClick={() => {
              setConfirmCloseOpen(false);
              onClose();
            }}
          >
            خروج بدون ذخیره
          </Button>
          <Button
            variant="contained"
            disabled={savingDraft}
            onClick={() => {
              setConfirmCloseOpen(false);
              void handleSaveDirectly(true);
            }}
          >
            ذخیره و خروج
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}
