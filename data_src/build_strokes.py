"""Stage 3: bundle Hanzi Writer stroke data for the 1000 characters -> app/strokes.js
Requires: npm install hanzi-writer hanzi-writer-data (run in a scratch folder, path passed as argv[1])"""
import json, os, re, shutil, sys

npm_dir = sys.argv[1] if len(sys.argv) > 1 else '_tmp'
data_js = open('app/data.js', encoding='utf-8').read()
chars = json.loads(re.search(r'const CHARS = (\[.*?\]);\n', data_js, re.S).group(1))
out = {}
for c in chars:
    d = json.load(open(f"{npm_dir}/node_modules/hanzi-writer-data/{c['hanzi']}.json", encoding='utf-8'))
    out[c['hanzi']] = {'strokes': d['strokes'], 'medians': d['medians'], 'radStrokes': d.get('radStrokes', [])}
open('app/strokes.js', 'w', encoding='utf-8').write(
    'const STROKE_DATA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
shutil.copy(f'{npm_dir}/node_modules/hanzi-writer/dist/hanzi-writer.min.js', 'app/hanzi-writer.min.js')
print(len(out), 'characters bundled')
