#!/bin/sh
# Cut the heaviest models down to what the camera can see. Run once per machine on desktop/models; originals go to the folder given.
# usage: sh tools/trim_models.sh <folder for the originals>     needs gltf-transform on the PATH
keep=${1:?where to keep the originals}; mkdir -p "$keep"; tmp=$(mktemp -d)
while read -r n r; do
    f=desktop/models/$n.glb; [ -f "$f" ] || continue
    [ -f "$keep/$n.glb" ] || cp "$f" "$keep/"
    gltf-transform weld "$keep/$n.glb" "$tmp/w.glb" >/dev/null && gltf-transform simplify "$tmp/w.glb" "$tmp/s.glb" --ratio "$r" --error 0.01 >/dev/null && mv "$tmp/s.glb" "$f" && echo "$n"
done <<'LIST'
cap_merchant_stall 0.22
cap_industry_forge 0.32
cap_industry_warehouse 0.34
cap_defensive_gatehouse 0.42
cap_guard_barracks 0.42
cap_castle_citadel 0.55
cap_noble_house 0.42
cap_guard_armory 0.42
cap_residential_house 0.45
cap_merchant_tavern 0.5
cap_guild_hall 0.6
mon_feral_wendigo 0.4
kit_house_alchemist 0.4
kit_torch 0.22
kit_brazier 0.35
LIST
rm -rf "$tmp"
