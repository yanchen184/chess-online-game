#!/usr/bin/env bash
# Builds crazygames/checkmate-climb/checkmate-climb-crazygames.zip. Run from anywhere.
set -euo pipefail
cd "$(dirname "$0")/../.."
npm run build:crazygames
python crazygames/tools/pack.py dist-crazygames crazygames/checkmate-climb/checkmate-climb-crazygames.zip crazygames
