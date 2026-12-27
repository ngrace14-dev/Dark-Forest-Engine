#!/bin/sh
# A lighter build for weak machines: no class armour or forged-weapon sets, textures capped at 256 px, low quality by default.
# Needs gltf-transform on the PATH. Usage (from the repo root): sh tools/build_lite.sh <output.html>
set -e
out="${1:-DarkForest-lite.html}"
tmp="$(mktemp -d)"
for f in desktop/models/*.glb; do
    n="$(basename "$f")"
    case "$n" in set_*|wpn_*|myth_*|evil_*) continue ;; esac
    gltf-transform resize "$f" "$tmp/$n" --width 256 --height 256 >/dev/null
done
node monoliths/build_monolith.mjs beta_monolith >/dev/null
node monoliths/embed_beta_assets.mjs "$tmp" >/dev/null
sed 's/<script id="dfe-assets">/<script>window.DFE_LITE=true;<\/script>&/' monoliths/exports/beta_monolith.html > "$out"
rm -rf "$tmp"
