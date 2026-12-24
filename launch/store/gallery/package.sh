set -eu
for name in App-Store-iPhone App-Store-iPad Google-Play; do
  montage artwork/"$name"/*.png -mode Concatenate -tile 4x1 -geometry +0+0 -resize 420x -quality 94 "$name-preview.jpg"
  (cd artwork && zip -q -0 "../$name.zip" "$name"/*.png)
  identify -format '%f %wx%h %[channels]\n' artwork/"$name"/*.png
done
(cd artwork && zip -q -0 ../Khatm-store-galleries.zip */*.png)
zip -q -0 Khatm-design-source.zip gallery.html render.cjs source/* README.txt package.sh
unzip -tq Khatm-store-galleries.zip
