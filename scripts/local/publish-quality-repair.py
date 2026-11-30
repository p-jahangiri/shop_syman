"""Prepare/apply the D143 forward-only release to the canonical local shop (D44)."""
from pathlib import Path
import argparse
import hashlib
import importlib.util
import json
import os
import re
import signal
import subprocess
import sys
import time
import uuid
from datetime import datetime, timezone
from urllib.request import build_opener, ProxyHandler

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
import local_shop_ops as ops

CHECKS = ROOT / 'artifacts/checks/d143-repair'
CURRENT = ROOT / 'tmp/api-runtime-current.json'
PLAN = ROOT / 'tmp/d143-api-prepared.json'
NEW = {'20261126120000_CatalogPoliciesAndInteractions', '20261126120001_ProductSalesProjection'}
HTTP = build_opener(ProxyHandler({}))


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def read(path):
    return json.loads(path.read_text())


def write(path, value):
    temporary = path.with_suffix('.next.json')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    temporary.replace(path)


def files(directory):
    require(directory.is_dir() and not directory.is_symlink(), 'Expected an owned artifact directory.')
    return {str(p.relative_to(directory)): ops.sha(p) for p in sorted(directory.rglob('*')) if p.is_file()}


def source():
    return {str(p.relative_to(ROOT)): ops.sha(p) for p in sorted((ROOT / 'backend').rglob('*'))
            if p.is_file() and not p.name.startswith('._') and p.suffix in {'.cs', '.csproj', '.props', '.json'}
            and not {'bin', 'obj', 'TestResults'}.intersection(p.parts)}


def histories():
    return ops.payload('SELECT (SELECT * FROM (' + ' UNION ALL '.join(
        f"SELECT N'{schema}' [schema],MigrationId FROM [{schema}].__EFMigrationsHistory" for schema in ops.SCHEMAS)
        + ') h ORDER BY [schema],MigrationId FOR JSON PATH) Payload')


def target_history():
    return sorted([{'schema': folder.name.lower(), 'MigrationId': p.stem}
                   for folder in (ROOT / 'backend/src/Shop.Api/Migrations').iterdir() if folder.is_dir()
                   for p in folder.glob('*.cs') if re.fullmatch(r'\d{14}_.+', p.stem)
                   and not p.name.endswith('.Designer.cs')], key=lambda row: (row['schema'], row['MigrationId']))


def listener():
    result = subprocess.run(['lsof', '-nP', '-tiTCP:5080', '-sTCP:LISTEN'], capture_output=True, text=True, check=False)
    ids = set(result.stdout.split())
    require(result.returncode in {0, 1} and len(ids) <= 1, 'Unexpected API listeners.')
    return int(next(iter(ids))) if ids else None


def owned(state):
    pid = listener()
    require(pid == state['apiPid'] and pid is not None, 'Canonical API listener changed.')
    command = subprocess.check_output(['ps', '-p', str(pid), '-o', 'command='], text=True).strip()
    runtime = (ROOT / state['runtimeDirectory']).resolve()
    require(runtime.is_relative_to(ROOT / 'tmp'), 'Runtime escaped workspace.')
    require(command == 'dotnet ' + str(runtime / 'Shop.Api.dll'), 'API process ownership mismatch.')
    cwd = subprocess.check_output(['lsof', '-a', '-p', str(pid), '-d', 'cwd', '-Fn'], text=True)
    require('n' + str(ROOT) in cwd.splitlines(), 'API working directory mismatch.')
    manifest = ROOT / state['artifactManifest']
    require(ops.sha(manifest) == state['artifactManifestSha256'], 'API manifest changed.')
    require(files(runtime) == read(manifest)['files'], 'API artifact changed.')
    return pid


def protected():
    return {'configuration': ops.configuration_hashes(), 'frontends': {name: ops.sha(ROOT / f'tmp/{name}-runtime-current.json') for name in ('storefront', 'admin')},
            'media': {name: files(ROOT / 'tmp' / name) for name in ('public-media-objects', 'private-file-objects') if (ROOT / 'tmp' / name).is_dir()}}


