#!/usr/bin/env bash
# Пересобирает наборы моделей: bash art/blender/build.sh era1 hill. Без имён собирает все, не больше трёх сразу.
cd "$(dirname "$0")/../.." || exit 1
[ $# -gt 0 ] || set -- era1 era2 era3 era4 era5 hill
printf '%s\n' "$@" | xargs -P 3 -I{} sh -c "blender -b --factory-startup -t 1 -P art/blender/{}.py > art/blender/scratch/{}.log 2>&1"
for s in "$@"; do grep -E 'Error|error|line [0-9]|h=|ГОТОВО|НЕТ ДЕТАЛИ' "art/blender/scratch/$s.log"; done
