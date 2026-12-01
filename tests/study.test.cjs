const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(initial = {}) {
  const storage = new Map(Object.entries(initial));
  const context = vm.createContext({
    console, URLSearchParams,
    document: { querySelector: () => null, addEventListener() {} },
    window: {},
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  });
  for (const file of ['data.js', 'strokes.js', 'core.js', 'quiz.js', 'phrases.js', 'guide-data.js', 'illustration-data.js', 'guides.js', 'flash.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app', file), 'utf8'), context, { filename: file });
  }
  return {
    storage,
    run: source => vm.runInContext(source, context),
    json: source => JSON.parse(vm.runInContext(`JSON.stringify(${source})`, context)),
  };
}

test('migrates existing progress without deleting the original and remembers the active learner', () => {
  const legacy = JSON.stringify({ sections: { 1: { done: true, best: 90 } }, writes: { 0: { done: true } } });
  const app = load({ 'hanziStudy.v1': legacy });
  assert.equal(app.run('activeUser().name'), 'Existing learner');
  assert.equal(app.run('sectionDone(1)'), true);
  assert.equal(app.run('store.writes[0].done'), true);
  assert.equal(app.storage.get('hanziStudy.v1'), legacy);
  app.run('gradeChar(0, true)');
  const reopened = load(Object.fromEntries(app.storage));
  assert.equal(reopened.run('profiles.activeId'), 'legacy');
  assert.equal(reopened.run('store.chars[0].ok'), 1);
});

test('isolates character, phrase, section, writing and settings progress and resets only one learner', () => {
  const app = load();
  app.run(`
    profiles.users.push({ id: 'a', name: 'A', progress: blank() }, { id: 'b', name: 'B', progress: blank() });
    profiles.activeId = 'a'; store = activeUser().progress;
    gradeChar(0, true);
    store.sections[1] = { done: true }; store.writes = { 0: { done: true } };
    store.phrases['test'] = { ok: 1 }; store.settings.flash = { count: 10 }; save();
    profiles.activeId = 'b'; store = activeUser().progress; save();
  `);
  assert.equal(app.run('isSeen(0)'), false);
  assert.deepEqual(app.json('store'), { sections: {}, reviews: {}, chars: {}, settings: {}, phrases: {} });
  app.run('store = blank(); save()');
  const reopened = load(Object.fromEntries(app.storage));
  assert.equal(reopened.run('activeUser().name'), 'B');
  assert.equal(reopened.run('profiles.users[0].progress.writes[0].done'), true);
  assert.equal(reopened.run('profiles.users[0].progress.phrases.test.ok'), 1);
});

test('reviews only earlier practice, prioritizing due characters and excluding the current section', () => {
  const app = load();
  app.run(`
    store.chars[0] = { box: 0, due: 0, ok: 0, bad: 1 };
    store.chars[1] = { box: 1, due: Date.now() + DAY, ok: 1, bad: 0 };
    store.sections[2] = { done: true };
  `);
  assert.deepEqual(app.json('priorReviewIds([5,6,7,8,9], 1)'), [0]);
  const ids = app.json('priorReviewIds([5,6,7,8,9], 100)');
  assert.deepEqual(ids.slice().sort(), [0, 1]);
});

test('unlocks only curated phrases whose characters are learned or in the current section', () => {
  const app = load();
  assert.equal(app.run('availablePhrases().length'), 0);
  app.run('gradeChar(0, false)');
  assert.equal(app.run('availablePhrases().length'), 0);
  app.run('store.sections[1] = { done: true }');
  const phrases = app.json('availablePhrases(SECTIONS[7].chars)');
  assert.ok(phrases.some(p => p.id === '你来'));
  assert.ok(phrases.every(p => p.ids.every(id => id < 5 || [35, 36, 37, 38, 39].includes(id))));
  assert.equal(app.run('availablePhrases().length'), 0);
  app.run('gradeChar(35, true)');
  assert.ok(app.json('availablePhrases()').some(p => p.id === '你来'));
});

test('section exercise sets retain existing exercises and add bounded earlier review and phrases', () => {
  const app = load();
  assert.equal(app.run('sectionQuestions(SECTIONS[0].chars).length'), 21);
  app.run('store.sections[1] = { done: true }; store.sections[2] = { done: true }');
  const questions = app.json('sectionQuestions(SECTIONS[7].chars)');
  assert.equal(questions.length, 29);
  assert.equal(questions.filter(q => q.phraseId).length, 3);
  assert.equal(questions.filter(q => !q.phraseId && q.charIds.length === 1 && q.charIds[0] < 10).length, 5);
  assert.ok(questions.filter(q => q.phraseId).every(q => q.charIds.some(id => id >= 35 && id <= 39)));
});

test('all curated phrase characters exist and repeated character tiles stay distinct', () => {
  const app = load();
  assert.equal(app.run('PHRASES.every(p => p.ids.every(i => Number.isInteger(i)))'), true);
  assert.equal(app.run('PHRASES.find(p => p.id === "我看了看").tokens.length'), 4);
  assert.equal(app.run('PHRASES.find(p => p.id === "我看了看").ids.length'), 3);
});

