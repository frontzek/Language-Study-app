'use strict';
/* ================= flashcards ================= */
const FLASH_DEFAULTS = { deck: 'smart', count: 20, mode: 'tone', hint: true, autoSpeak: false };

function deckOptions() {
  const opts = [['smart', 'Smart review — due cards first, then new characters'], ['done', "Sections I've completed"], ['weak', 'Characters I miss most'], ['all', 'Random from all 1000']];
  for (let u = 1; u <= UNIT_COUNT; u++) opts.push([`unit:${u}`, `Unit ${u} (sections ${(u - 1) * 10 + 1}–${u * 10})`]);
  SECTIONS.forEach(s => opts.push([`section:${s.id}`, `Section ${s.id} — ${s.title}`]));
  return opts;
}

function buildDeck(cfg) {
  const d = cfg.deck;
  let ids;
  if (d === 'smart') {
    const due = ALL_IDS.filter(isDue).sort((a, b) => store.chars[a].due - store.chars[b].due);
    ids = [...due, ...ALL_IDS.filter(i => !isSeen(i))].slice(0, cfg.count);
  } else if (d === 'done') {
    ids = sample(SECTIONS.filter(s => sectionDone(s.id)).flatMap(s => s.chars), cfg.count);
  } else if (d === 'weak') {
    const w = i => (store.chars[i]?.bad || 0) - (store.chars[i]?.ok || 0) * 0.5;
    ids = ALL_IDS.filter(i => (store.chars[i]?.bad || 0) > 0).sort((a, b) => w(b) - w(a)).slice(0, cfg.count);
  } else if (d.startsWith('unit:')) {
    ids = sample(UNIT_IDS[+d.slice(5)], cfg.count);
  } else if (d.startsWith('section:')) {
    ids = [...SECTIONS[+d.slice(8) - 1].chars];
  } else ids = sample(ALL_IDS, cfg.count);
  return shuffle(ids);
}

