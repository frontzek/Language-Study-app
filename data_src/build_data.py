"""Stage 2: merge base.json + curated themes -> chunk into sections of five -> app/data.js"""
import json, re, sys, unicodedata
sys.stdout.reconfigure(encoding='utf-8')

base = {b['hanzi']: b for b in json.load(open('data_src/base.json', encoding='utf-8'))}

# ---- read curated files ----
themes, entries = {}, {}
for f in ('curated.txt', 'curated2.txt'):
    t = None
    for ln in open('data_src/' + f, encoding='utf-8'):
        ln = ln.rstrip('\n')
        if not ln.strip():
            continue
        if ln.startswith('# '):
            t = ln[2:]
            themes.setdefault(t, [])
            continue
        ch, rest = ln[0], ln[2:]
        override = None
        if '@' in rest:
            rest, override = rest.split('@')
        entries[ch] = {'gloss': rest.strip(), 'pinyin': override}
        themes[t].append(ch)

# ---- rebalancing: move characters so theme sizes become multiples of five ----
MOVES = {
    'Names & numbers': '号', 'Information': '闻', 'Being & having': '保',
    'Courts & judging': '判审监督证', 'Sound & performance': '乐',
    'Arts': '影剧诗艺画', 'Levels & order': '级位层', 'Order & arrange': '序列排放置',
    'Cooperation': '配', 'Transport': '票站', 'Clothing': '脱', 'Health': '养',
    'Loss & damage': '灭', 'Back & again': '转', 'Containing & limiting': '围环',
    'Nations': '美洲', 'Water': '沉', 'Earth & plants': '园',
}
for target, chs in MOVES.items():
    themes.setdefault(target, [])
    for c in chs:
        for t, lst in themes.items():
            if c in lst and t != target:
                lst.remove(c)
        if c not in themes[target]:
            themes[target].append(c)
themes = {t: v for t, v in themes.items() if v}

# ---- related-theme domains (used to pool theme remainders) ----
DOMAINS = [
    ['Pointing words', 'Pronouns', 'Question words', 'Particles', 'Conjunctions', 'Prepositions',
     'Degree adverbs', 'Time & frequency adverbs', 'Negation', 'Modal verbs', 'Causing & helping',
     'Being & having', 'Certainty'],
    ['Numbers 1-10', 'Counting & totals', 'All, each & other', 'Measure words', 'Names & numbers',
     'Levels & order', 'Order & arrange'],
    ['Time units', 'Times of day & ages', 'Sequence', 'Continuing & finishing', 'History',
     'Speed & timing', 'Back & again'],
    ['Positions', 'Compass & edges', 'Places', 'World & borders', 'Nations', 'Places & scenery',
     'Reaching & leaving'],
    ['Family', 'Relatives & marriage', 'People & roles', 'Rulers & ranks', 'Gods & spirits',
     'Surnames', 'Foreign name sounds'],
    ['Body', 'Health', 'Life & death'],
    ['Water', 'Earth & plants', 'Weather & sky', 'Heat & cold', 'Metals & materials', 'Creatures',
     'Colors', 'Light & dark', 'Objects'],
    ['Size & amount', 'Opposites & qualities', 'Strong & firm', 'True & false', 'Beautiful & good',
     'Strange & different', 'Calm & danger', 'Rich & plain conditions', 'General & whole',
     'Fit & smooth'],
    ['Emotions', 'Fortune & thanks', 'Feeling & wishing', 'Thinking', 'Planning', 'Senses'],
    ['Speaking', 'Discussion', 'Writing', 'Records & publishing', 'Education', 'Science & skills',
     'Examining & seeking', 'Choosing & deciding', 'Information', 'Showing', 'Proof',
     'Sound & performance', 'Arts'],
    ['Coming & going', 'Fast movement', 'Hand actions', 'Falling & dropping', 'Giving & receiving',
     'Carrying & moving things', 'Making & building', 'Change & development', 'Managing',
     'Duty & work', 'Joining & gathering', 'Opening & rising', 'Attracting & throwing',
     'Using & carrying out', 'Cooperation', 'Containing & limiting', 'Solving & results',
     'Loss & damage', 'Relying & supporting', 'Secrets & hiding', 'Place & arrange'],
    ['Organizations', 'Government', 'Laws & rules', 'Law & crime', 'Courts & judging', 'Money', 'Business & economy',
     'Profit & benefit', 'Winning & competing', 'Military', 'Attack & defend', 'Weapons',
     'Systems & standards', 'Intensity'],
    ['Home', 'Food & drink', 'Clothing', 'Posture & dwelling', 'Transport'],
    ['Reasons & causes', 'Things & matters', 'Foundations', 'Power & nature', 'Types & forms',
     'Situation', 'Electricity & tech'],
]
DOMAINS = [[t for t in d if t in themes] for d in DOMAINS]
mapped = {t for d in DOMAINS for t in d}
unmapped = [t for t in themes if t not in mapped]
assert not unmapped, unmapped


def chunk5(chars):
    return [chars[i:i + 5] for i in range(0, len(chars) - len(chars) % 5, 5)], chars[len(chars) - len(chars) % 5:]


groups = []          # (label, [chars])
global_left = []     # [(theme, char)]
for dom in DOMAINS:
    left = []
    for t in dom:
        full, rem = chunk5(themes[t])
        groups += [(t, g) for g in full]
        left += [(t, c) for c in rem]
    while len(left) >= 5:
        part, left = left[:5], left[5:]
        names = list(dict.fromkeys(t for t, _ in part))
        groups.append((' + '.join(names), [c for _, c in part]))
    global_left += left
while global_left:
    part, global_left = global_left[:5], global_left[5:]
    names = list(dict.fromkeys(t for t, _ in part))
    groups.append(('Mixed: ' + ' / '.join(names), [c for _, c in part]))

assert sum(len(g) for _, g in groups) == 1000 and all(len(g) == 5 for _, g in groups)

# ---- order lessons: most frequent first ----
groups.sort(key=lambda g: sum(base[c]['rank'] for c in g[1]) / 5)


# ---- tones ----
def tone_of(p):
    for ch in p:
        for tone, marks in ((1, 'āēīōūǖ'), (2, 'áéíóúǘ'), (3, 'ǎěǐǒǔǚ'), (4, 'àèìòùǜ')):
            if ch in marks:
                return tone
    return 5


chars = []
sections = []
for si, (label, g) in enumerate(groups, 1):
    ids = []
    for c in g:
        b, e = base[c], entries[c]
        pin = e['pinyin'] or b['pinyin']
        alts = [a for a in b['alt'] if a != pin]
        rec = {
            'id': len(chars), 'rank': b['rank'], 'hanzi': c, 'pinyin': pin, 'tone': tone_of(pin),
            'meaning': e['gloss'], 'alt': alts, 'theme': label, 'section': si,
        }
        ids.append(rec['id'])
        chars.append(rec)
    sections.append({'id': si, 'title': label, 'unit': (si - 1) // 10 + 1, 'chars': ids})

out = 'const CHARS = ' + json.dumps(chars, ensure_ascii=False, separators=(',', ':')) + ';\n' \
      'const SECTIONS = ' + json.dumps(sections, ensure_ascii=False, separators=(',', ':')) + ';\n'
open('app/data.js', 'w', encoding='utf-8').write(out)
print(len(chars), 'chars,', len(sections), 'sections,', max(s['unit'] for s in sections), 'units')
for s in sections[:6] + sections[-4:]:
    print(s['id'], s['title'], ''.join(chars[i]['hanzi'] for i in s['chars']))
