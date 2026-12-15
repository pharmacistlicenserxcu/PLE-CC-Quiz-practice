"""Build a clean, Cloudflare-Pages-ready static output folder in dist/."""
import os
from pathlib import Path
import shutil
import stat
import sys

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'

CLOUDFLARE_MAX_FILE_BYTES = 25 * 1024 * 1024
CLOUDFLARE_MAX_FILES = 20_000

REQUIRED_ROOT_FILES = (
    'index.html',
    'sw.js',
    'manifest.json',
    'quiz-data-offline.js',
    'battle-bank.json',
)

OPTIONAL_ROOT_FILES = (
    'favicon.ico',
    'favicon.svg',
    'favicon-16x16.png',
    'favicon-32x32.png',
    'favicon-48x48.png',
    'apple-touch-icon.png',
    'icon-192.png',
    'icon-512.png',
)

PUBLIC_DIRS = ('assets', 'data', 'images', 'vendor')

IGNORED_NAMES = {'.DS_Store', 'Thumbs.db', '__pycache__', 'desktop.ini', 'Desktop.ini'}
IGNORED_SUFFIXES = ('.tmp', '.bak', '.pyc')
FORBIDDEN_SUFFIXES = ('.xlsx', '.py', '.bat', '.env', '.pem', '.key', '.gs')

HEADERS_CONTENT = """/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/
  Cache-Control: public, max-age=0, must-revalidate

/index.html
  Cache-Control: public, max-age=0, must-revalidate

/sw.js
  Cache-Control: public, max-age=0, must-revalidate

/quiz-data-offline.js
  Cache-Control: public, max-age=0, must-revalidate

/battle-bank.json
  Cache-Control: public, max-age=0, must-revalidate

/data/banks/*
  Cache-Control: public, max-age=0, must-revalidate

/data/pvp.json
  Cache-Control: public, max-age=0, must-revalidate

/data/cc1/*
  Cache-Control: public, max-age=86400
"""


def ignore_junk(_dir, names):
    return [
        n for n in names
        if n in IGNORED_NAMES or n.endswith(IGNORED_SUFFIXES)
    ]


def is_forbidden_file(path: Path) -> bool:
    name_low = path.name.lower()
    if path.suffix.lower() in FORBIDDEN_SUFFIXES or name_low.startswith('.env'):
        return True
    if path.suffix.lower() == '.json' and any(
        tok in name_low for tok in ('service_account', 'service-account', 'credentials', 'secret', 'gemini-sheets')
    ):
        return True
    return False


def _handle_remove_readonly(func, path, _exc):
    os.chmod(path, stat.S_IWRITE)
    func(path)


def _clean_dir(path: Path) -> None:
    if not path.exists():
        return
    if sys.version_info >= (3, 12):
        shutil.rmtree(path, onexc=_handle_remove_readonly)
    else:
        shutil.rmtree(path, onerror=_handle_remove_readonly)


def build_dist() -> int:
    for req in REQUIRED_ROOT_FILES:
        if not (ROOT / req).is_file():
            print(f'ERROR: Missing required file: {req}', file=sys.stderr)
            return 1

    _clean_dir(DIST)
    DIST.mkdir(parents=True, exist_ok=True)

    for fname in REQUIRED_ROOT_FILES + OPTIONAL_ROOT_FILES:
        src = ROOT / fname
        if src.is_file():
            shutil.copy2(src, DIST / fname)

    for dname in PUBLIC_DIRS:
        src_dir = ROOT / dname
        if src_dir.is_dir():
            shutil.copytree(src_dir, DIST / dname, ignore=ignore_junk, dirs_exist_ok=True)

    (DIST / '_headers').write_text(HEADERS_CONTENT, encoding='utf-8', newline='\n')

    all_files = sorted(p for p in DIST.rglob('*') if p.is_file())
    if len(all_files) > CLOUDFLARE_MAX_FILES:
        print(f'ERROR: {len(all_files)} files exceed Cloudflare limit of {CLOUDFLARE_MAX_FILES}', file=sys.stderr)
        return 1

    oversized = []
    forbidden = []
    total_bytes = 0
    largest_path = None
    largest_bytes = -1

    for fpath in all_files:
        if is_forbidden_file(fpath):
            forbidden.append(fpath.relative_to(DIST).as_posix())
        size = fpath.stat().st_size
        total_bytes += size
        if size >= CLOUDFLARE_MAX_FILE_BYTES:
            oversized.append((fpath.relative_to(DIST).as_posix(), size))
        if size > largest_bytes:
            largest_bytes = size
            largest_path = fpath.relative_to(DIST).as_posix()

    if forbidden:
        print(f'ERROR: Forbidden files found in dist/: {forbidden}', file=sys.stderr)
        return 1
    if oversized:
        for rel, sz in oversized:
            print(f'ERROR: File exceeds 25 MiB Cloudflare limit: {rel} ({sz / (1024 * 1024):.2f} MiB)', file=sys.stderr)
        return 1

    total_mib = total_bytes / (1024 * 1024)
    largest_mib = max(largest_bytes, 0) / (1024 * 1024)
    print(f'Built dist/: {len(all_files)} files, {total_mib:.2f} MiB total, largest: {largest_path} ({largest_mib:.2f} MiB)')
    return 0


if __name__ == '__main__':
    raise SystemExit(build_dist())
