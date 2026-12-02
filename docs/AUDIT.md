# Codebase, UX & Performance Audit — Sayman Shop (2026-12-02)

Baseline audit performed under standing authorization **D146 (D45)** against the single local environment (`storefront:3000`, `API:5080`, `admin:3173`, SQL Server `Sayman` on `11433`).

---

## Baseline vs. After Metrics

| Metric | Before | After |
| --- | --- | --- |
| API `/health/ready` | `84ms` (HTTP 200) | `31.9ms` (HTTP 200) |
| Admin `/` shell | `7.6ms` (HTTP 200) | `1.3ms` (HTTP 200) |
| Storefront `/fa` SSR | `146ms` (HTTP 200) | `141.8ms` (HTTP 200) |
| Admin `app-*.js` shell chunk | `408 KB` | `272 KB` (`-33.3%`) |
| Admin `index-*.js` entry chunk | `136 KB` | `56 KB` (`-58.8%`) |
| Admin `dynamic-studio` chunk | inline | `30 KB` (+ lazy `menu` `3.2 KB`, `layouts` `2.5 KB`) |
| Admin contract tests | `453 / 453` passing | `458 / 458` passing (+ `60 / 60` proxy tests) |
| Backend dynamic workspace tests | `5 / 5` passing | `6 / 6` passing |
| ESLint & Prettier | `0` errors, `8` format drift | `0` errors, `0` warnings, `0` format drift |

---

## Prioritized Findings

### P1 — High Priority (Completed in this cycle)
1. **Dynamic Admin Panel Full Entity Coverage (`inventory`, `serial_inventory`, `product`, `order`, `customer`, `used_item`, `return_request`, `ticket`):** ✅ Completed
   - All admin operational pages are now connected to `useDynamicEntityWorkspace` (drawer + dynamic columns + saved `GridLayoutBar` + safe CSV export with dynamic columns).
2. **Modularized `DynamicStudioPage`:** ✅ Completed
   - Extracted `apps/admin/src/features/dynamic-studio/{dynamic-field-templates.ts,dynamic-layouts-tab.tsx,dynamic-menu-tab.tsx,field-editor-card.tsx,live-preview-panel.tsx}` and added dropdown entity selector, field search, permanent delete (`?permanent=true`), and 18 supported field types.
3. **Automated Contract & Unit Tests for Dynamic Workspace, CSV Export & Proxy DELETE:** ✅ Completed
   - Added `apps/admin/tests/dynamic-workspace.test.ts` (5 tests), `apps/admin/server.test.mjs` DELETE allowlist test (60/60 passing), and `backend/tests/Shop.Tests/DynamicWorkspaceTests.cs` (6/6 passing).
4. **Prettier Formatting Drift:** ✅ Completed
   - `npm run format`, `npm run lint`, and `npm run typecheck:admin` all pass with 0 errors and 0 warnings.

### P2 — Medium Priority (Next slices)
5. **Oversized Monolithic Admin Pages & API Composition:**
   - Several legacy pages exceed 900–1600 lines (`sourcing-receiving.tsx` 1624, `sms-workspace.tsx` 1326, `operations.tsx` 1288, `workspace-data-table.tsx` 1113, `staff.tsx` 992, `app.tsx` 977) and `Shop.Api/Program.cs` (751 lines) still combines DI wiring, middleware, and inline endpoint handlers. Incremental extraction by feature/domain is recommended.
6. **Admin Bundle Chunk Size (`app` `408 KB` → `272 KB`, `index` `136 KB` → `56 KB`):** ✅ Completed
   - Lazy-loaded `AdminDashboard`, 5 heavy `*CommandGuard` feature modules in `app.tsx`, and `DynamicMenuTab`/`DynamicLayoutsTab` in `DynamicStudioPage`.
7. **Unified Quality Command (`npm run quality`):** ✅ Completed
   - Added `npm run quality` to root `package.json` running lint, format check, storefront/admin typechecks, admin contract tests, and admin server proxy tests.

### P3 — Operational / Housekeeping
8. **Historical Retained Assets in `tmp/admin-runtime-*`:**
   - `publish-local-frontends.py` carries forward 5,430 historical hashed assets across local releases. Periodic pruning via `scripts/local/cleanup-local-artifacts.py` keeps disk usage bounded.
9. **macOS External Volume AppleDouble (`._*`) Files:**
   - External SSD volume creates `._*` sidecar files (including in `.git/objects/pack/`), causing benign git `non-monotonic index` warnings. Avoid rewriting git history; strip `._*` only inside build/publish runtime folders as already done.
