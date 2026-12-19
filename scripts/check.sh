#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export PIP_CACHE_DIR="$PWD/.cache/pip"
export MPLCONFIGDIR="$PWD/.cache/matplotlib"
.venv/bin/python -m pip check
.venv/bin/python -m pytest -q
npm --prefix frontend ls --depth=0
npm --prefix frontend test
npm --prefix frontend run build
.venv/bin/python scripts/pilot.py
