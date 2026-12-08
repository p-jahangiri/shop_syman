export function upsertCategoryTemplate<T extends { id: string; defaultCategoryIds: string[] }>(
  items: readonly T[],
  selected: T,
): T[] {
  const others = items
    .filter((item) => item.id !== selected.id)
    .map((item) => ({
      ...item,
      defaultCategoryIds: item.defaultCategoryIds.filter(
        (id) => !selected.defaultCategoryIds.includes(id),
      ),
    }));
  return [...others, selected];
}
