import json, sys
sys.stdout.reconfigure(encoding='utf-8')
base = json.load(open('data_src/base.json', encoding='utf-8'))
by = {b['hanzi']: b for b in base}
seen, dup, extra = {}, [], []
theme = None
for ln in [l for f in ('curated.txt', 'curated2.txt') for l in open('data_src/' + f, encoding='utf-8')]:
    ln = ln.rstrip('\n')
    if not ln.strip():
        continue
    if ln.startswith('# '):
        theme = ln[2:]
        continue
    ch = ln[0]
    if ch not in by:
        extra.append(ch)
    elif ch in seen:
        dup.append((ch, seen[ch], theme))
    else:
        seen[ch] = theme
miss = [b for b in base if b['hanzi'] not in seen]
print('covered', len(seen), 'dups', dup, 'extra', extra)
print('missing', len(miss))
print(' '.join(f"{b['hanzi']}{b['pinyin']}={'/'.join(b['meanings'])[:22]}" for b in miss))
