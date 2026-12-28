#!/bin/sh
# Собирает картинки дома заново: фасад для живого города (img/face) и готовые картинки (town, house, dawn, hall, cabin, og, touch). Минут пятнадцать.
# Люди за окнами: art/real/lyudi-zal.jpg и lyudi-kabinka.jpg, у каждого рядом контур -kontur.png. Если рядом лежит lyudi-holl.jpg, люди появятся и в вестибюле.
# Нужны Python 3.13 и node с playwright. Дом: house.py и build.py. Те же размеры записаны в js/house.js, меняйте вместе.
# Город без дома берётся из истории git, запись названа в файле before. Готовое ложится поверх img/ и art/real.
set -e
cd "$(dirname "$0")"
mkdir -p out
.env/bin/python -c 'import bpy, cv2, PIL' 2>/dev/null || { python3.13 -m venv .env; .env/bin/pip install -q --extra-index-url https://download.blender.org/pypi/ bpy==5.3.1 numpy opencv-python-headless pillow; }
P=.env/bin/python
LETTERS=0 $P build.py site env 1400 1176 40 out/env.exr         # фасад без букв: рассеянный свет
LETTERS=0 $P build.py site lamps 1400 1176 56 out/lamps.exr     # и отдельно лампы
$P pack.py
$P save.py face
GROUND=0 $P build.py still env 2752 1536 40 out/s_env.exr       # крупный дом для версии без 3D
GROUND=0 $P build.py still lamps 2752 1536 56 out/s_lamps.exr
node shot.js
$P still_house.py
$P still_town.py
$P save.py
