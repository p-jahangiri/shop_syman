import type { Product, Variant } from '@sayman/web-shared/lib/shared/types.ts';

export const insuranceAttributeKey = 'insurance';

export function productInsurance(
  product: Pick<Product, 'attributes' | 'insurance'>,
  variant: Pick<Variant, 'attributes' | 'insurance'>,
) {
  return (
    variant.insurance?.trim() ||
    variant.attributes?.[insuranceAttributeKey]?.trim() ||
    product.insurance?.trim() ||
    product.attributes[insuranceAttributeKey]?.trim()
  );
}
