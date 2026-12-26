#!/usr/bin/env bash
# Лист моделей по эпохам, одна сборка на все снимки: bash art/blender/look.sh era1 era2
cd "$(dirname "$0")/../.." || exit 1
skip=()
for s in "$@"; do SHOT_BUILD=models npm run shot -- "${skip[@]}" --size 2300x1500 --page models.html --query "?set=$s&cols=${COLS:-6}&step=1.15${ONLY:+&only=$ONLY}" --name "m-$s" --wait 400 2>&1 | grep -E 'Ошибка|error|моделей'; skip=(--skip-build); done