function renderFlashSetup(query) {
  const cfg = { ...FLASH_DEFAULTS, ...(store.settings.flash || {}) };
  const q = new URLSearchParams(query || '');
  if (q.get('deck')) cfg.deck = q.get('deck');
  const modes = [
    ['tone', 'Tone trainer', 'See the character, pick its tone (1–4 or neutral), then reveal pinyin & meaning.'],
    ['e2h', 'English → character', 'See the meaning, recall the character, flip to check.'],
    ['p2h', 'Pinyin → character', 'See the pinyin with its tone mark, recall the character, flip to check.'],
  ];
  app.innerHTML = `<div class="setup">
    <h1>Flashcards</h1><p class="sub">Spaced repetition: cards you miss come back sooner. Tones are colour-coded everywhere.</p>
    <div class="card">
      <div class="legend">${[1, 2, 3, 4, 5].map(t => `<span class="t${t}">${addTone('ma', t)}</span>`).join('')}</div>
      <div class="hint">${[1, 2, 3, 4, 5].map(t => `<span class="t${t}">${TONE_LABEL[t]}</span>`).join(' · ')}</div>
      <form id="f">
        <div class="field"><label class="t">Game mode</label><div class="choices">${modes.map(m =>
          `<label class="choice"><input type="radio" name="mode" value="${m[0]}" ${cfg.mode === m[0] ? 'checked' : ''}><span><b>${m[1]}</b><small>${m[2]}</small></span></label>`).join('')}</div></div>
        <div class="field"><label class="t" for="deck">Deck</label><select id="deck" name="deck">${deckOptions().map(o =>
          `<option value="${o[0]}" ${cfg.deck === o[0] ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>
        <div class="field"><label class="t" for="count">Cards per round</label><select id="count" name="count">${[10, 20, 30, 50].map(n =>
          `<option ${cfg.count === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="field"><label><input type="checkbox" name="hint" ${cfg.hint ? 'checked' : ''}> Tone trainer: show the pinyin without tone mark as a hint</label><br>
        <label><input type="checkbox" name="autoSpeak" ${cfg.autoSpeak ? 'checked' : ''}> Say the character aloud when a card appears${hasVoice() ? '' : ' (no Chinese voice found in this browser)'}</label></div>
        <button class="btn primary big">Start</button>
      </form></div></div>`;
  $('#f').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const c = { mode: fd.get('mode'), deck: fd.get('deck'), count: +fd.get('count'), hint: fd.has('hint'), autoSpeak: fd.has('autoSpeak') };
    store.settings.flash = c; save();
    const ids = buildDeck(c);
    if (!ids.length) { alert('That deck is empty right now. Try another deck (for example “Random from all 1000”).'); return; }
    runFlash(c, ids);
  });
}

function runFlash(cfg, ids) {
  const queue = [...ids];
  const total = ids.length;
  const retried = new Set();
  const missed = [];
  let done = 0, right = 0, streak = 0, best = 0;

  function header() {
    return `<div class="crumbs"><a href="#/flash">← Flashcards setup</a></div>
      <div class="qhead"><span>${done} / ${total}</span><div class="bar"><i style="width:${(done / total) * 100}%"></i></div><span class="streak">🔥 ${streak}</span></div>`;
  }

  function record(c, ok) {
    if (!retried.has(c.id)) {
      gradeChar(c.id, ok); done++;
      if (ok) { right++; streak++; best = Math.max(best, streak); } else { streak = 0; missed.push(c.id); }
    }
    if (!ok && !retried.has(c.id)) { retried.add(c.id); queue.splice(Math.min(queue.length, 4), 0, c.id); }
  }

  const backHTML = c => `<div class="big hz" style="font-size:${cfg.mode === 'tone' ? '4.5rem' : '5rem'}">${c.hanzi}</div>
    <div class="py t${c.tone}">${esc(c.pinyin)}</div><div class="tn" style="color:var(--muted)">${TONE_NAME[c.tone]}</div>
    <div class="mn">${esc(c.meaning)}</div>${c.alt.length ? `<div class="alt">Also read: ${c.alt.map(esc).join(', ')}</div>` : ''}
    ${guideDisclosureHTML(c)}`;

  function next() { queue.shift(); show(); }
  const cardTools = c => `<div class="row"><button class="speak" data-speak="${c.hanzi}" title="Listen">🔊</button><button class="speak" data-write="${c.id}" data-mode="watch" title="Stroke order & drawing">✍</button></div>`;

  function show() {
    if (!queue.length) return summary();
    const c = CHARS[queue[0]];
    if (cfg.autoSpeak && cfg.mode !== 'p2h') speak(c.hanzi);
    cfg.mode === 'tone' ? showTone(c) : showFlip(c);
  }

  function showTone(c) {
    app.innerHTML = `<div class="flash">${header()}
      <div class="card fcard" id="card"><div class="big hz">${c.hanzi}</div>
        ${cfg.hint ? `<div class="tonehint">${esc(c.base)} <span style="opacity:.5">?</span></div>` : ''}
        <button class="speak" data-speak="${c.hanzi}" title="Listen">🔊</button></div>
      <div class="opts five" id="opts">${[1, 2, 3, 4, 5].map(t =>
        `<button class="opt tone-btn" data-t="${t}"><span class="t${t}">${toneSvg(t)}</span><span class="tl">${TONE_LABEL[t]}</span><kbd>${t}</kbd></button>`).join('')}</div>
      <div id="after"></div></div>`;
    let locked = false;
    const pick = t => {
      if (locked) return; locked = true;
      const ok = t === c.tone;
      $$('.opt').forEach(b => { b.disabled = true; if (+b.dataset.t === c.tone) b.classList.add('correct'); else if (+b.dataset.t === t) b.classList.add('wrong'); });
      $('#card').innerHTML = backHTML(c) + cardTools(c);
      $('#after').innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}"><div class="msg">${ok ? '✓ Correct!' : `✗ It's ${TONE_NAME[c.tone].split(' · ')[0].toLowerCase()} (${esc(c.pinyin)})`}</div>
        <span class="spacer"></span><button id="next" class="btn primary">Next <kbd>Enter</kbd></button></div>`;
      $('#next').addEventListener('click', next); $('#next').focus();
      record(c, ok);
    };
    $$('.opt').forEach(b => b.addEventListener('click', () => pick(+b.dataset.t)));
    keyHandler = e => {
      if (!locked && /^[1-5]$/.test(e.key)) pick(+e.key);
      else if (locked && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next(); }
    };
  }

  function showFlip(c) {
    const front = cfg.mode === 'e2h'
      ? `<div class="mn" style="font-size:2rem;font-weight:600">${esc(c.meaning)}</div><div class="hint">Which character is this?</div>`
      : `<div class="py t${c.tone}" style="font-size:3.4rem">${esc(c.pinyin)}</div><div class="hint">Which character is this?</div>`;
    app.innerHTML = `<div class="flash">${header()}
      <div class="card fcard" id="card">${front}</div>
      <div id="after"><button id="flip" class="btn primary big" style="width:100%;margin-top:14px">Show answer <kbd>Space</kbd></button></div></div>`;
    let flipped = false;
    const flip = () => {
      if (flipped) return; flipped = true;
      $('#card').innerHTML = backHTML(c) + cardTools(c);
      $('#after').innerHTML = `<div class="grade"><button id="no" class="btn no">✗ Missed it <kbd>1</kbd></button><button id="yes" class="btn yes">✓ Got it <kbd>2</kbd></button></div>`;
      $('#no').addEventListener('click', () => grade(false)); $('#yes').addEventListener('click', () => grade(true));
      if (cfg.autoSpeak) speak(c.hanzi);
    };
    const grade = ok => { record(c, ok); next(); };
    $('#flip').addEventListener('click', flip);
    keyHandler = e => {
      if (!flipped && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); flip(); }
      else if (flipped && (e.key === '1' || e.key === 'ArrowLeft')) grade(false);
      else if (flipped && (e.key === '2' || e.key === 'ArrowRight')) grade(true);
    };
  }

  function summary() {
    keyHandler = null;
    const pct = Math.round((right / total) * 100);
    app.innerHTML = `<div class="flash"><div class="card result ${pct >= PASS_MARK ? 'pass' : 'fail'}">
      <div class="score">${pct}%</div><h2>Round complete</h2>
      <p class="sub">${right} of ${total} right on the first try · best streak 🔥 ${best}</p>
      ${missed.length ? `<div class="missed"><b>Missed:</b>${missed.map(i => `<div class="m">${infoHTML(CHARS[i])}</div>`).join('')}</div>` : ''}
      <div class="row" style="justify-content:center"><button id="again" class="btn primary big">Another round</button><a class="btn big" href="#/flash">Change settings</a><a class="btn big" href="#/">Study plan</a></div></div></div>`;
    $('#again').addEventListener('click', () => { const d = buildDeck(cfg); d.length ? runFlash(cfg, d) : renderFlashSetup(''); });
  }
  show();
}
