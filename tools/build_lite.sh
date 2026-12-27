#!/bin/sh
# A lighter build for weak machines: no class armour or forged-weapon sets, textures capped at 256 px, models thinned.
# Needs gltf-transform on the PATH. Usage (from the repo root): sh tools/build_lite.sh <output.html>
set -e
out="${1:-DarkForest-lite.html}"
tmp="$(mktemp -d)"
for f in desktop/models/*.glb; do
    n="$(basename "$f")"
    case "$n" in set_*|wpn_*|myth_*|evil_*) continue ;; esac
    gltf-transform resize "$f" "$tmp/$n" --width 256 --height 256 >/dev/null
    # scenery and people also lose most of their triangles; the castle keeps its outline
    case "$n" in cap_castle*) continue ;; esac
    if gltf-transform weld "$tmp/$n" "$tmp/w.glb" >/dev/null 2>&1 && gltf-transform simplify "$tmp/w.glb" "$tmp/s.glb" --ratio 0.3 --error 0.05 >/dev/null 2>&1; then
        mv "$tmp/s.glb" "$tmp/$n"
    fi
    rm -f "$tmp/w.glb" "$tmp/s.glb"
done
node monoliths/build_monolith.mjs beta_monolith >/dev/null
node monoliths/embed_beta_assets.mjs "$tmp" >/dev/null
sed 's/<script id="dfe-assets">/<script>window.DFE_LITE=true;<\/script>&/' monoliths/exports/beta_monolith.html > "$out"
rm -rf "$tmp"
