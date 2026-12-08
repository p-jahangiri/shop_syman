import { portableHomeBlocksSchema } from '@sayman/web-shared/lib/content/home-blocks-contract.ts';
import type { HomeBlock } from '@sayman/web-shared/lib/shared/types.ts';

export type SavedBlockSymbol = {
  id: string;
  name: string;
  savedAt: string;
  block: HomeBlock;
};

const STORAGE_KEY = 'sayman:vb:saved-blocks:v1';
const MAX_SAVED_SYMBOLS = 24;

export function parseSavedBlocks(raw: string | null): SavedBlockSymbol[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid: SavedBlockSymbol[] = [];
    for (const item of parsed) {
      if (
        !item ||
        typeof item !== 'object' ||
        typeof (item as SavedBlockSymbol).id !== 'string' ||
        typeof (item as SavedBlockSymbol).name !== 'string'
      ) {
        continue;
      }
      const checked = portableHomeBlocksSchema.safeParse([(item as SavedBlockSymbol).block]);
      if (checked.success && checked.data[0]) {
        valid.push({
          id: (item as SavedBlockSymbol).id,
          name: (item as SavedBlockSymbol).name,
          savedAt:
            typeof (item as SavedBlockSymbol).savedAt === 'string'
              ? (item as SavedBlockSymbol).savedAt
              : new Date().toISOString(),
          block: checked.data[0] as HomeBlock,
        });
      }
    }
    return valid.slice(0, MAX_SAVED_SYMBOLS);
  } catch {
    return [];
  }
}

export function loadSavedBlocks(): SavedBlockSymbol[] {
  if (typeof window === 'undefined') return [];
  return parseSavedBlocks(window.localStorage.getItem(STORAGE_KEY));
}

export function saveBlockSymbol(
  current: readonly SavedBlockSymbol[],
  block: HomeBlock,
  name: string,
): SavedBlockSymbol[] {
  const cleanName = name.trim() || block.title || block.kind;
  const entry: SavedBlockSymbol = {
    id: `sym_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    savedAt: new Date().toISOString(),
    block: structuredClone(block),
  };
  const next = [entry, ...current].slice(0, MAX_SAVED_SYMBOLS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function deleteSavedBlockSymbol(
  current: readonly SavedBlockSymbol[],
  symbolId: string,
): SavedBlockSymbol[] {
  const next = current.filter((item) => item.id !== symbolId);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function instantiateSavedBlock(symbol: SavedBlockSymbol): HomeBlock {
  return {
    ...structuredClone(symbol.block),
    id: `${symbol.block.kind}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
  };
}
