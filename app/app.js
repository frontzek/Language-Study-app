'use strict';
/* ================= views ================= */
const secChars = s => s.chars.map(i => CHARS[i]);
const secHanzi = s => secChars(s).map(c => c.hanzi).join('');

function renderHome() {
  const doneN = SECTIONS.filter(s => sectionDone(s.id)).length;
  const seen = ALL_IDS.filter(isSeen).length;
  const mastered = ALL_IDS.filter(isMastered).length;
  const due = ALL_IDS.filter(isDue).length;
  const next = SECTIONS.find(s => !sectionDone(s.id));
  const pct = n => Math.round((n / 1000) * 100);

  const unitHTML = u => {
    const secs = SECTIONS.filter(s => s.unit === u);
    const d = secs.filter(s => sectionDone(s.id)).length;
    const open = next && next.unit === u ? 'open' : '';
    return `<details class="unit" ${open}><summary>Unit ${u}<span class="meta">Sections ${secs[0].id}–${secs[secs.length - 1].id} · ${d}/${secs.length} passed</span><span class="spacer"></span>
        <a class="btn" href="#/review/${u}" onclick="event.stopPropagation()">Unit review</a></summary>
      <div class="unit-body"><div class="secs">${secs.map(s => {
        const st = store.sections[s.id];
        const cls = sectionDone(s.id) ? 'done' : next && next.id === s.id ? 'next' : '';
        return `<a class="sec ${cls}" href="#/section/${s.id}"><div class="n"><span>Section ${s.id}</span><span class="badge">${st ? st.best + '%' : cls === 'next' ? 'next' : 'new'}</span></div>
          <div class="h">${secHanzi(s)}</div><div class="t">${esc(s.title)}</div></a>`;
      }).join('')}</div></div></details>`;
  };

  app.innerHTML = `<h1>${esc(activeUser().name)}'s study plan</h1>
    <p class="sub">The 1,000 most frequent characters, split into 200 sections of five related characters. Each section has a lesson and exercises; every 10 sections form a unit with a review.</p>
    <div class="row">
      ${next ? `<a class="btn primary big" href="#/section/${next.id}">▶ Continue: Section ${next.id}</a>` : '<b>🎉 You passed every section!</b>'}
      <a class="btn big" href="#/flash">🃏 Flashcards${due ? ` (${due} due)` : ''}</a>
      <a class="btn big" href="#/recall">Review & phrase building</a>
    </div>
    <div class="stats">
      <div class="card stat"><b>${doneN} / 200</b><span>sections passed</span><div class="bar"><i style="width:${(doneN / 200) * 100}%"></i></div></div>
      <div class="card stat"><b>${seen}</b><span>characters practised (${pct(seen)}%)</span><div class="bar"><i style="width:${pct(seen)}%"></i></div></div>
      <div class="card stat"><b>${mastered}</b><span>characters mastered (${pct(mastered)}%)</span><div class="bar"><i style="width:${pct(mastered)}%"></i></div></div>
      <div class="card stat"><b>${due}</b><span>flashcards due for review</span></div>
    </div>
    ${Array.from({ length: UNIT_COUNT }, (_, i) => unitHTML(i + 1)).join('')}`;
}

