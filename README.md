# Hanzi Study – 1000 most common Chinese characters

Open `app/index.html` in any modern browser (no install, no server needed). Progress is saved in the browser (localStorage).

## Learners and continuing practice
- Create or select a learner without a password using the learner button in the header. The last selected learner is remembered. Each learner has separate section results, character review schedules, writing history, phrase results and flashcard settings.
- Existing progress is preserved automatically under **Existing learner** when upgrading; the original saved data is also left untouched as a backup. Reset progress clears only the selected learner.
- Profiles are local to this browser, not private or authenticated accounts. They do not sync between devices; clearing browser storage removes them. Keep opening the app at the same location and in the same browser.
- Answers in section exercises and reviews are saved immediately, even if you leave before finishing. Section pass results are saved when the round finishes.
- Section exercises include up to five previously practised characters (due first) and up to three curated phrase-building questions. Select character tiles in order to translate the English prompt; click selected tiles to undo or use Clear. Feedback includes the correct phrase, phrase-specific pinyin and audio.
- **Review & phrases** offers earlier-character review and dedicated phrase building. Phrases unlock only when all their characters have been answered correctly or belong to a passed section (the current section's characters are also allowed in its exercises). Phrase availability depends on the curated collection; not every combination is a valid phrase.

## What's inside
- **Study plan**: 1,000 characters → 200 sections of 5 related characters (e.g. pronouns, time units, family, body, motion verbs) → 20 units of 10 sections. Sections are ordered so the most frequent characters come first.
- **Section lesson**: the 5 characters with colour-coded pinyin, tone name, meaning, other readings and audio (browser text-to-speech, needs a Chinese voice).
- **Section exercises** (80% to pass): character→English, English→character, pinyin→English, character→pinyin (tone-variant distractors), English→pinyin, pinyin→character, matching, tone choice, typing pinyin (`ni3` or `nǐ`), and listening when a Chinese voice exists. Missed questions are repeated once.
- **Unit review**: 25 mixed questions from the unit's 50 characters.
- **Flashcards** (Leitner spaced repetition): *Tone trainer* (see the character, choose tone 1–4/neutral), English→character, pinyin→character. Decks: smart review, completed sections, weak characters, a unit, a single section, or random.
- **Characters**: searchable list of all 1,000 (character, pinyin with/without tones, English, theme, `section:12`).
- **Illustrated explanations**: every character has dictionary senses, a memory tip, its own hand-drawn offline SVG picture (no picture is reused between characters; abstract and grammar words are shown with an example scene explained in the caption) and a colour-coded modern-shape breakdown. Open **Meaning, memory & origins** on a lesson card, click a character in the character list, or expand the explanation after revealing a flashcard or answering a quiz question. Pictures are memory aids, not historical drawings. Their source files are `data_src/illustrations/part-*.json`; rebuild with `node data_src\build_illustrations.cjs`, which rejects missing, duplicated or unsafe drawings.
- **Stroke order & drawing** (👁 / ✍ buttons on lesson cards, flashcards, quiz feedback and the character list):
  - *Watch*: animated writing (replay, slow mode) plus a step-by-step image strip showing each stroke as it is added, and a numbered overview.
  - *Draw it yourself*: draw on the board with mouse/finger/pen; each stroke is checked for shape, order and direction. Optional faint guide outline, automatic hint after 3 misses, "Show me", restart. Completed characters are marked ✓.
  - "Writing practice (all 5)" on each section page walks through the section's characters (← / → keys to navigate, Esc to close).

Tone colours: <span style="color:#e5383b">1 red</span>, <span style="color:#e8890c">2 orange</span>, <span style="color:#2f9e44">3 green</span>, <span style="color:#1c7ed6">4 blue</span>, 5 grey.

## Explanation sources and historical limits
All 1,000 entries have sourced dictionary and shape data from [Make Me a Hanzi](https://github.com/skishore/makemeahanzi), derived from Unihan and CJKlib. The bundled snapshot is pinned to commit `bddc96d41bef78427ed0e034e9f7e31d71fd1b92`; each guide links to the exact dictionary source line.

The source supplies **877 learner formation notes** and leaves **123 without a formation note**. These notes can contain mnemonic shortcuts, so the app does not present them as established history. Four character histories (我, 你, 明, 不) have separate factual summaries checked against Wiktionary's linked **Glyph origin** entries on 1 December 2026. Other entries explicitly state that no independently checked historical account is bundled. Unknown components stay unidentified; modern shape parts and indexing radicals are not automatically historical meaning/sound components.

Memory stories and illustrations are learning aids, not etymologies. Tips use original mnemonic stories, source-attributed learner picture/meaning/sound clues, or shape-based recall prompts where the source has no note. Illustrations and explanations work offline; following external references requires internet access. The footer's **Learning aid sources & licences** page explains coverage and attribution, even before selecting a learner.

The modified dictionary subset in `app/guide-data.js` is **LGPL-3.0-or-later**, with the original Unihan notice; see `app/MAKEMEAHANZI-LICENSE.txt` and `app/GPL-3.0.txt`. The unmodified source and upstream notices are included in `data_src/makemeahanzi/`. The four adapted historical summaries credit Wiktionary contributors under **CC BY-SA 4.0**; their individual reference links are in the guides. SVG illustrations and original mnemonic stories were created for this app; source-based memory tips retain the dictionary data licence. Stroke-based component pictures retain the existing Arphic data licence.

## Tests
With Node.js installed, run `node --test tests\study.test.cjs` to check profile migration, progress isolation, cumulative review, phrase unlocking, exact 1,000-character guide coverage, source integrity, partial components and historical limitations. No dependencies are required.

## Rebuilding the data (optional)
`data_src/` holds the sources and scripts. Glosses and themes are hand-curated in `curated.txt` / `curated2.txt` (`# Theme` headers, `char gloss[@pinyin override]` lines).

```
python data_src/build_base.py   # hanziDB frequency + CC-CEDICT readings -> base.json
python data_src/check.py        # verifies all 1000 characters are covered exactly once
python data_src/build_data.py   # groups into sections of five -> app/data.js
python data_src/build_strokes.py <dir>   # bundles stroke data -> app/strokes.js; <dir> is a folder where you ran
                                         # `npm install hanzi-writer hanzi-writer-data`
node data_src\build_guides.cjs          # rebuilds app/guide-data.js from the bundled, checksum-verified snapshot
```

The guide build requires no downloads or packages. If the character inventory changes, it fails on missing source entries rather than silently omitting their guides. To intentionally update the dictionary snapshot, review the upstream revision, licences, source checksum, and any changed definitions/analyses together.

Stroke data and the drawing checker come from [Hanzi Writer](https://hanziwriter.org) (MIT) and hanzi-writer-data (Arphic Public License, see `app/ARPHICPL.TXT`). Everything is bundled in `app/`, so it works offline.
