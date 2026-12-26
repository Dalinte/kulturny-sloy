# Картинки интерфейса

Задания лежат в `briefs/`, исходники рядом в png, готовое в `public/ui`. Режет и сжимает одна команда:

    python3 art/images/cut.py            всё
    python3 art/images/cut.py tray case  только названное

Новая картинка: `briefs/<имя>.body.txt` с описанием, перед ним общий кусок из `_style.txt`, образцами служат `title.png` и `docs/concept.png`.

| Исходник | Куда попадает |
|---|---|
| `title`, `camp`, `museum`, `catalog`, `omens`, `shop`, `victory`, `crate` | `public/ui/screens`, фоны экранов. Поражение берёт рамку победы и гасит цвет |
| `core`, `tray`, `desk`, `wheel`, `plaque`, `label` | `public/ui/desk`, предметы стола. `label` ещё даёт бумагу без люверса |
| `case` | витрина (край, ячейка, край) и пояс (пряжка, гладкий ремень, карман, перёд кармана) |
| `plates` | `public/ui/plates`, восемь табличек, которые тянутся по середине, и доска `wood` из таблички славы |
| `props` | `public/ui/props`: знаки эпох, постамент, чехол, лампа, печать, стрелка |
| `strata` | `public/ui/strata`, пять полос земли |
| `icons-tools`, `icons-tags`, `seals` | `public/ui/icons`, печати легенд в `public/ui/seals` |
| `keeper` | `public/ui/keeper`, четыре лица музейного смотрителя: обычное, объясняет, радуется, сочувствует |
| `finds-1`, `finds-2`, `dooms`, `banners`, `exhibits-1`, `exhibits-2` | одноимённые папки в `public/ui` |

Всего 28 картинок из 30. Обложка ссылки `public/ui/cover.jpg` снимается с фасада: `tools/steps/cover.ts`, потом `cut.py cover`.
Места ниш, крючков, подставок, ящиков и залов измерены по картинкам и записаны в `src/ui/screens`. Перерисовал фон, перемерь и их.