function renderSection(id) {
  const s = SECTIONS[id - 1];
  if (!s) return renderHome();
  const st = store.sections[id];
  app.innerHTML = `<div class="crumbs"><a href="#/">Study plan</a> › Unit ${s.unit}</div>
    <h1>Section ${id}: ${esc(s.title)}</h1>
    <p class="sub">These five characters are grouped because they are related. Listen, say them out loud, and notice each tone.${st ? ` Best score: <b>${st.best}%</b>${st.done ? ' ✓' : ''}` : ''}</p>
    <div class="learn">${secChars(s).map(c => `<div class="card lc">
      <div class="big hz">${c.hanzi}</div>
      <div class="py t${c.tone}">${esc(c.pinyin)} <button class="speak" data-speak="${c.hanzi}" title="Listen">🔊</button></div>
      <div class="tn">${TONE_NAME[c.tone]}</div>
      <div class="mn">${esc(c.meaning)}</div>
      ${illustrationHTML(c)}
      <p class="lesson-memory">${esc(memoryTip(c))}</p>
      <a class="btn sm guide-link" href="#/character/${c.id}">Meaning, memory & origins</a>
      ${c.alt.length ? `<div class="alt">Also read: ${c.alt.map(esc).join(', ')}</div>` : ''}
      <div class="rk">Frequency rank #${c.rank}</div>
      <div class="row" style="justify-content:center;margin-top:8px"><button class="btn sm" data-write="${c.id}" data-mode="watch">👁 Strokes</button><button class="btn sm" data-write="${c.id}" data-mode="draw">✍ Draw${writtenDone(c.id) ? ' ✓' : ''}</button></div></div>`).join('')}</div>
    <div class="row">
      <a class="btn primary big" href="#/practice/${id}">Start exercises</a>
      <button class="btn big" data-write="${s.chars.join(',')}" data-mode="draw">✍ Writing practice (all 5)</button>
      <a class="btn big" href="#/flash?deck=section:${id}">Flashcards for this section</a>
      <span class="spacer"></span>
      ${id > 1 ? `<a class="btn" href="#/section/${id - 1}">← Previous</a>` : ''}
      ${id < SECTIONS.length ? `<a class="btn" href="#/section/${id + 1}">Next →</a>` : ''}
    </div>
    <p class="hint" style="text-align:left;margin-top:16px">Exercises: character → English, English → character, pinyin ↔ English, character → pinyin, matching, tone choice, typing pinyin${hasVoice() ? ' and listening' : ''}, plus review of earlier characters and ${availablePhrases(s.chars).length} available phrase-building exercises (up to 3 per round). Phrases unlock when their characters are learned or in this section. Score ${PASS_MARK}%+ to pass.</p>`;
}

function renderPractice(id) {
  const s = SECTIONS[id - 1];
  if (!s) return renderHome();
  const build = () => sectionQuestions(s.chars);
  const onFinish = ({ pct, pass }) => {
    const prev = store.sections[id] || { best: 0, attempts: 0, done: false };
    store.sections[id] = { best: Math.max(prev.best, pct), attempts: prev.attempts + 1, done: prev.done || pass };
    save();
    const nx = SECTIONS[id];
    return { rebuild: build, nextHref: nx ? `#/section/${nx.id}` : '#/', nextLabel: nx ? `Section ${nx.id}` : 'Study plan' };
  };
  runQuiz({ title: `Section ${id}: ${s.title}`, backHref: `#/section/${id}`, backLabel: `Section ${id}`, questions: build(), onFinish });
}

function renderReview(u) {
  if (!UNIT_IDS[u]) return renderHome();
  const build = () => reviewQuestions(UNIT_IDS[u]);
  const onFinish = ({ pct }) => {
    store.reviews[u] = Math.max(store.reviews[u] || 0, pct); save();
    return { rebuild: build, nextHref: '#/', nextLabel: 'Study plan' };
  };
  runQuiz({ title: `Unit ${u} review`, backHref: '#/', backLabel: 'Study plan', questions: build(), onFinish });
}

function renderChars() {
  app.innerHTML = `<h1>All 1,000 characters</h1><p class="sub">Search by character, pinyin (with or without tones), English meaning, theme, or “section:12”.</p>
    <input class="search" id="q" placeholder="Search…" autofocus><div id="list"></div>`;
  const row = c => `<tr><td>${c.rank}</td><td class="hz"><a href="#/character/${c.id}" title="Meaning, memory & origins">${c.hanzi}</a></td><td>${pyHTML(c)}</td><td>${esc(c.meaning)}<br><a class="guide-link" href="#/character/${c.id}">Picture & explanation</a></td><td><button class="btn sm" data-write="${c.id}" data-mode="watch" title="Stroke order">👁</button> <button class="btn sm" data-write="${c.id}" data-mode="draw" title="Draw">✍</button></td><td><a href="#/section/${c.section}">${c.section} · ${esc(c.theme)}</a></td></tr>`;
  const draw = () => {
    const q = $('#q').value.trim().toLowerCase();
    let list = CHARS;
    if (q) {
      const sec = q.match(/^section:(\d+)$/);
      list = sec ? CHARS.filter(c => c.section === +sec[1])
        : CHARS.filter(c => c.hanzi.includes(q) || c.pinyin.includes(q) || c.base.includes(q) || c.meaning.toLowerCase().includes(q) || c.theme.toLowerCase().includes(q));
    }
    $('#list').innerHTML = `<p class="hint" style="text-align:left">${list.length} match${list.length === 1 ? '' : 'es'}${list.length > 250 ? ' (showing the first 250)' : ''}</p>
      <table class="chars"><thead><tr><th>#</th><th>Char</th><th>Pinyin</th><th>Meaning</th><th>Write</th><th>Section</th></tr></thead><tbody>${list.slice(0, 250).map(row).join('')}</tbody></table>`;
  };
  $('#q').addEventListener('input', draw); draw();
}

