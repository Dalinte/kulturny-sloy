#!/usr/bin/env bash
# Картинки карточек. Обычный npm run thumbs снял бы мельницу без крыльев: в игре они отдельный узел.
# Здесь на время съёмки собирается целая мельница, её картинка и ложится в windmill.webp.
cd "$(dirname "$0")/../.." || exit 1
trap 'rm -f public/models/zz_card.glb' EXIT
CARD=1 bash art/blender/build.sh era3 | grep -E 'rror|line'
[ -f public/models/zz_card.glb ] || { echo 'Мельница для карточки не собралась' >&2; exit 1; }
npm run thumbs || exit 1
mv public/ui/thumbs/windmill_card.webp public/ui/thumbs/windmill.webp && rm -f public/ui/thumbs/windmill_sails.webp
