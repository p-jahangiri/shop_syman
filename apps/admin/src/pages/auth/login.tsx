import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldCheck } from 'lucide-react';
import { api, save, setToken, ApiError } from '../../api/api';
import { ErrorBox, Field } from '../../components/ui';
import { InitialStaffPassword } from '../../auth/initial-staff-password';
import { PasswordInput } from '../../components/forms/password-input';
import { RecoverMfaForm } from '../../auth/recover-mfa-form';
import { normalizeMfaCode } from '../../api/contracts/staff/mfa-recovery-contract';
import { AdminBrandIdentity } from '../../layout/admin-brand';
import {
  authenticatorUri,
  mfaSetupSchema,
  mfaGrantDeadline,
  mfaRemainingSeconds,
  formatMfaRemaining,
  type MfaSetup,
} from '../../api/contracts/staff/mfa-setup-contract';
import type { Session } from '../../types/types';
const storefrontUrl = (import.meta.env.VITE_STOREFRONT_URL ?? 'http://127.0.0.1:3000').replace(
  /\/$/,
  '',
);
const loginSchema = z.object({
  identifier: z.string().min(1, 'نام کاربری یا ایمیل را وارد کنید.').max(256),
  password: z.string().min(1, 'رمز را وارد کنید.').max(128),
});

