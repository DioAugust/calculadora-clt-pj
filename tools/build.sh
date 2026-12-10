#!/bin/bash
# Gera dist/calculadora-clt-pj.zip (só o que vai para o servidor) e confere.
set -e
cd "$(dirname "$0")/.."
node tests/calc.test.js >/dev/null || { echo "testes falharam, zip não gerado"; exit 1; }
mkdir -p dist
rm -f dist/calculadora-clt-pj.zip
zip -q -X -r dist/calculadora-clt-pj.zip index.html css js fonts img -x '*.DS_Store'
unzip -t dist/calculadora-clt-pj.zip | tail -1
unzip -l dist/calculadora-clt-pj.zip
[ -f LEIA-ME.md ] && cp LEIA-ME.md dist/LEIA-ME.md || true
du -k dist/calculadora-clt-pj.zip
