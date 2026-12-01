# Illustration brief (one unique picture per character)

Goal: a learner sees the picture and thinks of the character's **meaning** (the `meaning` field,
guided by `dictionary`). The picture must depict that meaning, not the theme and not the Chinese shape.

## Format
Each `part-NN.json` is an object: `{ "我": { "caption": "...", "svg": "..." }, ... }`
- `svg` is the *inner content* only (no `<svg>` wrapper). Canvas is a 160x110 box; keep drawing inside x 10-150, y 8-102.
- It is drawn with the app's line style: no fill, 3px round stroke in the accent colour.
  Do NOT set stroke/stroke-width on every element. Use these extras only when needed:
  `class='f'` solid fill, `class='soft'` pale fill, `class='acc'` second colour line, `class='accf'` second colour fill,
  `class='dash'` dashed line. `fill='none'`, `fill='currentColor'` and hex colours are also accepted.
- Allowed tags: g, path, circle, ellipse, rect, line, polyline, polygon.
  Allowed attributes: d cx cy r rx ry x y width height x1 y1 x2 y2 points transform class fill stroke stroke-width opacity
  stroke-dasharray stroke-linecap stroke-linejoin fill-rule. No text, no images, no scripts.
- **Use single quotes for attributes** (the file is JSON; double quotes would break it).
- 3 to 60 elements, under 3000 characters. Transforms: translate(), scale(), rotate() only.
- Every illustration must be different from every other one. Do not copy-paste a drawing for a related character:
  distinguish related words by what is happening (e.g. 大 = big thing beside a small one, 小 = tiny thing beside a large one).

## How to depict different kinds of words
- Concrete things/animals/places: draw the thing, recognisable.
- Verbs: show the action happening (actor + object + motion arrows).
- Adjectives/degree/quantity: contrast pair or a clear scale (tall vs short bars, many vs few dots).
- Directions/positions: an object relative to a box/line (above, inside, behind...).
- Abstract concepts: a simple, everyday visual metaphor that most people would link to the meaning.
- Grammar words (particles, prepositions, conjunctions, measure words, pronouns, question words):
  draw one clear **example scene** that shows how the word works (e.g. 也 = two people each with a tick, joined by a
  "same" link; a measure word = the counted object and its unit). Never leave a grammar word as a random abstract shape.
- If a character has several meanings, picture the FIRST/main one in `meaning`.
- Surnames, foreign-sound characters and other hard-to-picture words: depict the literal meaning in `dictionary`
  (e.g. a surname character that is also a plant -> that plant); if there is no concrete meaning, use a clearly
  related object and say so honestly in the caption.

## Caption
12-130 characters, plain English, describing exactly what the picture shows and how it connects to the meaning, e.g.
`a person pointing at their own chest` or `two people, each ticked: "too / also"`.
Do not claim the picture is the historical origin of the character.

## Self-check before finishing
1. Run `node data_src\build_illustrations.cjs --check data_src\illustrations\part-NN.json` until it reports 0 problems.
2. Run `node data_src\build_illustrations.cjs --sheet data_src\illustrations\part-NN.json` to write an HTML contact sheet.
   If you have a browser tool, open it and look at it; otherwise re-read your own SVGs critically.
3. For every character ask: "would someone shown only this picture associate it with the meaning?" Redraw weak ones.

## Mini examples
```
"日": {"caption":"a bright sun with rays above a horizon line","svg":"<circle cx='80' cy='52' r='20'/><path d='M80 14v10M80 80v10M42 52h10M108 52h10M53 25l7 7M100 72l7 7M107 25l-7 7M60 72l-7 7'/><path d='M14 100h132'/>"},
"上": {"caption":"a ball resting above a shelf with an upward arrow","svg":"<path d='M30 84h100'/><circle cx='80' cy='66' r='14'/><path d='M80 44V16m-9 9 9-9 9 9' class='acc'/>"}
```