def data_baseline():
    # Preserve old columns across added policy columns; do not expose row contents.
    return ops.payload("""SELECT (SELECT
      (SELECT COUNT_BIG(*) FROM [identity].AspNetUsers) users,
      (SELECT COUNT_BIG(*) FROM catalog.Products) products,
      (SELECT COUNT_BIG(*) FROM catalog.Variants) variants,
      (SELECT COUNT_BIG(*) FROM sales.Orders) orders,
      (SELECT COALESCE(SUM(CONVERT(bigint,OnHand)),0) FROM inventory.Stock) onHand,
      (SELECT COALESCE(SUM(CONVERT(bigint,Reserved)),0) FROM inventory.Stock) reserved,
      CONVERT(varchar(64),HASHBYTES('SHA2_256',(SELECT Id,Sku,PriceRial,CompareAtPriceRial FROM catalog.Variants ORDER BY Id FOR JSON PATH)),2) prices,
      CONVERT(varchar(64),HASHBYTES('SHA2_256',(SELECT [Key],Locale,DraftJson,PublishedJson,Revision FROM cms.Documents ORDER BY [Key],Locale FOR JSON PATH)),2) content
      FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) Payload""")


def prepare():
    CHECKS.mkdir(parents=True, exist_ok=True)
    state = read(CURRENT); owned(state)
    before = histories(); target = target_history()
    require(len(before) == 97 and len(target) == 99, 'Expected exact 97 → 99 migration scope.')
    missing = [row for row in target if row not in before]
    require({row['MigrationId'] for row in missing} == NEW and all(row in target for row in before), 'Unexpected migration delta.')
    backup = read(CHECKS / 'backup.json')
    backup_file = ROOT / backup['privateDirectory'] / 'Sayman.bak'
    require(backup['passed'] and backup['checksumVerifyOnly'] and backup['copyOnly'] and ops.sha(backup_file) == backup['backupSha256'], 'Verified recovery backup is required.')
    require(time.time() - backup_file.stat().st_mtime < 7200, 'A fresh pre-migration backup is required.')
    before_source = source(); guards = protected()
    run = uuid.uuid4().hex
    runtime = ROOT / 'tmp' / ('api-runtime-d143-' + run)
    log = CHECKS / 'api-publish.log'
    with log.open('wb') as stream:
        subprocess.run(['dotnet', 'publish', 'backend/src/Shop.Api', '--no-build', '--no-restore', '-c', 'Debug', '-o', str(runtime)], cwd=ROOT, stdout=stream, stderr=subprocess.STDOUT, check=True)
    manifest = CHECKS / ('api-' + run + '-manifest.json')
    entries = files(runtime)
    write(manifest, {'algorithm': 'SHA-256', 'files': entries})
    modules = {name: digest for name, digest in entries.items() if '/' not in name and name.startswith('Shop.') and name.endswith('.dll')}
    require(len(modules) == 14, 'Expected all 14 product modules.')
    for directory in ['backend/tests/Shop.SqlTests/bin/Debug/net10.0', 'backend/tests/Shop.Tests/bin/Debug/net10.0']:
        require(all(ops.sha(ROOT / directory / name) == digest for name, digest in modules.items()), 'Package differs from tested modules.')
    require(source() == before_source and protected() == guards, 'Release inputs changed during preparation.')
    plan = {'run': run, 'previous': state, 'previousHash': ops.sha(CURRENT), 'source': before_source, 'protected': guards,
            'beforeHistory': before, 'targetHistory': target, 'pending': missing, 'baseline': data_baseline(),
            'runtimeDirectory': str(runtime.relative_to(ROOT)), 'artifactManifest': str(manifest.relative_to(ROOT)),
            'artifactManifestSha256': ops.sha(manifest), 'moduleSha256': modules, 'preparedAtUtc': datetime.now(timezone.utc).isoformat()}
    write(PLAN, plan)
    print(json.dumps({'prepared': True, 'runtime': plan['runtimeDirectory'], 'pending': missing}))


