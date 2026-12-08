import type {
  HomeBlock,
  SiteAppearance,
  SiteContent,
} from '@sayman/web-shared/lib/shared/types.ts';

export type BuilderDiffSummary = {
  heroChanged: boolean;
  announcementChanged: boolean;
  appearanceChanged: boolean;
  added: HomeBlock[];
  removed: HomeBlock[];
  modified: HomeBlock[];
  reordered: boolean;
  totalChanges: number;
};

export function computeBuilderDiff(
  initial: {
    hero: SiteContent['hero'];
    blocks: readonly HomeBlock[];
    announcement?: string;
    appearance?: SiteAppearance;
  },
  current: {
    hero: SiteContent['hero'];
    blocks: readonly HomeBlock[];
    announcement?: string;
    appearance?: SiteAppearance;
  },
): BuilderDiffSummary {
  const heroChanged = JSON.stringify(initial.hero) !== JSON.stringify(current.hero);
  const announcementChanged = (initial.announcement ?? '') !== (current.announcement ?? '');
  const appearanceChanged =
    JSON.stringify(initial.appearance ?? {}) !== JSON.stringify(current.appearance ?? {});

  const initialMap = new Map(initial.blocks.map((b) => [b.id, b]));
  const currentMap = new Map(current.blocks.map((b) => [b.id, b]));

  const added = current.blocks.filter((b) => !initialMap.has(b.id));
  const removed = initial.blocks.filter((b) => !currentMap.has(b.id));
  const modified = current.blocks.filter((b) => {
    const prev = initialMap.get(b.id);
    return prev ? JSON.stringify(prev) !== JSON.stringify(b) : false;
  });

  const sharedInitialIds = initial.blocks.filter((b) => currentMap.has(b.id)).map((b) => b.id);
  const sharedCurrentIds = current.blocks.filter((b) => initialMap.has(b.id)).map((b) => b.id);
  const reordered = sharedInitialIds.some((id, idx) => sharedCurrentIds[idx] !== id);

  const totalChanges =
    Number(heroChanged) +
    Number(announcementChanged) +
    Number(appearanceChanged) +
    added.length +
    removed.length +
    modified.length +
    Number(reordered);

  return {
    heroChanged,
    announcementChanged,
    appearanceChanged,
    added,
    removed,
    modified,
    reordered,
    totalChanges,
  };
}
