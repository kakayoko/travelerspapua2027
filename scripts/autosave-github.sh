#!/usr/bin/env bash
set -euo pipefail

# Helper untuk menyimpan (autosave) perubahan kode ke GitHub dengan aman.
# File sensitif (.env, data/store.json, data/private_uploads/, public/uploads/)
# sudah diabaikan otomatis oleh .gitignore.

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "Folder ini belum terhubung ke Git. Hubungkan dulu lewat tombol GitHub di AI Studio atau jalankan: git init"
  exit 1
fi

BRANCH="$(git branch --show-current || true)"
if [ -z "$BRANCH" ]; then
  BRANCH="main"
fi

if [ -z "$(git status --porcelain)" ]; then
  echo "Tidak ada perubahan baru untuk disimpan ke GitHub."
  exit 0
fi

MSG="${1:-update: autosave $(date '+%Y-%m-%d %H:%M')}"

git add -A
# Pastikan file sensitif tidak pernah ikut ter-commit meski ada perubahan aturan git
git reset -- .env .env.* data/store.json data/private_uploads public/uploads 2>/dev/null || true

if [ -z "$(git diff --cached --name-only)" ]; then
  echo "Tidak ada file kode yang berubah (file data/rahasia dilewati dengan aman)."
  exit 0
fi

git commit -m "$MSG"
git push -u origin "$BRANCH"
echo "Berhasil disimpan & dikirim ke GitHub (branch: $BRANCH)."
