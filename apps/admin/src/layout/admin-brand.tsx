import { imagePreviewUrl } from '../api/contracts/media/media-contract';

export type AdminBrandInfo = {
  name?: string;
  latinName?: string;
  logoUrl?: string;
};

export function AdminBrandIdentity({ brand }: { brand?: AdminBrandInfo }) {
  const name = brand?.name?.trim() || 'سایمان';
  const latinName = brand?.latinName?.trim() || 'SAYMAN';
  const logoSrc =
    (brand?.logoUrl ? imagePreviewUrl(brand.logoUrl) : '') || '/products/sayman-mark-olive-v1.png';
  return (
    <>
      <span className="admin-brand-mark" aria-hidden="true">
        <img
          src={logoSrc}
          alt=""
          width={64}
          height={64}
          decoding="async"
          style={{ objectFit: 'contain' }}
        />
      </span>
      <span className="admin-brand-wordmark">
        <b>{name}</b>
        <small lang="en" dir="ltr">
          {latinName}
        </small>
      </span>
    </>
  );
}
