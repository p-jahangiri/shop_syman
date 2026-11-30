export type ProductHelpContent = {
  accessoriesEnabled: boolean;
  accessoryIds: string[];
  questions: { question: string; answer: string }[];
  isDemo: boolean;
};
export type ProductHelpDraft = {
  document: null | { draftJson: string; publishedJson?: string | null; version: string };
};
type Transport = <T>(path: string, init?: RequestInit) => Promise<T>;
const empty: ProductHelpContent = {
  accessoriesEnabled: true,
  accessoryIds: [],
  questions: [],
  isDemo: false,
};
export const productHelpContent = (source: ProductHelpDraft): ProductHelpContent =>
  source.document
    ? JSON.parse(source.document.draftJson)
    : { ...empty, accessoryIds: [], questions: [] };
export async function saveProductHelp(
  transport: Transport,
  id: string,
  source: ProductHelpDraft,
  input: ProductHelpContent,
) {
  const readPath = `/admin/content/product-help/fa/${id}`;
  const path = `/admin/content/product-help-${id}/fa`;
  const current = await transport<ProductHelpDraft>(readPath);
  const wanted = JSON.stringify(input);
  if (
    current.document?.publishedJson &&
    JSON.stringify(JSON.parse(current.document.publishedJson)) === wanted &&
    JSON.stringify(productHelpContent(current)) === wanted
  )
    return;
  let saved = current;
  if (JSON.stringify(productHelpContent(current)) !== wanted) {
    if (current.document?.version !== source.document?.version)
      throw new Error('محتوای راهنمای کالا تغییر کرده است؛ فرم را دوباره باز کنید.');
    await transport(path, {
      method: 'PUT',
      body: JSON.stringify({ version: current.document?.version ?? null, content: input }),
    });
    saved = await transport<ProductHelpDraft>(readPath);
  }
  if (!saved.document || JSON.stringify(productHelpContent(saved)) !== wanted)
    throw new Error('ذخیرهٔ محتوای کالا قابل تأیید نیست؛ دوباره تلاش کنید.');
  await transport(path + '/publish', {
    method: 'POST',
    body: JSON.stringify({ version: saved.document.version }),
  });
}
