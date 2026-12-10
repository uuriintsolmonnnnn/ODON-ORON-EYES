#!/usr/bin/env bash
# Packs the project (without node_modules/.next) into .cache/bundle.tgz so a
# cloud session can render post images, then bring results back.
set -e
cd "$(dirname "$0")/.."
mkdir -p .cache
tar czf .cache/bundle.tgz --exclude=./node_modules --exclude=./.next --exclude=./.cache --exclude=./.DS_Store --exclude=./tsconfig.tsbuildinfo .
ls -la .cache/bundle.tgz
