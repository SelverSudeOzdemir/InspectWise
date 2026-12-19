#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export PIP_CACHE_DIR="$PWD/.cache/pip"
python3.12 -m venv .venv
.venv/bin/python -m pip install pip==26.3.1
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m pip check
npm --prefix frontend ci
