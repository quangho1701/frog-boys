#!/usr/bin/env bash
# Download CC0 PBR textures, HDRI, and models from Poly Haven.
# Idempotent: skips files that already exist and are non-empty.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PH="https://dl.polyhaven.org/file/ph-assets"

fetch() { # url dest
  local url=$1 dest=$2
  if [[ -s "$dest" ]]; then echo "skip  $(basename "$dest")"; return 0; fi
  echo "get   $(basename "$dest")"
  curl -fsSL --retry 3 -o "$dest" "$url"
}

tex() { # slug maps...
  local slug=$1; shift
  mkdir -p "$ROOT/public/textures/$slug"
  for m in "$@"; do
    fetch "$PH/Textures/jpg/2k/$slug/${slug}_${m}_2k.jpg" \
      "$ROOT/public/textures/$slug/${slug}_${m}_2k.jpg"
  done
}

tex brick_wall_09 diff nor_gl arm
tex brick_wall_13 diff nor_gl arm
tex concrete_wall_007 diff nor_gl arm
tex plastered_wall_04 diff nor_gl arm
tex asphalt_02 diff nor_gl arm
tex brown_mud_03 diff nor_gl arm
tex dry_mud_field_001 diff nor_gl arm
tex muddy_tracks diff nor_gl arm
tex corrugated_iron_02 diff nor_gl arm
tex rusty_corrugated_iron diff nor_gl arm
tex raw_plank_wall diff nor_gl arm
tex fabric_pattern_07 nor_gl

mkdir -p "$ROOT/public/hdri"
fetch "$PH/HDRIs/hdr/2k/overcast_soil_puresky_2k.hdr" \
  "$ROOT/public/hdri/overcast_soil_puresky_2k.hdr"
fetch "$PH/HDRIs/hdr/2k/kloofendal_overcast_puresky_2k.hdr" \
  "$ROOT/public/hdri/kloofendal_overcast_puresky_2k.hdr"

M="$ROOT/public/models/modular_electricity_poles"
mkdir -p "$M/textures"
fetch "$PH/Models/gltf/2k/modular_electricity_poles/modular_electricity_poles_2k.gltf" \
  "$M/modular_electricity_poles_2k.gltf"
fetch "$PH/Models/gltf/8k/modular_electricity_poles/modular_electricity_poles.bin" \
  "$M/modular_electricity_poles.bin"
for t in diff_2k nor_gl_2k arm_2k pieces_diff_2k pieces_nor_gl_2k pieces_arm_2k; do
  fetch "$PH/Models/jpg/2k/modular_electricity_poles/modular_electricity_poles_${t}.jpg" \
    "$M/textures/modular_electricity_poles_${t}.jpg"
done

echo "done. total size:"
du -sh "$ROOT/public/textures" "$ROOT/public/hdri" "$ROOT/public/models" 2>/dev/null || true
