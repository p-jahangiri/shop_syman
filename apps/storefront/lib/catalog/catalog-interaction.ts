// A tab-scoped random receipt deduplicates rerenders and network retries. No account data is sent.
export function recordCatalogInteraction(kind: 'view' | 'search', value: string) {
  if (!value) return;
  const key = `sayman.interaction.${kind}.${value}`;
  let id: string;
  try {
    id = sessionStorage.getItem(key) || crypto.randomUUID().replaceAll('-', '');
    sessionStorage.setItem(key, id);
  } catch {
    return;
  }
  void fetch('/api/catalog/fa/interaction', {
    method: 'POST',
    credentials: 'omit',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id,
      kind,
      ...(kind === 'view' ? { productId: value } : { query: value }),
    }),
  }).catch(() => {});
}
