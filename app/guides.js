'use strict';

const IDS_LAYOUTS = {
  '⿰': ['left to right', 2], '⿱': ['top to bottom', 2],
  '⿲': ['three parts across', 3], '⿳': ['three parts down', 3],
  '⿴': ['surrounding', 2], '⿵': ['surrounding from above', 2],
  '⿶': ['surrounding from below', 2], '⿷': ['surrounding from the left', 2],
  '⿸': ['surrounding from the upper left', 2], '⿹': ['surrounding from the upper right', 2],
  '⿺': ['surrounding from the lower left', 2], '⿻': ['overlapping', 2],
};

function parseDecomposition(text) {
  const symbols = [...text];
  let index = 0;
  const read = () => {
    if (index >= symbols.length) throw new Error(`Incomplete decomposition: ${text}`);
    const symbol = symbols[index++];
    const children = Array.from({ length: IDS_LAYOUTS[symbol]?.[1] || 0 }, read);
    return { symbol, children };
  };
  const tree = read();
  if (index !== symbols.length) throw new Error(`Invalid decomposition: ${text}`);
  return tree;
}

const componentText = tree => tree.children.length ? tree.children.map(componentText).join('') : tree.symbol;
const componentMeaning = text => COMPONENT_GUIDES[text]?.definition || 'shape component; no separate definition in this source';
const sourceLink = line => `${GUIDE_SOURCE.url}#L${line}`;

// Factual summaries checked against the linked Glyph origin entries on 2026-12-01.
// Attribution: Wiktionary contributors; these adapted summaries are CC BY-SA 4.0.
const CHECKED_HISTORY = {
  '我': 'Early forms depict a tool or weapon. The character was borrowed for the sound of the pronoun meaning “I”. Reading the modern shape as a hand holding a weapon is a later memory story, not the original pronoun meaning.',
  '你': 'The entry describes a person component 亻 and a historical sound component 尔; it also records an alternative meaning-based analysis. A sound component need not have the same pronunciation in modern Mandarin.',
  '明': 'Ancient forms have several variants. The 日-and-月 form is associated with daybreak; other early forms use different left-hand shapes. The familiar sun-and-moon story does not describe every historical form.',
  '不': 'The entry connects the early graph with a flower calyx, rather than a picture of “not”. Its development into a negative word illustrates why modern meaning cannot always be guessed from shape.',
};
const historyLink = c => `https://en.wiktionary.org/wiki/${encodeURIComponent(c.hanzi)}#Glyph_origin`;

const MEMORY_STORIES = {
  '我': 'Point to your own chest and say wǒ: “I, me”. Imagine your name on this character like a personal badge.',
  '你': 'Picture the person you are speaking to. Point gently toward that person and say nǐ: “you”. Notice the person-shaped 亻 on the left.',
  '他': 'Imagine a third person standing away from you and your listener. Give him a name tag 他: “he”. Compare 你, which shares 亻.',
  '她': 'Imagine a woman wearing the name tag 她: “she”. Compare 他: the right side is the same, but the left side changes to 女.',
  '它': 'Label a familiar object 它 and say “it”. Contrast this object with the people in 他 and 她.',
  '也': 'Imagine adding one more person to a group: “me too”. Let 也 be the extra name on the list.',
  '都': 'Picture every person in a group raising a hand at once: “all”. Put 都 over the whole group, not just one person.',
  '只': 'Picture a single item left on a shelf: “only” this one. Attach the label 只 to that last item.',
  '这': 'Point to something close enough to touch: “this”. Give the nearby object the label 这.',
  '那': 'Point across the room at something farther away: “that”. Contrast distant 那 with nearby 这.',
  '日': 'Imagine a sunny day inside a small calendar square. Join the two meanings “sun” and “day” in one picture.',
  '月': 'Picture the moon on a monthly calendar. The same picture can remind you of both “moon” and “month”.',
  '木': 'Trace a trunk and spreading branches. Picture the branches made of wood: “tree; wood”.',
  '水': 'Imagine a stream splitting around a rock. Say shuǐ as you trace the flowing shape: “water”.',
  '火': 'Picture a central flame with sparks on both sides: “fire”. This is a memory picture, not an ancient-script drawing.',
  '山': 'Picture a skyline with three mountain peaks. Trace the middle peak and the two sides: “mountain”.',
  '明': 'Imagine turning on a sun lamp and a moon lamp together: the room becomes “bright”. Use 日 and 月 as visual anchors.',
  '休': 'Picture yourself stopping in the shade beside a tree. Connect the person 亻 and tree 木 with “rest”.',
  '好': 'Picture a large “GOOD” sticker on something you enjoy. Use 女 and 子 as shape anchors, not a rule about people.',
  '上': 'Imagine placing a small object above a shelf line. Point upward and say shàng: “above; up”.',
  '下': 'Imagine a small object hanging below a shelf line. Point downward and contrast 下 with 上.',
  '不': 'Picture a large “NOT” sign stopping an action. Say bù and shake your head. The modern meaning is not a literal drawing.',
  '人': 'Picture a person taking a long step, with two legs spreading apart. Say rén: “person”.',
  '大': 'Imagine a person stretching both arms wide to show how “big” something is. Stretch your own arms as you recall 大.',
  '小': 'Imagine a tiny object between two little specks. Bring your fingers close together: “small”.',
  '口': 'Picture an open mouth as a simple outline. Say kǒu while opening your mouth.',
  '目': 'Imagine turning an eye upright inside a frame. Contrast 目, “eye”, with the simpler 口, “mouth”.',
  '手': 'Hold up your hand and trace the character in the air with a finger. Tie the action to shǒu: “hand”.',
  '心': 'Picture a heartbeat with little pulses around it. Connect 心 to both the heart and inner feelings.',
  '门': 'Picture a doorway you can walk through. Trace its frame and say mén: “door; gate”.',
  '一': 'Picture one stick on a table. One stroke, one item: yī.',
  '二': 'Picture two sticks stacked apart. Count them as you trace: èr, “two”.',
  '三': 'Picture three shelves. Count the three horizontal strokes: sān, “three”.',
  '的': 'Picture a name label joining an owner to an object: “my book”. Notice that 的 is a grammar helper, not a picture of an object.',
  '了': 'Imagine ticking a box after finishing an action. Connect 了 with completion, while remembering that its use depends on the sentence.',
};