export function Login({ onSession }: { onSession: (session: Session) => void }) {
  const [pending, setPending] = useState<Session | null>(null);
  const [setup, setSetup] = useState<MfaSetup | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(Date.now());
  const locked = useRef(false);
  const generation = useRef(0);
  const renderedGeneration = generation.current;
  const [code, setCode] = useState('');
  const [recovering, setRecovering] = useState(false);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [lockoutDeadline, setLockoutDeadline] = useState(0);
  const [lockoutRemaining, setLockoutRemaining] = useState(0);
  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: 'admin', password: '' },
  });
  const remaining = mfaRemainingSeconds(deadline, now);
  const expired = !!pending && remaining === 0;
  const hasPending = pending !== null;
  useEffect(() => {
    if (!hasPending) return;
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 1000);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [hasPending]);

  useEffect(() => {
    if (!lockoutDeadline) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((lockoutDeadline - Date.now()) / 1000));
      setLockoutRemaining(left);
      if (left === 0) {
        setLockoutDeadline(0);
        setError(undefined);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutDeadline]);

  function handleLockout(e: unknown) {
    if (e instanceof ApiError && (e.code === 'account_locked' || e.status === 423)) {
      let until = 0;
      if (e.detail) {
        const parsed = Date.parse(e.detail);
        if (!Number.isNaN(parsed) && parsed > Date.now()) {
          until = parsed;
        }
      }
      if (!until) until = Date.now() + 3 * 60 * 1000;
      setLockoutDeadline(until);
      setLockoutRemaining(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    }
  }
  function challenge(result: Session) {
    const time = Date.now();
    setToken(result.accessToken);
    setPending(result);
    setDeadline(mfaGrantDeadline(result.accessToken, result.expiresIn, time));
    setNow(time);
  }
  function back() {
    generation.current++;
    setPending(null);
    setSetup(null);
    setCode('');
    setRecovering(false);
    setError(undefined);
    setDeadline(0);
    setToken('');
    resetField('password');
  }
  function begin() {
    if (locked.current) return false;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    return true;
  }
  function finish() {
    locked.current = false;
    setBusy(false);
  }
  function active() {
    const time = Date.now();
    setNow(time);
    if (mfaRemainingSeconds(deadline, time) > 0) return true;
    setCode('');
    return false;
  }
  function failed(error: unknown) {
    handleLockout(error);
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      (error.code === 'request_failed' || pending?.requiresPasswordChange)
    ) {
      setDeadline(0);
      setCode('');
      setError(undefined);
    } else
      setError(
        error instanceof ApiError && error.status === 401 && error.code === 'invalid_credentials'
          ? new Error(
              'کد تأیید پذیرفته نشد. کد تازهٔ برنامه را وارد کنید و تنظیم خودکار ساعت گوشی را بررسی کنید.',
            )
          : error,
      );
  }
  async function password(values: z.infer<typeof loginSchema>) {
    if (!begin()) return;
    try {
      const result = await api<Session>('/auth/password', {
        method: 'POST',
        headers: { 'X-Sayman-Admin': '1' },
        body: JSON.stringify(values),
      });
      if (result.requiresMfa || result.requiresPasswordChange) challenge(result);
      else onSession(result);
    } catch (e) {
      handleLockout(e);
      setError(e);
    } finally {
      resetField('password');
      finish();
    }
  }
  async function enroll() {
    if (pending?.requiresPasswordChange || !pending?.requiresEnrollment || !active() || !begin())
      return;
    try {
      const raw = await save<unknown>('/auth/mfa/setup', {});
      const parsed = mfaSetupSchema.safeParse(raw);
      if (!parsed.success)
        throw new Error('اطلاعات راه‌اندازی Authenticator قابل تأیید نیست. دوباره وارد شوید.');
      setSetup(parsed.data);
      challenge({ ...pending, accessToken: parsed.data.accessToken });
    } catch (e) {
      failed(e);
    } finally {
      finish();
    }
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!active() || code.length !== 6 || !begin()) return;
    try {
      const session = await save<Session>('/auth/mfa/verify', { code });
      setSetup(null);
      setCode('');
      onSession(session);
    } catch (e) {
      failed(e);
    } finally {
      setCode('');
      finish();
    }
  }
  const passwordChange = pending?.requiresPasswordChange === true;
  const recovery =
    !passwordChange && !!pending && (recovering || pending.requiresRecovery === true);
  const needsSetup = !!pending?.requiresEnrollment && !setup;
  return (
    <main className="login">
      <div className="login-story">
        <a
          className="admin-brand admin-brand-login"
          href={`${storefrontUrl}/fa`}
          target="_blank"
          rel="noreferrer"
          aria-label="سایمان؛ رفتن به فروشگاه"
        >
          <AdminBrandIdentity />
        </a>
        <div>
          <span className="eyebrow">فضای مدیریت فروشگاه</span>
          <h1>
            هر انتخاب خوب، <br />
            از جزئیات شروع می‌شود.
          </h1>
          <p>کالا، محتوا و عملیات فروشگاه را از یک نقطه مدیریت کنید.</p>
        </div>
        <small>سایمان · پنل عملیات</small>
      </div>
      <div className="login-area">
        <section className="login-card">
          <div className="login-icon">
            <ShieldCheck size={27} />
          </div>
          <h2>
            {passwordChange
              ? 'رمز اختصاصی خود را بسازید'
              : recovery
                ? 'بازیابی تأیید دومرحله‌ای'
                : pending
                  ? 'تأیید دومرحله‌ای'
                  : 'ورود به مدیریت'}
          </h2>
          <p className="muted">
            {passwordChange
              ? 'برای اولین ورود، تغییر رمز اولیه الزامی است.'
              : recovery
                ? 'از یکی از کدهای پشتیبان حساب خود استفاده کنید.'
                : pending
                  ? needsSetup
                    ? 'Authenticator حساب خود را راه‌اندازی کنید.'
                    : 'کد برنامهٔ Authenticator را وارد کنید.'
                  : 'از حساب مدیریتی اختصاصی خود استفاده کنید.'}
          </p>
          <ErrorBox error={error} />
          {lockoutRemaining > 0 && (
            <div
              className="notice notice-lockout"
              role="alert"
              style={{
                marginBottom: '1rem',
                border: '1px solid var(--warning)',
                backgroundColor: 'color-mix(in oklch, var(--warning) 14%, var(--surface))',
                color: 'var(--ink)',
                padding: '0.85rem 1rem',
                borderRadius: '8px',
                textAlign: 'center',
              }}
            >
              <strong
                style={{
                  display: 'block',
                  fontSize: '0.95rem',
                  marginBottom: '0.35rem',
                  color: 'var(--warning)',
                }}
              >
                ⚠️ حساب کاربری موقتاً قفل شده است
              </strong>
              <p style={{ margin: '0 0 0.5rem', fontSize: '0.85rem' }}>
                به دلیل ورود مکرر رمز اشتباه، حساب به مدت ۳ دقیقه محدود شد. تا پایان زمان‌سنج زیر
                امکان تلاش مجدد وجود ندارد:
              </p>
              <div
                style={{
                  fontWeight: 'bold',
                  fontSize: '1.4rem',
                  direction: 'ltr',
                  fontFamily: 'monospace',
                  color: 'var(--warning)',
                  letterSpacing: '1px',
                }}
              >
                ⏱️ {String(Math.floor(lockoutRemaining / 60)).padStart(2, '0')}:
                {String(lockoutRemaining % 60).padStart(2, '0')}
              </div>
            </div>
          )}
          {expired ? (
            <div className="notice" role="alert">
              <strong>مهلت تأیید تمام شد</strong>
              <p>
                برای ادامه دوباره با رمز عبور وارد شوید. اگر این حساب را به Authenticator اضافه
                کرده‌اید، همان مدخل را نگه دارید و کد تازهٔ آن را وارد کنید.
              </p>
              <button className="primary" disabled={busy} type="button" onClick={back}>
                ورود دوباره
              </button>
            </div>
          ) : (
            <>
              {pending && (
                <p className="mfa-countdown">
                  زمان باقی‌ماندهٔ این مرحله: <bdi>{formatMfaRemaining(remaining)}</bdi>
                </p>
              )}
              {passwordChange ? (
                <InitialStaffPassword
                  active={active}
                  busy={busy}
                  onBegin={begin}
                  onFinish={finish}
                  onBack={back}
                  onFailure={failed}
                  onChanged={(result) => {
                    if (generation.current !== renderedGeneration) return;
                    setSetup(null);
                    setCode('');
                    setError(undefined);
                    challenge(result);
                  }}
                />
              ) : recovery ? (
                <RecoverMfaForm
                  onBack={back}
                  onRecovered={(result) => {
                    if (generation.current !== renderedGeneration) return;
                    challenge(result);
                    setSetup(null);
                    setCode('');
                    setRecovering(false);
                    setError(undefined);
                  }}
                />
              ) : pending ? (
                <form onSubmit={verify}>
                  {needsSetup ? (
                    <div className="notice">
                      <p>
                        با انتخاب راه‌اندازی، QR و کلید خصوصی ورود دومرحله‌ای نمایش داده می‌شود. آن
                        را فقط در برنامهٔ Authenticator خود ثبت کنید.
                      </p>
                      <button className="primary" type="button" disabled={busy} onClick={enroll}>
                        {busy ? 'در حال آماده‌سازی…' : 'راه‌اندازی Authenticator'}
                      </button>
                    </div>
                  ) : (
                    <>
                      {setup && (
                        <div className="notice mfa-setup">
                          <strong>راه‌اندازی Authenticator</strong>
                          <p>
                            در برنامهٔ Authenticator گزینهٔ افزودن حساب و اسکن QR را انتخاب کنید.
                          </p>
                          <div className="mfa-qr">
                            <QRCodeSVG
                              value={authenticatorUri(setup)}
                              size={224}
                              marginSize={4}
                              level="M"
                              bgColor="#ffffff"
                              fgColor="#000000"
                              role="img"
                              title="QR راه‌اندازی Authenticator"
                            />
                          </div>
                          <p>یا کلید زیر را دستی با نوع «بر اساس زمان» وارد کنید:</p>
                          <code dir="ltr" className="mfa-secret">
                            {setup.secret}
                          </code>
                          <small>
                            حساب <bdi>{setup.account}</bdi> · صادرکننده <bdi>{setup.issuer}</bdi> ·
                            ۶ رقم · ۳۰ ثانیه
                          </small>
                          <small className="mfa-private-note">
                            QR و کلید خصوصی را فقط نزد خود نگه دارید.
                          </small>
                        </div>
                      )}
                      <Field label="کد شش‌رقمی">
                        <input
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          value={code}
                          onChange={(e) => setCode(normalizeMfaCode(e.target.value))}
                          required
                          dir="ltr"
                        />
                      </Field>
                      <button className="primary" disabled={busy || code.length !== 6}>
                        {busy ? 'در حال بررسی…' : 'تأیید و ورود'}
                      </button>
                    </>
                  )}
                  {!pending.requiresEnrollment && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setCode('');
                        setError(undefined);
                        setRecovering(true);
                      }}
                    >
                      به Authenticator دسترسی ندارم
                    </button>
                  )}
                  <button disabled={busy} type="button" onClick={back}>
                    بازگشت
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSubmit(password)}>
                  <Field label="نام کاربری یا ایمیل">
                    <input
                      autoComplete="username"
                      dir="ltr"
                      disabled={busy || lockoutRemaining > 0}
                      {...register('identifier')}
                    />
                  </Field>
                  {errors.identifier && (
                    <small className="invalid">{errors.identifier.message}</small>
                  )}
                  <Field label="رمز عبور">
                    <PasswordInput
                      aria-label="رمز عبور"
                      autoComplete="current-password"
                      dir="ltr"
                      disabled={busy || lockoutRemaining > 0}
                      {...register('password')}
                    />
                  </Field>
                  {errors.password && <small className="invalid">{errors.password.message}</small>}
                  <button className="primary" disabled={busy || lockoutRemaining > 0}>
                    {busy
                      ? 'در حال ورود…'
                      : lockoutRemaining > 0
                        ? `امکان تلاش مجدد تا ${String(Math.floor(lockoutRemaining / 60)).padStart(2, '0')}:${String(lockoutRemaining % 60).padStart(2, '0')}`
                        : 'ورود امن'}
                  </button>
                </form>
              )}
            </>
          )}
          <p className="login-note">
            پس از ورود، از «امنیت حساب» رمز شخصی خود را تنظیم و کدهای پشتیبان را ذخیره کنید. ورود
            کارکنان با رمز و Authenticator است؛ کد پیامکی مشتریان در این صفحه کاربرد ندارد. پس از
            چند تلاش ناموفق، حساب موقتاً قفل می‌شود؛ از تکرار رمز حدسی خودداری کنید.
          </p>
        </section>
      </div>
    </main>
  );
}
