# Codebase, UX & Performance Audit — Sayman Shop (2026-12-02)

Baseline audit performed under standing authorization **D146 (D45)** against the single local environment (`storefront:3000`, `API:5080`, `admin:3173`, SQL Server `Sayman` on `11433`).

---

## Baseline Metrics (Before)

| Metric | Measurement |
| --- | --- |
| API `/health/ready` | `84ms` (HTTP 200, 18 B) |
| Admin `/` shell | `7.6ms` (HTTP 200, 964 B HTML) |
| Storefront `/fa` SSR | `146ms` (HTTP 200, 167.8 KB HTML) |
| Storefront `/fa/catalog` SSR | `263ms` (HTTP 200, 142.9 KB HTML) |
| Admin JS largest chunks | `product-variants-table` `444 KB`, `app` `408 KB`, `persian-date-field` `223 KB`, `react-core` `214 KB`, `index` `136 KB` |
| Admin CSS main chunk | `index.css` `97 KB` |
| Admin contract tests | `453 / 453` passing |
| Backend dynamic workspace tests | `5 / 5` passing |
| ESLint | `0` errors, `0` warnings |
| Prettier `format:check` | `8` recently added/edited dynamic admin files need formatting |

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
6. **Admin Bundle Chunk Size (`app` 408 KB, `product-variants-table` 444 KB):**
   - Lazy-loading heavy feature dialogs/tabs (like `DynamicStudioPage` sub-tabs and MUI pickers) keeps initial load lean.
7. **Pre-commit Quality Hook:**
   - `npm run lint`, `npm run format:check`, and `typecheck` currently run manually; adding a lightweight git pre-commit hook or `quality` npm script enforces consistency automatically.

### P3 — Operational / Housekeeping
8. **Historical Retained Assets in `tmp/admin-runtime-*`:**
   - `publish-local-frontends.py` carries forward 5,430 historical hashed assets across local releases. Periodic pruning via `scripts/local/cleanup-local-artifacts.py` keeps disk usage bounded.
9. **macOS External Volume AppleDouble (`._*`) Files:**
   - External SSD volume creates `._*` sidecar files (including in `.git/objects/pack/`), causing benign git `non-monotonic index` warnings. Avoid rewriting git history; strip `._*` only inside build/publish runtime folders as already done.
