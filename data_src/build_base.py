"""Stage 1: build base character records (rank, hanzi, pinyin, tone, meanings) from
hanziDB (frequency) + CC-CEDICT (definitions). Output: data_src/base.json"""
import csv, json, re, sys, unicodedata
sys.stdout.reconfigure(encoding='utf-8')

TONE_MARKS = {
    'a': 'āáǎàa', 'e': 'ēéěèe', 'i': 'īíǐìi', 'o': 'ōóǒòo', 'u': 'ūúǔùu', 'ü': 'ǖǘǚǜü',
}


def num_to_mark(syl):
    m = re.match(r'^([a-zA-ZüÜ:]+?)([1-5])$', syl)
    if not m:
        return syl
    s, t = m.group(1).replace('u:', 'ü').lower(), int(m.group(2))
    idx = t - 1
    for pri in ('a', 'e', 'ou'):
        if pri in s:
            if pri == 'ou':
                s = s.replace('o', TONE_MARKS['o'][idx], 1)
            else:
                s = s.replace(pri, TONE_MARKS[pri][idx], 1)
            return s
    for i in range(len(s) - 1, -1, -1):
        if s[i] in 'iouü':
            return s[:i] + TONE_MARKS[s[i]][idx] + s[i + 1:]
    return s


def tone_of(pin):
    for ch in pin:
        for tone, mark in ((1, 'āēīōūǖ'), (2, 'áéíóúǘ'), (3, 'ǎěǐǒǔǚ'), (4, 'àèìòùǜ')):
            if ch in mark:
                return tone
    return 5


def strip_tone(pin):
    out = unicodedata.normalize('NFD', pin)
    out = ''.join(c for c in out if unicodedata.category(c) != 'Mn' or c == '\u0308')
    return unicodedata.normalize('NFC', out)


# CC-CEDICT single-character entries: char -> {pinyin_marked: [defs]}
ced = {}
for line in open('data_src/cedict_ts.u8', encoding='utf-8'):
    if line.startswith('#'):
        continue
    m = re.match(r'^(\S+) (\S+) \[([^\]]+)\] /(.*)/$', line.strip())
    if not m:
        continue
    trad, simp, pin, defs = m.groups()
    if len(simp) != 1:
        continue
    pin = num_to_mark(pin.split()[0])
    ced.setdefault(simp, {}).setdefault(pin, []).extend(defs.split('/'))

BAD = re.compile(r'^(surname|variant of|old variant|erhua|see |abbr\.|CL:|also pr\.|Taiwan pr|archaic|'
                 r'used in|\(dialect\)|short for|ancient|same as|\(Cantonese\)|Kangxi|radical|'
                 r'(bound form|literary) ?$)', re.I)


def clean_defs(defs):
    out = []
    for d in defs:
        d = d.strip()
        if not d or BAD.match(d):
            continue
        d = re.sub(r'\s*\((?:Cantonese|dialect|Taiwan|literary|Tw)[^)]*\)', '', d)
        d = re.sub(r'\s*\[[^\]]*\]', '', d)
        d = re.sub(r'\(bound form\)\s*', '', d)
        d = re.sub(r'\s*\bCL:.*$', '', d)
        d = d.strip(' ,;')
        if d and len(d) <= 45 and d not in out:
            out.append(d)
    return out


rows = list(csv.DictReader(open('data_src/hanzi.csv', encoding='utf-8')))
seen, chars = set(), []
for r in rows:
    ch = r['charcter']
    if ch in seen:
        continue
    seen.add(ch)
    chars.append(r)
    if len(chars) == 1000:
        break

base = []
for i, r in enumerate(chars, 1):
    ch = r['charcter']
    pin = r['pinyin'].strip()
    entries = ced.get(ch, {})
    defs = clean_defs(entries.get(pin, []))
    if not defs:  # fall back to any reading
        for p, d in entries.items():
            defs = clean_defs(d)
            if defs:
                break
    alts = [p for p in entries if p != pin and clean_defs(entries[p])]
    base.append({
        'rank': i, 'hanzi': ch, 'pinyin': pin, 'radical': r['radical'],
        'hsk': r['hsk_level'], 'meanings': defs[:3], 'alt': alts[:2],
        'hdb': r['definition'],
    })
json.dump(base, open('data_src/base.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
empty = [b['hanzi'] for b in base if not b['meanings']]
print(len(base), 'empty:', ''.join(empty))