function renderProfiles() {
  app.innerHTML = `<div class="setup"><h1>Choose a learner</h1>
    <p class="sub">No passwords. Each learner has separate progress, flashcards, writing history and settings on this browser. Profiles are not private accounts and do not sync across devices.</p>
    <div class="choices">${profiles.users.map(u => `<button class="btn profile-choice" data-profile="${esc(u.id)}">${esc(u.name)}${u.id === profiles.activeId ? ' (current)' : ''}</button>`).join('')}</div>
    <form id="create-profile" class="card profile-form">
      <div class="field"><label class="t" for="learner-name">New learner name</label>
      <input class="search" id="learner-name" maxlength="40" required autocomplete="off"></div>
      <p id="profile-error" role="alert"></p><button class="btn primary">Create learner</button>
    </form></div>`;
  const select = id => {
    profiles.activeId = id;
    store = activeUser().progress;
    save();
    if (location.hash === '#/') route(); else location.hash = '#/';
  };
  $$('[data-profile]').forEach(b => b.addEventListener('click', () => select(b.dataset.profile)));
  $('#create-profile').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#learner-name').value.trim();
    if (!name || profiles.users.some(u => u.name.toLowerCase() === name.toLowerCase())) {
      $('#profile-error').textContent = name ? 'That learner already exists. Select them above or use a different name.' : 'Enter a learner name.';
      return;
    }
    const id = crypto.randomUUID();
    profiles.users.push({ id, name, progress: blank() });
    select(id);
  });
}

function renderRecall() {
  const ids = priorReviewIds([], ALL_IDS.length);
  const phrases = availablePhrases();
  app.innerHTML = `<div class="setup"><h1>Review & phrase building</h1>
    <p class="sub">Your earlier learning is remembered between sessions for ${esc(activeUser().name)}. Review prioritizes due characters. Phrases use only characters you have answered correctly or whose sections you have passed.</p>
    <div class="card"><p>${ids.length} characters available to review · ${phrases.length} phrases unlocked</p>
      <div class="row"><button id="review-known" class="btn primary" ${ids.length ? '' : 'disabled'}>Review earlier characters</button>
      <button id="build-phrases" class="btn" ${phrases.length ? '' : 'disabled'}>Build phrases</button></div>
      ${!phrases.length ? '<p class="hint">Keep learning to unlock phrases. For example, learn 你 and 来 to build “You come.”</p>' : ''}
      ${!ids.length ? '<p>Complete some section exercises or flashcards first.</p>' : ''}
      <a class="btn" href="#/">Continue studying</a>
    </div></div>`;
  const start = (title, build) => runQuiz({
    title, backHref: '#/recall', backLabel: 'Review & phrases', questions: build(),
    onFinish: () => ({ rebuild: build, nextHref: '#/recall', nextLabel: 'Review & phrases' }),
  });
  $('#review-known').addEventListener('click', () => start('Earlier learning review',
    () => [...reviewQuestions(priorReviewIds([], 20), 20), ...phraseQuestions([], 3)]));
  $('#build-phrases').addEventListener('click', () => start('Phrase building', () => phraseQuestions([], 10)));
}

/* ================= router ================= */
function route() {
  closeWriter();
  keyHandler = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const [path, query] = location.hash.slice(1).split('?');
  const [page, arg] = path.split('/').filter(Boolean);
  $('#profile-link').textContent = activeUser() ? `Learner: ${activeUser().name}` : 'Choose learner';
  $('#reset-progress').hidden = !activeUser();
  $$('nav a').forEach(a => a.classList.toggle('active', a.dataset.nav === (['flash', 'chars', 'recall'].includes(page) ? page : 'home')));
  window.scrollTo(0, 0);
  if (page === 'sources') return renderGuideSources();
  if (!activeUser() || page === 'profiles') return renderProfiles();
  switch (page) {
    case 'section': return renderSection(+arg);
    case 'practice': return renderPractice(+arg);
    case 'review': return renderReview(+arg);
    case 'flash': return renderFlashSetup(query);
    case 'chars': return renderChars();
    case 'character': return renderCharacterGuide(+arg);
    case 'recall': return renderRecall();
    default: return renderHome();
  }
}
window.addEventListener('hashchange', route);
$('#reset-progress').addEventListener('click', () => {
  if (activeUser() && confirm(`Erase all saved progress for ${activeUser().name} only (including writing and phrase history)?`)) { store = blank(); save(); route(); }
});
route();
