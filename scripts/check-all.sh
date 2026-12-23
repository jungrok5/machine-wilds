#!/bin/bash
# machine-wilds · check-all.sh — every check a pull request needs, two at a time, each with its own log; at the end one line for each.
#   bash scripts/check-all.sh <realm-dir> <log-dir> [checks|films] [shots, e.g. T,E1,K,RW,DV]
# "checks": sound (alone: it is timed), gym, play, site on both renderers, check, loose leaves, and the two renderers compared (mean difference under 1/255).
# "films": the flicker audit of the shots named, two at a time (about 25 minutes a shot). Run "checks", then "films", and draw nothing
# else meanwhile — a page that waits five minutes for its picture fails the site check. Build docs/ and the realm's page first.
cd "$(dirname "$0")/.." || exit 1
R=$1; F=$2; WHAT=${3:-checks}; SHOTS=${4:-T,E1,K,RW,DV}; [ -n "$R" ] && [ -n "$F" ] || { sed -n 2,7p "$0"; exit 2; }
mkdir -p "$F"; rm -f "$F/ALL-$WHAT"
j(){ local n=$1; shift; "$@" > "$F/$n.log" 2>&1; echo "exit $?" >> "$F/$n.log"; }
LOOK="lookblack=0.045&lookcon=1.3"
cmp2(){ # name, the shot, what only one renderer has (switched off)
  node scripts/webgpu/compare-rts.mjs "$R" "$2" "off=$3&$LOOK" "$1" || return 1
  python3 -I - "$R/out/webgpu/$1" <<'P'
import sys; import numpy as np; from PIL import Image
a, b = [np.asarray(Image.open(sys.argv[1] + k + '.png').convert('RGB')).astype(float) for k in ('webgl', 'webgpu')]
m = abs(a - b).mean(); print('%s mean difference %.3f/255 (limit 1)' % ('ok  ' if m < 1 else 'FAIL', m)); sys.exit(0 if m < 1 else 1)
P
}
O=ripples,grassbend,gprobe,gpuparts
if [ "$WHAT" = films ]; then
  # two lanes, one shot each: one after another five shots take over two hours. The second starts late, so the two do not build the page at once.
  lane(){ for s in "$@"; do j "film-$s" node scripts/film-audit.mjs "$R" --shots "$s" --groups 1 --name "ca$s"; done; }
  A=(); B=(); for s in ${SHOTS//,/ }; do [ ${#A[@]} -gt ${#B[@]} ] && B+=("$s") || A+=("$s"); done
  lane "${A[@]}" & sleep 45; lane "${B[@]}" & wait
else
  j sound node scripts/sound/sound-check.mjs "$R"
  ( j gym-course node scripts/gym.mjs "$R" --course; j gym node scripts/gym.mjs "$R"; j play-1 node scripts/play-check.mjs "$R" --part cases,reload; j site-webgpu node scripts/site-check.mjs --webgpu --port 8782
    j cmp-deck cmp2 caDeck '{"cam":[-22,44,180,-20],"frames":6,"tod":11,"weather":"clear"}' "$O"
    j cmp-shell cmp2 caShell '{"cam":[93.36,93.43,17.8,-10.9,16.7],"frames":6,"tod":11,"weather":"clear"}' "notile,$O"
    j cmp-ford cmp2 caFord '{"cam":[61,-7,200,-24],"frames":6,"tod":14,"weather":"clear"}' "notile,$O" ) &
  ( j play-2 node scripts/play-check.mjs "$R" --part smoke,glass; j site node scripts/site-check.mjs --port 8781; j check node scripts/check.mjs "$R"; j gym-search node scripts/gym.mjs "$R" --search 16; j atlas node scripts/webgpu/atlas-mips.mjs "$R"; j leaves node scripts/loose-leaves.mjs "$R"
    j cmp-snow cmp2 caSnow '{"cam":[-112,118,120,0],"frames":6,"tod":12,"weather":"snow"}' "$O"
    j cmp-rain cmp2 caRain '{"cam":[-22,74,0,-12],"frames":6,"tod":15,"weather":"rain"}' "gpurain,$O"
    j cmp-air cmp2 caAir '{"cam":[-60,60,45,-14,48],"frames":6,"tod":11,"weather":"clear"}' "$O" ) &
  wait
fi
for f in "$F"/*.log; do e=$(tail -n 1 "$f"); echo "$([ "$e" = "exit 0" ] && echo ok || echo FAIL) $(basename "$f" .log) · $(tail -n 2 "$f" | head -n 1 | cut -c1-160)"; done | tee "$F/ALL-$WHAT"
! grep -q ^FAIL "$F/ALL-$WHAT"
