#!/usr/bin/env bash
# Cloudflare Pages için yalnızca Daymates'i "dist" klasörüne toplar.
# Cloudflare ayarı: Build command = bash build-daymates.sh   Build output directory = dist
set -euo pipefail
cd "$(dirname "$0")"
rm -rf dist
mkdir -p dist/vendor dist/daymates
cp -R aiworkers dist/aiworkers
cp auth.js auth.css auth-config.js dist/
cp vendor/supabase.js dist/vendor/
cp daymates/site.css dist/daymates/
cp daymates/gizlilik.html dist/gizlilik.html
# tanıtım sayfası kök adrese gelir; FININTCORE AI eski adresinde kalır
sed -e 's#href="site.css"#href="daymates/site.css"#' \
    -e 's#\.\./finintcore/#https://kerimhan524-hue.github.io/piyasa-botu-mobile/finintcore/#g' \
    -e 's#\.\./aiworkers/#aiworkers/#g' \
    -e 's#\.\./gizlilik\.html#gizlilik.html#g' \
    -e 's#<dt>GitHub Pages</dt><dd>[^<]*</dd>#<dt>Cloudflare Pages</dt><dd>Sitenin yayınlandığı yer.</dd>#' \
    daymates/index.html > dist/index.html
