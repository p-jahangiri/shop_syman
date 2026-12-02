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

### P1 — High Priority (Fixing in this cycle)
1. **Dynamic Admin Panel Incomplete Coverage (`orders`, `customers`):**
   - `Inventory` and `Products` are connected to `useDynamicEntityWorkspace` + `GridLayoutBar`, while `Orders` and `Customers` still lack dynamic columns, dynamic row drawer, and saved grid layouts despite backend/DB support already being live.
2. **Oversized `DynamicStudioPage` (760 lines):**
   - `apps/admin/src/pages/settings/dynamic-studio.tsx` mixes three distinct responsibilities (Entity Field Builder, Menu Builder, Grid Layout Manager) in a single component. Splitting into focused feature sub-components under `apps/admin/src/features/dynamic-studio/` improves readability, code splitting, and maintainability.
3. **Missing Automated Contract Tests for Dynamic Workspace & Dynamic Menu:**
   - `apps/admin/src/api/contracts/dynamic-workspace.ts` and dynamic menu override behavior in `filteredNavigationGroups` lack unit/contract tests in `apps/admin/tests/`.
4. **Prettier Formatting Drift on 8 New/Edited Files:**
   - 8 files from the dynamic admin slice failed `npm run format:check`. Formatting must be 100% clean before commit.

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
