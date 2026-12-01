'use strict';
/* ================= question builders ================= */
const PASS_MARK = 80;

function pickDistractors(c, n, keyFn, banned = []) {
  const seen = new Set([keyFn(c), ...banned]);
  const out = [];
  for (const i of shuffle([...UNIT_IDS[c.unit], ...sample(ALL_IDS, 120)])) {
    const x = CHARS[i];
    if (x.id === c.id) continue;
    const k = keyFn(x);
    if (seen.has(k)) continue;
    seen.add(k); out.push(x);
    if (out.length === n) break;
  }
  return out;
}

// options: same syllable in other tones first (trains tones), then unrelated syllables
function pinyinOptions(c) {
  const banned = new Set([c.pinyin, ...c.alt]);
  const out = [c.pinyin];
  for (const t of shuffle([1, 2, 3, 4, 5].filter(t => t !== c.tone))) {
    if (out.length >= 3) break;
    const v = addTone(c.base, t);
    if (!banned.has(v) && !out.includes(v)) out.push(v);
  }
  for (const x of pickDistractors(c, 8, k => k.pinyin, [...banned])) {
    if (out.length >= 4) break;
    if (!out.includes(x.pinyin)) out.push(x.pinyin);
  }
  return shuffle(out);
}

const feedback = (ok, chars, extra = '') =>
  `<div class="fb ${ok ? 'ok' : 'bad'}"><div class="msg">${ok ? '✓ Correct' : '✗ Not quite'}${extra ? ' — ' + extra : ''}</div>` +
  chars.map(c => `<div class="info">${infoHTML(c)} <button class="speak" data-speak="${c.hanzi}" title="Listen">🔊</button> <button class="speak" data-write="${c.id}" data-mode="watch" title="Stroke order & drawing">✍</button>${guideDisclosureHTML(c)}</div>`).join('') + '</div>';

// generic multiple choice
function mcQuestion({ c, label, prompt, promptClass = '', opts, optClass = '', speakText, extraFb = '' }) {
  return {
    charIds: [c.id],
    mount(el, answer) {
      el.innerHTML = `<div class="q-label">${label}</div>
        <div class="q-prompt ${promptClass}">${prompt}${speakText ? `<button class="speak" data-speak="${esc(speakText)}" title="Listen">🔊</button>` : ''}</div>
        <div class="opts ${opts.length === 5 ? 'five' : ''}">${opts.map((o, i) =>
          `<button class="opt ${optClass} ${o.cls || ''}" data-i="${i}">${o.html}<kbd>${i + 1}</kbd></button>`).join('')}</div>
        <div id="fb"></div>`;
      if (speakText && hasVoice() && label.startsWith('Listen')) speak(speakText);
      const btns = $$('.opt', el);
      btns.forEach(b => b.addEventListener('click', () => {
        const o = opts[+b.dataset.i];
        btns.forEach((x, i) => { x.disabled = true; if (opts[i].correct) x.classList.add('correct'); });
        if (!o.correct) b.classList.add('wrong');
        $('#fb', el).innerHTML = feedback(o.correct, [c], extraFb);
        answer(o.correct);
      }));
    },
    pressKey(k) { const b = $(`.opt[data-i="${k - 1}"]`); if (b && !b.disabled) b.click(); },
  };
}

const meaningOpts = (c) => shuffle([{ html: esc(c.meaning), correct: true },
  ...pickDistractors(c, 3, x => x.meaning).map(x => ({ html: esc(x.meaning) }))]);
const hanziOpts = (c, keyFn) => shuffle([{ html: c.hanzi, correct: true },
  ...pickDistractors(c, 3, keyFn).map(x => ({ html: x.hanzi }))]);
const pinyinOpts = (c) => pinyinOptions(c).map(p => {
  const { tone } = splitPinyin(p);
  return { html: `<span class="t${tone}">${esc(p)}</span>`, correct: p === c.pinyin };
});

