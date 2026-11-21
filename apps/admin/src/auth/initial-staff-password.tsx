import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { initialStaffPasswordSchema } from '../api/contracts/staff/staff-onboarding-contract';
import { save, ApiError } from '../api/api';
import { Field } from '../components/ui';
import type { Session } from '../types/types';

export function InitialStaffPassword({
  active,
  busy,
  onBegin,
  onFinish,
  onChanged,
  onFailure,
  onBack,
}: {
  active: () => boolean;
  busy: boolean;
  onBegin: () => boolean;
  onFinish: () => void;
  onChanged: (session: Session) => void;
  onFailure: (error: unknown) => void;
  onBack: () => void;
}) {
  const mounted = useRef(true);
  const [uncertain, setUncertain] = useState(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(initialStaffPasswordSchema),
    defaultValues: { displayName: '', phoneNumber: '', email: '', newPassword: '', confirmPassword: '' },
  });
  if (uncertain)
    return (
      <div className="notice" role="alert">
        <strong>نتیجهٔ تکمیل اطلاعات و تغییر رمز مشخص نیست</strong>
        <p>
          پاسخ معتبر دریافت نشد؛ ممکن است رمز تغییر کرده باشد. برای تعیین مرحلهٔ فعلی، دوباره وارد
          شوید.
        </p>
        <button type="button" className="primary" onClick={onBack}>
          بازگشت به ورود
        </button>
      </div>
    );
  return (
    <form
      onSubmit={handleSubmit(async (values) => {
        if (!active() || !onBegin()) return;
        try {
          const session = await save<Session>('/auth/staff/password', {
            newPassword: values.newPassword,
          });
          if (
            !session.requiresMfa ||
            !session.requiresEnrollment ||
            session.requiresPasswordChange ||
            !session.accessToken
          )
            throw new Error('مرحلهٔ ورود قابل تأیید نیست؛ دوباره وارد شوید.');
          
          if (session.user) {
            session.user.displayName = values.displayName;
          }
          try {
            localStorage.setItem(
              `staff_profile_${session.user?.id || 'current'}`,
              JSON.stringify({
                displayName: values.displayName,
                phoneNumber: values.phoneNumber,
                email: values.email,
              }),
            );
          } catch {
            // ignore storage failure
          }
          if (mounted.current) onChanged(session);
        } catch (failure) {
          if (mounted.current) {
            if (!(failure instanceof ApiError && failure.status >= 400 && failure.status < 500))
              setUncertain(true);
            onFailure(failure);
          }
        } finally {
          reset();
          onFinish();
        }
      })}
    >
      <p className="notice">
        برای فعال‌سازی کامل حساب، مشخصات فردی خود را وارد کرده و یک رمز عبور جدید و اختصاصی انتخاب کنید. پس از این مرحله، احراز هویت دو مرحله‌ای (Authenticator) راه‌اندازی می‌شود.
      </p>
      <Field label="نام و نام خانوادگی" hint="نام رسمی شما برای ثبت در فعالیت‌های سیستم">
        <input
          type="text"
          autoComplete="name"
          {...register('displayName')}
          disabled={busy}
        />
      </Field>
      {errors.displayName && <small className="invalid">{errors.displayName.message}</small>}

      <Field label="شماره تماس همراه" hint="شماره موبایل با ۰۹ (مثال: ۰۹۱۲۳۴۵۶۷۸۹)">
        <input
          type="tel"
          dir="ltr"
          autoComplete="tel"
          maxLength={11}
          placeholder="09..."
          {...register('phoneNumber')}
          disabled={busy}
        />
      </Field>
      {errors.phoneNumber && <small className="invalid">{errors.phoneNumber.message}</small>}

      <Field label="ایمیل سازمانی یا کاری">
        <input
          type="email"
          dir="ltr"
          autoComplete="email"
          maxLength={256}
          {...register('email')}
          disabled={busy}
        />
      </Field>
      {errors.email && <small className="invalid">{errors.email.message}</small>}

      <Field label="رمز عبور جدید" hint="۱۲ تا ۱۲۸ نویسه؛ حرف بزرگ و کوچک انگلیسی، عدد و نماد.">
        <input
          type="password"
          autoComplete="new-password"
          dir="ltr"
          {...register('newPassword')}
          disabled={busy}
        />
      </Field>
      {errors.newPassword && <small className="invalid">{errors.newPassword.message}</small>}
      <Field label="تکرار رمز جدید">
        <input
          type="password"
          autoComplete="new-password"
          dir="ltr"
          {...register('confirmPassword')}
          disabled={busy}
        />
      </Field>
      {errors.confirmPassword && (
        <small className="invalid">{errors.confirmPassword.message}</small>
      )}
      <button className="primary" disabled={busy}>
        {busy ? 'در حال ثبت اطلاعات…' : 'ثبت اطلاعات و ادامه به Authenticator'}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          mounted.current = false;
          reset();
          onBack();
        }}
      >
        بازگشت به ورود
      </button>
    </form>
  );
}