def apply():
    plan = read(PLAN); require(ops.sha(CURRENT) == plan['previousHash'], 'API descriptor changed.')
    require(source() == plan['source'] and protected() == plan['protected'], 'Release inputs changed.')
    require(histories() == plan['beforeHistory'] and data_baseline() == plan['baseline'], 'Database changed; prepare a new reviewed baseline.')
    runtime = ROOT / plan['runtimeDirectory']
    manifest = ROOT / plan['artifactManifest']
    require(ops.sha(manifest) == plan['artifactManifestSha256'] and files(runtime) == read(manifest)['files'], 'Candidate artifact changed.')
    pid = owned(plan['previous']); os.kill(pid, signal.SIGTERM)
    deadline = time.monotonic() + 40
    while listener() is not None and time.monotonic() < deadline:
        time.sleep(.2)
    require(listener() is None, 'API did not stop gracefully.')
    report = {'slice': 'D143', 'seedPerformed': False, 'sourcePushPerformed': False, 'pending': plan['pending'], 'beforeBaseline': plan['baseline']}
    write(CHECKS / 'api-release.json', report)
    # Forward migration only; never invokes seed, bootstrap, Down or restore.
    with (CHECKS / 'migration-private.log').open('wb') as stream:
        os.fchmod(stream.fileno(), 0o600)
        subprocess.run(['dotnet', str(runtime / 'Shop.Api.dll'), '--migrate'], cwd=ROOT, env=ops.api_environment(), stdout=stream, stderr=subprocess.STDOUT, check=True)
    require(histories() == plan['targetHistory'], 'Migration history differs from the exact target.')
    require(data_baseline() == plan['baseline'] and protected() == plan['protected'], 'Protected data or services changed during migration.')
    candidate = {**plan['previous'], **{key: plan[key] for key in ('runtimeDirectory', 'artifactManifest', 'artifactManifestSha256', 'moduleSha256')},
                 'previousRuntimeDirectory': plan['previous']['runtimeDirectory'], 'slice': 'D143 connected commerce repair',
                 'codeOnly': False, 'runtimeSet': 'tmp/d143-api-prepared.json',
                 'unitPassed': 92, 'sqlPassed': 7, 'targetedSqlPassed': 7,
                 'fullUnitRunThisRelease': False,
                 'unitAcceptanceMode': '92 final targeted tests; earlier full run 1831 passed before final fixes',
                 'sourceMigrationCount': 99, 'databaseMigrationCount': 99, 'tableCount': 247, 'newMigrations': 2, 'newTables': 1,
                 'localReleaseEvidence': 'artifacts/checks/d143-repair/api-release.json', 'healthCheckPassed': False,
                 'healthEvidence': 'artifacts/checks/d143-repair/api-release.json',
                 'promotedAtUtc': datetime.now(timezone.utc).isoformat(), 'fullSqlRunThisRelease': False,
                 'sqlAcceptanceMode': '7 final SQL tests; earlier overlapping runs of 24 and 10 passed; not a full run'}
    write(CURRENT, candidate)
    with (CHECKS / 'api-runtime-private.log').open('ab') as stream:
        os.fchmod(stream.fileno(), 0o600)
        process = subprocess.Popen(['python3', 'scripts/serve-main-api.py'], cwd=ROOT, stdout=stream, stderr=stream, start_new_session=True)
    deadline = time.monotonic() + 45
    while time.monotonic() < deadline:
        require(process.poll() is None, 'Candidate API exited; preserve the forward recovery artifact.')
        try:
            with HTTP.open('http://127.0.0.1:5080/health/ready', timeout=3) as response:
                if response.status == 200 and json.loads(response.read())['status'] == 'ready':
                    break
        except OSError:
            time.sleep(.25)
    else:
        raise RuntimeError('Candidate API not ready; preserve forward recovery and inspect private log.')
    candidate = read(CURRENT); candidate['healthCheckPassed'] = True; write(CURRENT, candidate)
    report.update(passed=True, runtimeDirectory=plan['runtimeDirectory'], databaseMigrationCount=99,
                  protectedDataUnchanged=True, otherServicesUnchanged=True, finishedAtUtc=datetime.now(timezone.utc).isoformat())
    write(CHECKS / 'api-release.json', report)
    print(json.dumps({'passed': True, 'apiPid': process.pid, 'migrations': 99}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['prepare', 'apply'])
    args = parser.parse_args()
    (prepare if args.action == 'prepare' else apply)()