const BUILD = {
  h2e: c => mcQuestion({ c, label: 'What does this character mean?', prompt: c.hanzi, promptClass: 'hanzi-big', opts: meaningOpts(c), speakText: c.hanzi }),
  e2h: c => mcQuestion({ c, label: 'Which character means…', prompt: esc(c.meaning), opts: hanziOpts(c, x => x.meaning), optClass: 'hz-opt' }),
  p2e: c => mcQuestion({ c, label: 'What does this pinyin mean?', prompt: `<span class="t${c.tone}">${esc(c.pinyin)}</span>`, promptClass: 'pinyin-big', opts: meaningOpts(c), speakText: c.hanzi }),
  h2p: c => mcQuestion({ c, label: 'Choose the pinyin (watch the tone!)', prompt: c.hanzi, promptClass: 'hanzi-big', opts: pinyinOpts(c), optClass: 'py-opt', speakText: c.hanzi }),
  e2p: c => mcQuestion({ c, label: 'Which pinyin means…', prompt: esc(c.meaning), opts: pinyinOpts(c), optClass: 'py-opt' }),
  p2h: c => mcQuestion({ c, label: 'Which character is pronounced…', prompt: `<span class="t${c.tone}">${esc(c.pinyin)}</span>`, promptClass: 'pinyin-big', opts: hanziOpts(c, x => x.pinyin), optClass: 'hz-opt', speakText: c.hanzi }),
  listen: c => mcQuestion({ c, label: 'Listen — choose the pinyin', prompt: '🔊 Listen', opts: pinyinOpts(c), optClass: 'py-opt', speakText: c.hanzi }),
  tone: c => {
    const opts = [1, 2, 3, 4, 5].map(t => ({ html: `<span class="t${t}">${toneSvg(t)}</span><span class="tl">${TONE_LABEL[t]}</span>`, correct: t === c.tone, cls: 'tone-btn' }));
    return mcQuestion({ c, label: `Which tone? (${c.base})`, prompt: c.hanzi, promptClass: 'hanzi-big', opts, speakText: c.hanzi });
  },
  type: c => ({
    charIds: [c.id],
    mount(el, answer) {
      el.innerHTML = `<div class="q-label">Type the pinyin with its tone</div>
        <div class="q-prompt hanzi-big">${c.hanzi}<button class="speak" data-speak="${c.hanzi}" title="Listen">🔊</button></div>
        <div class="hint">${esc(c.meaning)}</div>
        <form class="typebox"><input id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="e.g. ni3 or nǐ"><button class="btn primary">Check</button></form>
        <div class="hint">Tone numbers work: 1 2 3 4, and 5 or none for neutral · type ü as v</div><div id="fb"></div>`;
      const input = $('#ans', el); input.focus();
      $('form', el).addEventListener('submit', e => {
        e.preventDefault();
        if ($('#fb', el).innerHTML) return;
        const t = parseTyped(input.value);
        const targets = [c.pinyin, ...c.alt].map(splitPinyin);
        const sameBase = targets.some(x => x.base === t.base);
        const ok = targets.some(x => x.base === t.base && (t.tone === x.tone || (x.tone === 5 && t.tone === null)));
        let extra = '';
        if (!ok && sameBase) extra = 'right sound, wrong tone';
        else if (!ok) extra = 'the sound is different';
        input.disabled = true; $('button', el).disabled = true;
        input.classList.add(ok ? 'correct' : 'wrong');
        $('#fb', el).innerHTML = feedback(ok, [c], extra);
        answer(ok);
      });
    },
    pressKey() {},
  }),
};

function matchQuestion(chars) {
  return {
    charIds: chars.map(c => c.id), noRetry: true,
    mount(el, answer) {
      const left = shuffle(chars), right = shuffle(chars);
      el.innerHTML = `<div class="q-label">Match each character with its meaning</div>
        <div class="match" style="margin-top:16px">
          <div class="col">${left.map(c => `<button class="opt hz-opt" data-id="${c.id}" data-side="l">${c.hanzi}</button>`).join('')}</div>
          <div class="col">${right.map(c => `<button class="opt" data-id="${c.id}" data-side="r">${esc(c.meaning)}</button>`).join('')}</div>
        </div><div id="fb"></div>`;
      let sel = null, left_n = chars.length, mistakes = 0;
      $$('.opt', el).forEach(b => b.addEventListener('click', () => {
        if (b.classList.contains('gone')) return;
        if (b.dataset.side === 'l') {
          $$('.opt[data-side="l"]', el).forEach(x => x.classList.remove('sel'));
          b.classList.add('sel'); sel = b; speak(CHARS[b.dataset.id].hanzi);
        } else if (sel) {
          if (sel.dataset.id === b.dataset.id) {
            sel.classList.add('correct', 'gone'); b.classList.add('correct', 'gone'); sel = null;
            if (--left_n === 0) {
              const ok = mistakes <= 1;
              $('#fb', el).innerHTML = feedback(ok, chars, mistakes ? `${mistakes} wrong pair${mistakes > 1 ? 's' : ''}` : 'perfect');
              answer(ok);
            }
          } else {
            mistakes++; b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 350);
          }
        }
      }));
    },
    pressKey() {},
  };
}

