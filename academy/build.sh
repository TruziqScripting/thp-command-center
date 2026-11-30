#!/bin/sh
# Bouwt de geminificeerde bestanden (esbuild via npx). Bronnen: academy-stub.js, academy-data.js, academy.js, academy.css
set -e; cd "$(dirname "$0")"
# Regeleinden binnen HTML-templates worden één spatie (veilig: geen <pre>/<textarea>-inhoud in templates)
cat academy-data.js academy.js | npx -y esbuild@0.28 --minify --target=es2019 --legal-comments=none --charset=utf8 | perl -0pe 's/\n[ \t]*(?=.)/ /g' > academy.min.js
npx -y esbuild@0.28 academy-stub.js --minify --target=es2019 --legal-comments=none --charset=utf8 | perl -0pe 's/\n[ \t]*(?=.)/ /g' > academy-stub.min.js
npx -y esbuild@0.28 academy.css --minify --target=safari14 --legal-comments=none --charset=utf8 > academy.min.css
wc -c academy*.js academy*.css
