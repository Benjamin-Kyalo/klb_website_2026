"""Local development settings that never touch production.

Point DATABASE_URL at either a local PostgreSQL database or a Supabase
PostgreSQL instance. The DATABASE_URL environment variable determines which
is used.

    Local PostgreSQL example:
        $env:DATABASE_URL="postgres://postgres:Bmk@2026@127.0.0.1:5432/klb_verify"

    Supabase PostgreSQL example:
        $env:DATABASE_URL="postgresql://postgres.urdtnoaavhwafaswelst:Bmk@justaqua32011904@aws-0-eu-west-2.pooler.supabase.com:6543/postgres?sslmode=require"

Media and backups are written to backend/media and backend/backups, both of
which are already ignored by git.
"""
import os
from pathlib import Path

from .settings import *  # noqa: F401,F403

_DATABASE_URL = (os.getenv("DATABASE_URL") or "").strip()

BASE = Path(__file__).resolve().parent.parent

if not _DATABASE_URL:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE / "dev.sqlite3",
        }
    }

MEDIA_ROOT = BASE / "media"
BACKUP_ROOT = BASE / "backups"
MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
BACKUP_ROOT.mkdir(parents=True, exist_ok=True)

DEBUG = True