function sceneFor(c) {
  const scene = ILLUSTRATIONS[c.hanzi];
  if (!scene) throw new Error(`Missing illustration for ${c.hanzi}`);
  return scene;
}

function illustrationHTML(c) {
  const scene = sceneFor(c);
  return `<figure class="memory-picture"><svg viewBox="0 0 160 110" role="img" aria-label="${esc(`Memory illustration for ${c.hanzi} (${c.meaning}): ${scene.caption}`)}"
    fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${scene.svg}</svg>
    <figcaption>${esc(c.meaning)}<small>Memory picture · ${esc(scene.caption)}</small></figcaption></figure>`;
}

function memoryTip(c) {
  if (MEMORY_STORIES[c.hanzi]) return MEMORY_STORIES[c.hanzi];
  const guide = CHARACTER_GUIDES[c.hanzi];
  const origin = guide.etymology;
  if (origin?.type === 'pictophonetic' && origin.semantic && origin.phonetic) {
    return `For “${c.meaning}”, use Make Me a Hanzi's learner analysis: ${origin.semantic}` +
      `${origin.hint ? ` (${origin.hint})` : ''} as the meaning cue, and ${origin.phonetic} as a historical sound cue. ` +
      `Say ${c.pinyin} as you trace ${c.hanzi}; a historical sound cue need not sound the same today.`;
  }
  if (origin?.hint && ['pictographic', 'ideographic'].includes(origin.type)) {
    return `Try Make Me a Hanzi's suggested picture as a memory story: ${origin.hint}. ` +
      `Attach the keyword “${c.meaning}” to that scene, then trace ${c.hanzi} while saying ${c.pinyin}. The story is a learner aid, not proof of origin.`;
  }
  const scene = sceneFor(c);
  const tree = parseDecomposition(guide.decomposition);
  const parts = tree.children.map(componentText).filter(text => !text.includes('？'));
  return `Look at the memory picture: ${scene.caption}. Link it to “${c.meaning}” and say ${c.pinyin}. ` +
    `${parts.length ? `Spot the shape parts ${parts.join(' + ')}. ` : ''}` +
    `Trace ${c.hanzi}, using ${guide.radical} as a visual anchor, then hide the label and recall the meaning.`;
}

