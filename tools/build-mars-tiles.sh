#!/bin/sh
# Solar System Scope CC BY 4.0. Eight columns west to east, north row first.
set -eu
cd "$(dirname "$0")/.."
mkdir -p assets/terrain/mars-orbit
convert assets/tex/hires/mars.jpg -crop 1024x1024 +repage -strip -sampling-factor 4:4:4 -quality 92 'assets/terrain/mars-orbit/%d.jpg'
