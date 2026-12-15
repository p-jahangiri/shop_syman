'use client';
import { customerCreditScopeJournal } from '@sayman/web-shared/lib/credit/credit-purchase-scope-journal.ts';
import { downloadPrivateCreditDocument } from '@sayman/web-shared/lib/credit/credit-document-download.ts';
import type { CreditDocumentDownload } from '@sayman/web-shared/lib/credit/credit-document-contract.ts';
import { customerCreditSubmissionJournal } from '@sayman/web-shared/lib/credit/credit-submission-journal.ts';
import { customerCreditDocumentJournal } from '@sayman/web-shared/lib/credit/credit-document-journal.ts';
import { useCallback, useMemo } from 'react';
import { ChevronLeft, CreditCard, History } from 'lucide-react';
import { useCustomerSession } from '../auth/auth-provider';
import { useI18n, useStorefront } from '../navigation/locale-provider';
import Link from '../navigation/localized-link';
import { Button } from '../shared/ui';
import { CreditApplicationsWorkspace } from '@sayman/web-shared/components/credit/credit-applications-workspace';
import { customerCreditConsentJournal } from '@sayman/web-shared/lib/credit/credit-requirements-journal.ts';
import { customerCreditApplicationJournal } from '@sayman/web-shared/lib/credit/credit-application-journal.ts';
import { isPurchaseKindEnabled } from '../../lib/catalog/purchasing';
export function CustomerCreditApplications() {
  const auth = useCustomerSession(),
    { locale } = useI18n(),
    { dataSource, purchaseMethods } = useStorefront(),
    text = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  const transport = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const owner = auth.store.snapshot().session?.user.id,
        response = await auth.store.fetch(path, init),
        raw = await response.json().catch(() => null),
        current = auth.store.snapshot();
      if (current.status !== 'member' || current.session?.user.id !== owner)
        throw Object.assign(Error('Session changed'), { status: 0, code: 'session_changed' });
      if (!response.ok)
        throw Object.assign(Error('Credit request unavailable'), {
          status: response.status,
          code: typeof raw?.title === 'string' ? raw.title : 'credit_application_unavailable',
        });
      return raw;
    },
    [auth.store],
  );
  const downloadOwner = auth.session?.user.id ?? null,
    downloadRevision = auth.store.viewRevision();
  const download = useMemo<CreditDocumentDownload>(
    () => (path, id, file, signal) =>
      downloadPrivateCreditDocument(
        (path, init) => auth.store.fetch(path, init),
        () => {
          const current = auth.store.snapshot();
          return (
            !!downloadOwner &&
            current.status === 'member' &&
            current.session?.user.id === downloadOwner &&
            auth.store.viewRevision() === downloadRevision
          );
        },
        path,
        id,
        file,
        signal,
      ),
    [auth.store, downloadOwner, downloadRevision],
  );
  return (
    <div className="container support-tickets-page credit-hub-page">
      <header className="credit-hub-header">
        <nav className="breadcrumbs" aria-label={text('مسیر صفحه', 'Breadcrumb')}>
          <Link href="/account">{text('حساب کاربری', 'My account')}</Link>
          <ChevronLeft size={14} aria-hidden="true" />
          <span>{text('درخواست‌های خرید چکی', 'Cheque applications')}</span>
        </nav>
        <div className="credit-hub-header-card">
          <span className="credit-hub-header-icon" aria-hidden="true">
            <CreditCard size={23} />
          </span>
          <div>
            <h1>{text('درخواست‌های خرید چکی', 'Cheque applications')}</h1>
            <p>
              {text(
                'ثبت پروندهٔ خرید چکی، بارگذاری مدارک و پیگیری وضعیت بررسی اعتبارسنجی.',
                'Submit cheque applications, upload documents and track review status.',
              )}
            </p>
          </div>
          <Link href="/credit/purchases" className="button button-outline">
            <History size={16} aria-hidden="true" />
            {text('محاسبات و سفارش‌های چکی', 'Cheque calculations & orders')}
          </Link>
        </div>
      </header>
      {dataSource !== 'api' ? (
        <div className="card-panel credit-hub-guest">
          <p>
            {text(
              'درخواست خصوصی در این نسخه در دسترس نیست.',
              'Private applications are unavailable in this preview.',
            )}
          </p>
        </div>
      ) : auth.status === 'member' && auth.session ? (
        <CreditApplicationsWorkspace
          canCreate={isPurchaseKindEnabled(purchaseMethods, 'cheque')}
          recoveryLink={
            <Link href="/checkout">{text('بررسی نتیجهٔ سفارش', 'Check order outcome')}</Link>
          }
          key={auth.session.user.id}
          owner={auth.session.user.id}
          locale={locale}
          transport={transport}
          journal={customerCreditApplicationJournal}
          consentJournal={customerCreditConsentJournal}
          submissionJournal={customerCreditSubmissionJournal}
          documentJournal={customerCreditDocumentJournal}
          scopeJournal={customerCreditScopeJournal}
          download={download}
        />
      ) : auth.status === 'restoring' ? (
        <p role="status">{text('در حال بررسی حساب…', 'Checking your account…')}</p>
      ) : (
        <section className="card-panel credit-hub-guest">
          <p>
            {text(
              'برای دیدن و ذخیرهٔ پیش‌نویس خصوصی، وارد حساب خود شوید.',
              'Sign in to view and save private application drafts.',
            )}
          </p>
          <div className="credit-hub-guest-actions">
            {auth.status === 'unavailable' && (
              <Button type="button" variant="outline" onClick={() => void auth.store.restore()}>
                {text('بررسی دوبارهٔ حساب', 'Recheck account')}
              </Button>
            )}
            <Button asChild>
              <Link href="/account?returnTo=/credit">{text('ورود به حساب', 'Sign in')}</Link>
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