function componentDiagram(c) {
  const guide = CHARACTER_GUIDES[c.hanzi];
  const tree = parseDecomposition(guide.decomposition);
  const groups = tree.children.length ? tree.children : [tree];
  const strokes = STROKE_DATA[c.hanzi].strokes;
  const mapped = guide.matches.length === strokes.length;
  const paths = strokes.map((d, i) => {
    const match = mapped ? guide.matches[i] : null;
    let group = match?.length ? match[0] : tree.children.length ? null : 0;
    if (!mapped || groups[group]?.symbol === '？') group = null;
    return `<path d="${d}" class="${group === null ? 'component-unknown' : `component-${group}`}"/>`;
  }).join('');
  const parts = groups.map((part, i) => {
    const text = componentText(part);
    const componentSource = COMPONENT_GUIDES[text]?.sourceLine;
    return `<li class="${part.symbol === '？' ? 'component-unknown' : `component-${i}`}"><b class="hz">${esc(text.replace(/？/g, '?'))}</b> <span>${esc(part.symbol === '？' ? 'Unidentified part' : part.children.length ? 'Composite shape; see nested layout below' : componentMeaning(text))}</span>
      ${componentSource ? `<a class="source-link" href="${sourceLink(componentSource)}" target="_blank" rel="noopener noreferrer">component source</a>` : ''}</li>`;
  }).join('');
  const describe = part => part.children.length
    ? `${IDS_LAYOUTS[part.symbol][0]}: (${part.children.map(describe).join(' + ')})`
    : part.symbol === '？' ? 'unidentified part' : part.symbol;
  return `<figure class="component-diagram"><svg viewBox="0 0 1024 1024" role="img" aria-label="${esc(`Shape breakdown of ${c.hanzi}: ${describe(tree)}`)}"><g transform="scale(1,-1) translate(0,-900)">${paths}</g></svg>
    <figcaption>${esc(IDS_LAYOUTS[tree.symbol]?.[0] || 'Single shape')}</figcaption></figure>
    <ul class="component-legend">${parts}</ul>
    <p class="hint">${esc(describe(tree))}</p>
    ${guide.decomposition.includes('？') ? '<p class="source-warning">The source leaves part of this shape unidentified; no component meaning is inferred for it.</p>' : ''}
    ${!mapped ? '<p class="source-warning">Stroke-to-component mapping is unavailable for this drawing; the diagram is uncoloured.</p>' : ''}
    <p>Dictionary radical: <b class="hz">${esc(guide.radical)}</b>. A radical is an indexing component, not necessarily a meaning or sound clue. Shape parts are not automatically historical building blocks.</p>`;
}