test('all 1000 characters have sourced explanations, memory tips and offline pictures', () => {
  const app = load();
  assert.equal(app.run('CHARS.length'), 1000);
  assert.equal(app.run('Object.keys(CHARACTER_GUIDES).length'), 1000);
  const guides = app.json(`CHARS.map(c => ({
    hanzi: c.hanzi, meaning: c.meaning, explanation: CHARACTER_GUIDES[c.hanzi].definition,
    memory: memoryTip(c), picture: illustrationHTML(c), details: guideDetailsHTML(c),
  }))`);
  for (const g of guides) {
    assert.ok(g.explanation && g.memory.length > 40, g.hanzi);
    assert.match(g.picture, /<svg[^>]*role="img"[^>]*aria-label=/, g.hanzi);
    assert.ok(g.picture.includes(g.hanzi), g.hanzi);
    assert.match(g.details, /Meaning explained/);
    assert.match(g.details, /Historical origins & sources/);
    assert.doesNotMatch(g.details, /\bundefined\b|\bNaN\b|<img|<image|\bfetch\(/, g.hanzi);
  }
});

test('every character has its own unique, safe, captioned illustration', () => {
  const app = load();
  const pictures = app.json('CHARS.map(c => ({ hanzi: c.hanzi, ...ILLUSTRATIONS[c.hanzi] }))');
  assert.equal(pictures.length, 1000);
  assert.equal(new Set(pictures.map(p => p.svg)).size, 1000, 'a drawing is reused');
  assert.equal(new Set(pictures.map(p => p.caption)).size, 1000, 'a caption is reused');
  for (const p of pictures) {
    assert.ok(p.caption.length >= 12, p.hanzi);
    assert.doesNotMatch(p.svg, /<(script|image|foreignObject|text|style)|\bon\w+=|href|javascript:/i, p.hanzi);
    assert.match(app.run(`illustrationHTML(CHARS.find(c => c.hanzi === ${JSON.stringify(p.hanzi)}))`), /aria-label/, p.hanzi);
  }
});

test('each guide cites the pinned source line and preserves its data exactly', () => {
  const app = load();
  const entries = fs.readFileSync(path.join(__dirname, '..', 'data_src', 'makemeahanzi', 'dictionary.txt'), 'utf8').trim().split(/\r?\n/).map(JSON.parse);
  const guides = app.json('CHARACTER_GUIDES');
  for (const [hanzi, guide] of Object.entries(guides)) {
    const source = entries[guide.sourceLine - 1];
    assert.equal(source.character, hanzi);
    for (const field of ['definition', 'radical', 'decomposition', 'matches']) {
      assert.deepEqual(guide[field], source[field], `${hanzi}: ${field}`);
    }
    assert.deepEqual(guide.etymology, source.etymology || null);
  }
  assert.match(app.run('sourceLink(10)'), /bddc96d41bef78427ed0e034e9f7e31d71fd1b92\/dictionary\.txt#L10$/);
});

test('nested and partial shape breakdowns retain layout and unknown components', () => {
  const app = load();
  assert.deepEqual(app.json('parseDecomposition("⿰亻⿱夂彡")'), {
    symbol: '⿰', children: [
      { symbol: '亻', children: [] },
      { symbol: '⿱', children: [{ symbol: '夂', children: [] }, { symbol: '彡', children: [] }] },
    ],
  });
  assert.throws(() => app.run('parseDecomposition("⿰木")'), /Incomplete decomposition/);
  assert.throws(() => app.run('parseDecomposition("木木")'), /Invalid decomposition/);
  const partial = app.run('componentDiagram(CHARS.find(c => c.hanzi === "水"))');
  assert.match(partial, /Unidentified part/);
  assert.match(partial, /no component meaning is inferred/);
  assert.match(partial, /component-unknown/);
  const normal = app.run('componentDiagram(CHARS.find(c => c.hanzi === "你"))');
  assert.match(normal, /component-0/);
  assert.match(normal, /component-1/);
  assert.match(normal, /left to right/);
});

test('missing history and learner formation shortcuts are not presented as verified origins', () => {
  const app = load();
  const missing = app.run('originHTML(CHARS.find(c => c.hanzi === "它"))');
  assert.match(missing, /does not supply a formation note/);
  assert.match(missing, /No independently checked historical account/);
  const learner = app.run('originHTML(CHARS.find(c => c.hanzi === "她"))');
  assert.match(learner, /learner formation note/);
  assert.match(learner, /not a settled historical fact/);
  const checked = app.run('originHTML(CHARS.find(c => c.hanzi === "我"))');
  assert.match(checked, /borrowed for the sound/);
  assert.match(checked, /en.wiktionary.org/);
  assert.doesNotMatch(checked, /Source's learner formation note/);
});

test('unmatched stroke mappings are explicitly labelled rather than coloured by guesswork', () => {
  const app = load();
  app.run('CHARACTER_GUIDES["你"].matches = []');
  const html = app.run('componentDiagram(CHARS.find(c => c.hanzi === "你"))');
  assert.match(html, /mapping is unavailable/);
  assert.doesNotMatch(html, /<path[^>]+class="component-[012]"/);
});