/* ================= question sets ================= */
function sectionQuestions(ids) {
  const cs = ids.map(i => CHARS[i]);
  const r3 = ['h2p', 'p2e', 'e2p', 'p2h', ...(hasVoice() ? ['listen'] : [])];
  return [
    ...shuffle(cs).map(c => BUILD.h2e(c)),
    ...shuffle(cs).map(c => BUILD.e2h(c)),
    matchQuestion(cs),
    ...shuffle(cs).map(c => BUILD[rnd(r3)](c)),
    ...shuffle(cs).map(c => BUILD[rnd(['tone', 'type'])](c)),
    ...priorReviewIds(ids).map(i => BUILD[rnd(['h2e', 'e2h', 'h2p'])](CHARS[i])),
    ...phraseQuestions(ids),
  ];
}

function reviewQuestions(ids, n = 25) {
  const types = ['h2e', 'e2h', 'h2p', 'p2e', 'e2p', 'p2h', 'tone', 'type', ...(hasVoice() ? ['listen'] : [])];
  const pick = sample(ids, n).map(i => CHARS[i]);
  const qs = pick.map(c => BUILD[rnd(types)](c));
  qs.splice(Math.floor(qs.length / 2), 0, matchQuestion(sample(ids, 5).map(i => CHARS[i])));
  return qs;
}

/* ================= quiz runner ================= */
function runQuiz({ title, backHref, backLabel, questions, onFinish }) {
  const queue = [...questions];
  const total = questions.length;
  let idx = 0, firstOk = 0, answered = false;
  const missed = new Set();

  function show() {
    if (idx >= queue.length) return finish();
    const q = queue[idx];
    answered = false;
    app.innerHTML = `<div class="quiz">
      <div class="crumbs"><a href="${backHref}">← ${esc(backLabel)}</a> · ${esc(title)}</div>
      <div class="qhead"><span>${Math.min(idx + 1, queue.length)} / ${queue.length}</span><div class="bar"><i style="width:${(idx / queue.length) * 100}%"></i></div><span>${q.retry ? '↻ retry' : ''}</span></div>
      <div class="card"><div id="q"></div><div class="row" style="justify-content:flex-end;margin-top:14px"><button id="next" class="btn primary" hidden>Continue <kbd>Enter</kbd></button></div></div></div>`;
    $('#next').addEventListener('click', () => { idx++; show(); });
    q.mount($('#q'), ok => {
      answered = true;
      if (!q.retry) {
        q.charIds.forEach(i => gradeChar(i, ok));
        if (q.phraseId) {
          const history = store.phrases[q.phraseId] || { ok: 0, bad: 0 };
          history[ok ? 'ok' : 'bad']++;
          store.phrases[q.phraseId] = history;
          save();
        }
        if (ok) firstOk++;
        else {
          q.charIds.forEach(i => missed.add(i));
          if (!q.noRetry) queue.push({ ...q, retry: true });
        }
      }
      $('#next').hidden = false; $('#next').focus();
    });
    keyHandler = e => {
      if (e.target.tagName === 'INPUT') return;
      if (answered && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); $('#next').click(); }
      else if (!answered && /^[1-9]$/.test(e.key) && q.pressKey) q.pressKey(+e.key);
    };
  }

  function finish() {
    keyHandler = null;
    const pct = Math.round((firstOk / total) * 100);
    const pass = pct >= PASS_MARK;
    const extra = onFinish ? onFinish({ pct, pass, missed: [...missed] }) : {};
    app.innerHTML = `<div class="quiz"><div class="card result ${pass ? 'pass' : 'fail'}">
      <div class="score">${pct}%</div>
      <h2>${pass ? 'Practice passed! 🎉' : 'Keep practising — you need ' + PASS_MARK + '% to pass'}</h2>
      <p class="sub">${firstOk} of ${total} correct on the first try</p>
      ${missed.size ? `<div class="missed"><b>Review these:</b>${[...missed].map(i => `<div class="m">${infoHTML(CHARS[i])}</div>`).join('')}</div>` : '<p>No mistakes. Perfect!</p>'}
      <div class="row" style="justify-content:center">
        <button id="again" class="btn big">Try again</button>
        ${extra.nextHref && pass ? `<a class="btn big primary" href="${extra.nextHref}">${esc(extra.nextLabel)} →</a>` : ''}
        <a class="btn big" href="${backHref}">${esc(backLabel)}</a>
      </div></div></div>`;
    $('#again').addEventListener('click', () => runQuiz({ title, backHref, backLabel, questions: extra.rebuild(), onFinish }));
  }
  show();
}