function originHTML(c) {
  const guide = CHARACTER_GUIDES[c.hanzi];
  if (CHECKED_HISTORY[c.hanzi]) {
    return `<p>${esc(CHECKED_HISTORY[c.hanzi])}</p><p><a class="source-link" href="${historyLink(c)}" target="_blank" rel="noopener noreferrer">Historical reference: Wiktionary · ${c.hanzi} · Glyph origin</a> (checked 1 Dec 2026; interpretations can change).</p>`;
  }
  const origin = guide.etymology;
  const types = { pictographic: 'picture-based', ideographic: 'meaning-based', pictophonetic: 'meaning-and-sound' };
  let note = '';
  if (origin) {
    if (origin.type === 'pictophonetic') {
      note = `${origin.semantic ? `Reported meaning component: ${origin.semantic}. ` : ''}` +
        `${origin.phonetic ? `Reported historical sound component: ${origin.phonetic}. ` : ''}` +
        `${origin.hint || ''} A historical sound clue may not sound the same in modern Mandarin.`;
    } else note = origin.hint || '';
  }
  return `<p class="source-warning">No independently checked historical account is bundled for this character. Modern shape analysis is not proof of ancient origin.</p>
    ${origin ? `<p><b>Source's learner formation note (${esc(types[origin.type] || origin.type)}):</b> ${esc(note)}</p>
    <p class="hint">Make Me a Hanzi's notes can include mnemonic shortcuts. Treat this as a source-reported analysis, not a settled historical fact.</p>` : '<p>The dictionary source does not supply a formation note for this character.</p>'}
    <p><a class="source-link" href="${sourceLink(guide.sourceLine)}" target="_blank" rel="noopener noreferrer">Formation/component source: Make Me a Hanzi · ${c.hanzi}</a></p>`;
}

function guideDetailsHTML(c) {
  const guide = CHARACTER_GUIDES[c.hanzi];
  const examples = PHRASES.filter(p => p.ids.includes(c.id)).slice(0, 2);
  return `<div class="character-aid">
    ${illustrationHTML(c)}
    <h3>Meaning explained</h3>
    <p>In this course: <b>${esc(c.meaning)}</b> · ${esc(c.theme)}.</p>
    <p>Dictionary senses: ${esc(guide.definition)}.</p>
    <p class="hint">A character can be a word or part of a longer word. Its meaning and reading depend on context; not every dictionary sense applies to every sentence.</p>
    ${examples.length ? `<ul class="guide-examples">${examples.map(p => `<li><span class="hz">${p.id}</span> · ${esc(p.pinyin)} — ${esc(p.meaning)} <button class="speak" data-speak="${p.id}" title="Listen to example">🔊</button></li>`).join('')}</ul>` : ''}
    <h3>Memory tip</h3><p>${esc(memoryTip(c))}</p>
    <p class="hint">Memory aid, not proof of historical origin. Source-based tips reuse the dictionary's learner analysis; other stories are invented. The illustration is a drawing of the word's meaning, not a reconstruction of ancient writing.</p>
    <h3>Components & shape</h3>${componentDiagram(c)}
    <h3>Historical origins & sources</h3>${originHTML(c)}
    <p class="guide-sources"><a class="source-link" href="${sourceLink(guide.sourceLine)}" target="_blank" rel="noopener noreferrer">Dictionary entry & component analysis</a> ·
      <a class="source-link" href="#/sources">About sources, limitations & licences</a></p>
    </div>`;
}

function guideDisclosureHTML(c) {
  return `<details class="character-aid guide-disclosure"><summary>Meaning, memory & origins: <span class="hz">${c.hanzi}</span></summary>${guideDetailsHTML(c)}</details>`;
}

function renderCharacterGuide(id) {
  const c = CHARS[id];
  if (!c) return renderChars();
  app.innerHTML = `<div class="character-page"><div class="crumbs"><a href="#/section/${c.section}">← Section ${c.section}</a> · <a href="#/chars">All characters</a></div>
    <h1><span class="hz">${c.hanzi}</span> ${pyHTML(c)} · ${esc(c.meaning)}</h1>
    <div class="row"><button class="btn" data-speak="${c.hanzi}">Listen</button><button class="btn" data-write="${c.id}" data-mode="watch">Stroke order</button><button class="btn" data-write="${c.id}" data-mode="draw">Practise writing</button></div>
    <div class="card">${guideDetailsHTML(c)}</div></div>`;
}

function renderGuideSources() {
  const notes = Object.values(CHARACTER_GUIDES).filter(g => g.etymology).length;
  app.innerHTML = `<div class="character-page"><div class="crumbs"><a href="#/">← Study plan</a></div>
    <h1>Learning aid sources & limitations</h1><div class="card">
    <p>All ${CHARS.length} characters have dictionary senses, shape data, an offline illustration and a memory tip. ${notes} entries have source-reported learner formation notes; ${CHARS.length - notes} do not. Only ${Object.keys(CHECKED_HISTORY).length} historical summaries have been separately checked against a second reference. Missing history is explicitly labelled, never invented.</p>
    <h2>Dictionary and component data</h2>
    <p><a class="source-link" href="https://github.com/skishore/makemeahanzi" target="_blank" rel="noopener noreferrer">Make Me a Hanzi</a>, derived from Unihan and CJKlib.
    Pinned revision: <code>${GUIDE_SOURCE.revision}</code>. Each guide links to its exact source entry.
    Definitions and decompositions were extracted into guide-data.js; formation notes are retained as source-reported learner analyses. This is a modified subset, not a claim that every formation note is historical scholarship.</p>
    <p>Dictionary data: LGPL-3.0-or-later, with the included Unihan notice.
    <a class="source-link" href="MAKEMEAHANZI-LICENSE.txt">Copyright notices & LGPL</a> · <a class="source-link" href="GPL-3.0.txt">GPL v3 terms</a>.
    The distribution includes the original dictionary in data_src/makemeahanzi and the rebuild script data_src/build_guides.cjs. The generated data is separate from application code.</p>
    <h2>Historical summaries</h2><p>The checked summaries cite Wiktionary's individual Glyph origin entries. Checked means the referenced entry was consulted, not that an interpretation is universally accepted. These adapted summaries credit Wiktionary contributors under <a class="source-link" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>. Other entries explicitly state that no independently checked history is bundled.</p>
    <h2>Pictures and memory tips</h2><p>The simple SVG illustrations (one drawn individually for each character) and original mnemonic stories were created for this app. Source-based memory tips also reuse Make Me a Hanzi's learner analyses under the dictionary licence. Abstract and grammar words are shown with an example scene, which the caption describes. These are learning aids, not historical evidence. All pictures and text work offline; external references require internet access.</p>
    <p>Component diagrams reuse the bundled Hanzi Writer stroke data, under the <a class="source-link" href="ARPHICPL.TXT">Arphic Public License</a>. Colour shows modern shape groups, not automatically semantic or phonetic roles. Unknown components stay unidentified.</p>
    </div></div>`;
}
