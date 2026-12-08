# کیفیت کد

ESLint 9 با تنظیم flat در `eslint.config.mjs` برای TypeScript، React Hooks، دسترس‌پذیری JSX و قواعد Next.js فعال است. ابزارها با نسخهٔ ثابت در `tools/lint/package.json` نگهداری می‌شوند تا نسخهٔ TypeScript برنامه تغییر نکند.

```sh
npm ci
npm ci --prefix tools/lint --ignore-scripts
npm run check:code
```

`check:code` شامل lint بدون warning، بررسی Prettier و typecheck هر دو برنامه است. `npm run lint:fix` و `npm run format` اصلاحات قابل انجام را اعمال می‌کنند. فایل‌های تولیدی، وابستگی‌ها، runtime، شواهد محلی و metadataهای `._*` وارد lint نمی‌شوند. اجرای lint از workspace پنل یا فروشگاه نیز همین تنظیم مشترک را اعمال می‌کند.

آزمون‌ها مستقل و محلی اجرا می‌شوند. فایل خروجی، دیتابیس موقت، اطلاعات ورود و artifactهای آزمون داخل بستهٔ انتشار کد قرار نمی‌گیرند. طبق درخواست D144، تغییر فایل‌های تست نیز از کامیت تحویلی این برش خارج می‌ماند، مگر مالک صریحاً دامنه را تغییر دهد. این محدودیت به معنای موفقیت آزمون‌های CI روی سورس تست قدیمی نیست.
