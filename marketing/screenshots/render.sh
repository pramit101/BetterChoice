#!/bin/zsh
# Renders App Store screenshots (1290 x 2796, iPhone 6.9") into ./out/
# Usage: ./render.sh        (all slides)
#        ./render.sh 2      (just slide 2)
set -e
cd "${0:A:h}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
mkdir -p out raw

count=$(grep -c 'image:' slides.js)
slides=(${@:-$(seq 1 $count)})

for i in $slides; do
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars \
    --force-device-scale-factor=1 --window-size=1290,2796 \
    --allow-file-access-from-files --virtual-time-budget=3000 \
    --screenshot="$PWD/out/$i.png" "file://$PWD/template.html?i=$i" >/dev/null 2>&1
  echo "out/$i.png"
done
