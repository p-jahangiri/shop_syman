"""Prune stale local build artifacts, old runtimes, and check logs while keeping active services intact."""
from pathlib import Path
import argparse
import json
import shutil
import subprocess


def collect_protected(root: Path, *, keep_prepared: bool) -> set[Path]:
    protected: set[Path] = set()

    for name in ("api", "storefront", "admin"):
        descriptor = root / f"tmp/{name}-runtime-current.json"
        if descriptor.is_file():
            protected.add(descriptor.resolve())
            try:
                data = json.loads(descriptor.read_text())
            except Exception:
                continue
            for key in ("runtimeDirectory", "artifactManifest", "localReleaseEvidence"):
                value = data.get(key)
                if isinstance(value, str) and value:
                    protected.add((root / value).resolve())

    aggregate = root / "tmp/local-runtime-current.json"
    if aggregate.is_file():
        protected.add(aggregate.resolve())

    # Preserve local uploaded media storage directories.
    for media_dir in ("tmp/public-media-objects", "tmp/private-file-objects"):
        p = root / media_dir
        if p.exists():
            protected.add(p.resolve())

    if keep_prepared:
        for fname in ("tmp/frontend-quality-build.json", "tmp/frontend-quality-prepared.json"):
            p = root / fname
            if p.is_file():
                protected.add(p.resolve())
                try:
                    data = json.loads(p.read_text())
                except Exception:
                    continue
                for key in ("nextDirectory", "adminDirectory"):
                    value = data.get(key)
                    if isinstance(value, str) and value:
                        protected.add((root / value).resolve())
                for svc in (data.get("services") or {}).values():
                    cand = (svc or {}).get("candidate") or {}
                    for key in ("runtimeDirectory", "artifactManifest", "localReleaseEvidence"):
                        value = cand.get(key)
                        if isinstance(value, str) and value:
                            protected.add((root / value).resolve())

    for log_name in (
        "artifacts/checks/frontend-quality-storefront-main.log",
        "artifacts/checks/frontend-quality-admin-main.log",
    ):
        protected.add((root / log_name).resolve())

    return protected


def is_protected(path: Path, protected: set[Path]) -> bool:
    resolved = path.resolve()
    for keep in protected:
        if resolved == keep or keep.is_relative_to(resolved) or resolved.is_relative_to(keep):
            return True
    return False


def remove_entry(path: Path) -> bool:
    for _ in range(3):
        if not path.exists() and not path.is_symlink():
            return True
        try:
            if path.is_symlink() or path.is_file():
                path.unlink(missing_ok=True)
            else:
                subprocess.run(["rm", "-rf", str(path)], check=False)
        except Exception:
            pass
        if not path.exists() and not path.is_symlink():
            return True
    return False


def cleanup_old_builds(root: Path, *, keep_prepared: bool = False) -> dict[str, int]:
    protected = collect_protected(root, keep_prepared=keep_prepared)
    removed = {"tmp": 0, "storefrontNext": 0, "adminDist": 0, "artifacts": 0}

    # 1. Clean stale entries in tmp/
    tmp_dir = root / "tmp"
    if tmp_dir.is_dir():
        for entry in list(tmp_dir.iterdir()):
            if is_protected(entry, protected):
                continue
            if remove_entry(entry):
                removed["tmp"] += 1

    # 2. Clean stale isolated Next.js build folders in apps/storefront/
    storefront_dir = root / "apps/storefront"
    if storefront_dir.is_dir():
        for entry in list(storefront_dir.iterdir()):
            if not entry.name.startswith(".next-qa"):
                continue
            if is_protected(entry, protected):
                continue
            if remove_entry(entry):
                removed["storefrontNext"] += 1

    # 3. Clean stale isolated Admin build folders in apps/admin/
    admin_dir = root / "apps/admin"
    if admin_dir.is_dir():
        for entry in list(admin_dir.iterdir()):
            if not entry.name.startswith("dist-qa"):
                continue
            if is_protected(entry, protected):
                continue
            if remove_entry(entry):
                removed["adminDist"] += 1

    # 4. Clean stale files & subdirectories in artifacts/
    artifacts_dir = root / "artifacts"
    if artifacts_dir.is_dir():
        for entry in list(artifacts_dir.iterdir()):
            if entry.name == "checks" and entry.is_dir():
                for check_entry in list(entry.iterdir()):
                    if is_protected(check_entry, protected):
                        continue
                    if remove_entry(check_entry):
                        removed["artifacts"] += 1
            else:
                if is_protected(entry, protected):
                    continue
                if remove_entry(entry):
                    removed["artifacts"] += 1

    return removed


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--keep-prepared",
        action="store_true",
        help="Keep currently prepared/built candidate artifacts referenced in tmp/frontend-quality-*.json.",
    )
    args = parser.parse_args()
    repo_root = Path(__file__).resolve().parents[2]
    before_free = shutil.disk_usage(repo_root).free
    counts = cleanup_old_builds(repo_root, keep_prepared=args.keep_prepared)
    after_free = shutil.disk_usage(repo_root).free
    freed_gb = round((after_free - before_free) / (1024**3), 2)
    print(json.dumps({"removed": counts, "freedGiB": freed_gb}))
