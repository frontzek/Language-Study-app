'use strict';
/* ================= stroke order & writing practice ================= */
const CHAR_BY_HANZI = Object.fromEntries(CHARS.map(c => [c.hanzi, c]));
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const writtenDone = id => !!store.writes?.[id]?.done;

// Data from hanzi-writer-data use a 1024 box with y pointing up: flip with y' = 900 - y
const GRID = '<path d="M0 0H1024M0 512H1024M0 1024H1024M0 0V1024M512 0V1024M1024 0V1024" class="g-edge"/><path d="M0 0L1024 1024M1024 0L0 1024" class="g-diag"/>';

function strokeImage(hanzi, upTo, { numbers = false, highlightLast = true, size = 96 } = {}) {
  const d = STROKE_DATA[hanzi];
  const paths = d.strokes.slice(0, upTo).map((p, i) => {
    const last = highlightLast && i === upTo - 1;
    return `<path d="${p}" class="${last ? 'st-now' : 'st-old'}"/>`;
  }).join('');
  const nums = numbers ? d.medians.slice(0, upTo).map((m, i) =>
    `<text x="${m[0][0]}" y="${900 - m[0][1]}" class="st-num">${i + 1}</text>`).join('') : '';
  return `<svg class="stepimg" viewBox="0 0 1024 1024" width="${size}" height="${size}" aria-hidden="true">${GRID}
    <g transform="scale(1,-1) translate(0,-900)">${paths}</g>${nums}</svg>`;
}

let writerModal = null;

function openWriter(ids, index = 0, mode = 'watch') {
  closeWriter();
  const state = { ids, index, mode, writer: null, outline: true, mistakes: 0 };
  const savedKeys = keyHandler;
  const el = document.createElement('div');
  el.className = 'modal-bg';
  el.innerHTML = '<div class="modal" role="dialog" aria-modal="true"></div>';
  document.body.appendChild(el);
  document.body.classList.add('noscroll');
  writerModal = { el, state, savedKeys };

  const box = $('.modal', el);
  el.addEventListener('mousedown', e => { if (e.target === el) closeWriter(); });

  function boardSize() { return Math.max(200, Math.min(320, window.innerWidth - 72)); }

  function destroyWriter() {
    if (state.writer) { try { state.writer.cancelQuiz(); } catch (e) { /* not in quiz */ } state.writer = null; }
  }

  function makeWriter(target, c, opts = {}) {
    const size = boardSize();
    return HanziWriter.create(target, c.hanzi, {
      width: size, height: size, padding: 12,
      charDataLoader: (_ch, onLoad) => onLoad(STROKE_DATA[c.hanzi]),
      strokeColor: cssVar('--ink'), outlineColor: cssVar('--line'), radicalColor: cssVar('--t1'),
      highlightColor: cssVar('--accent'), drawingColor: cssVar('--accent'), drawingWidth: 14,
      strokeAnimationSpeed: 1.2, delayBetweenStrokes: 250,
      ...opts,
    });
  }

  function render() {
    destroyWriter();
    const c = CHARS[state.ids[state.index]];
    const n = STROKE_DATA[c.hanzi].strokes.length;
    const multi = state.ids.length > 1;
    box.innerHTML = `
      <div class="m-head">
        <div class="m-title"><span class="hz m-hz">${c.hanzi}</span>
          <div><div>${pyHTML(c)} <button class="speak" data-speak="${c.hanzi}" title="Listen">🔊</button></div>
          <div class="m-sub">${esc(c.meaning)} · ${n} stroke${n > 1 ? 's' : ''}${writtenDone(c.id) ? ' · ✍ written ✓' : ''}</div></div></div>
        <button class="btn" id="m-close" aria-label="Close">✕ <kbd>Esc</kbd></button>
      </div>
      <div class="tabs"><button class="tab ${state.mode === 'watch' ? 'on' : ''}" data-mode="watch">👁 Watch stroke order</button>
        <button class="tab ${state.mode === 'draw' ? 'on' : ''}" data-mode="draw">✍ Draw it yourself</button></div>
      <div id="m-body"></div>
      <div class="m-foot">${multi ? `<button class="btn" id="m-prev" ${state.index === 0 ? 'disabled' : ''}>← Prev</button>
        <span class="m-sub">${state.index + 1} of ${state.ids.length}</span>
        <button class="btn" id="m-next" ${state.index === state.ids.length - 1 ? 'disabled' : ''}>Next →</button>` : ''}</div>`;
    $('#m-close', box).addEventListener('click', closeWriter);
    $$('.tab', box).forEach(t => t.addEventListener('click', () => { state.mode = t.dataset.mode; render(); }));
    if (multi) {
      $('#m-prev', box).addEventListener('click', () => go(-1));
      $('#m-next', box).addEventListener('click', () => go(1));
    }
    state.mode === 'watch' ? renderWatch(c, n) : renderDraw(c, n);
  }

  function go(d) {
    const i = state.index + d;
    if (i >= 0 && i < state.ids.length) { state.index = i; render(); }
  }

  function renderWatch(c, n) {
    $('#m-body', box).innerHTML = `
      <div class="w-top">
        <div class="board" id="board"></div>
        <div class="w-side">
          <p class="m-sub">Watch how the character is written, then follow the numbered steps below. Strokes go <b>top → bottom</b>, <b>left → right</b>, and outside before inside.</p>
          <div class="row"><button class="btn primary" id="play">▶ Replay</button>
            <label class="m-sub"><input type="checkbox" id="slow"> Slow</label></div>
          <button class="btn" id="goDraw">✍ Try drawing it</button>
        </div></div>
      <h3 class="m-h">Stroke by stroke</h3>
      <div class="steps"><div class="step"><div class="stepbox">${strokeImage(c.hanzi, n, { numbers: true, highlightLast: false, size: 110 })}</div><div class="step-l">Order</div></div>
      ${Array.from({ length: n }, (_, i) => `<div class="step"><div class="stepbox">${strokeImage(c.hanzi, i + 1, { size: 110 })}</div><div class="step-l">${i + 1}</div></div>`).join('')}</div>`;
    const play = () => state.writer.animateCharacter();
    const build = slow => {
      const holder = $('#board', box);
      if (state.writer) state.writer.cancelQuiz();
      holder.innerHTML = '';
      state.writer = makeWriter(holder, c, slow
        ? { showOutline: true, strokeAnimationSpeed: 0.5, delayBetweenStrokes: 700 } : { showOutline: true });
      play();
    };
    $('#play', box).addEventListener('click', play);
    $('#slow', box).addEventListener('change', e => build(e.target.checked));
    $('#goDraw', box).addEventListener('click', () => { state.mode = 'draw'; render(); });
    build(false);
  }

  function renderDraw(c, n) {
    state.mistakes = 0;
    $('#m-body', box).innerHTML = `
      <div class="w-top">
        <div class="board" id="board"></div>
        <div class="w-side">
          <p class="m-sub">Draw each stroke in the correct order and direction with your mouse, finger or pen. The app checks every stroke.</p>
          <div id="status" class="w-status">Stroke 1 of ${n}</div>
          <div class="m-sub" id="mist">Mistakes: 0</div>
          <label class="m-sub"><input type="checkbox" id="outline" ${state.outline ? 'checked' : ''}> Show faint guide outline</label>
          <div class="row"><button class="btn" id="restart">↻ Restart</button><button class="btn" id="peek">💡 Show me</button></div>
          <div class="m-sub">A hint appears automatically after 3 misses on one stroke.</div>
        </div></div><div id="done"></div>`;
    startQuiz(c, n);
    $('#outline', box).addEventListener('change', e => {
      state.outline = e.target.checked;
      e.target.checked ? state.writer.showOutline() : state.writer.hideOutline();
    });
    $('#restart', box).addEventListener('click', () => renderDraw(c, n));
    $('#peek', box).addEventListener('click', () => {
      const w = state.writer; w.cancelQuiz();
      w.showCharacter(); w.animateCharacter({ onComplete: () => setTimeout(() => renderDraw(c, n), 400) });
      $('#status', box).textContent = 'Watch…';
    });
  }

  function startQuiz(c, n) {
    const holder = $('#board', box);
    holder.innerHTML = '';
    const w = makeWriter(holder, c, { showOutline: state.outline, showCharacter: false });
    state.writer = w;
    w.quiz({
      showHintAfterMisses: 3, leniency: 1.2,
      onCorrectStroke: d => { $('#status', box).textContent = d.strokesRemaining ? `✓ Stroke ${d.strokeNum + 1} done · ${d.strokesRemaining} to go` : 'Finishing…'; },
      onMistake: () => { state.mistakes++; $('#mist', box).textContent = `Mistakes: ${state.mistakes}`; $('#status', box).textContent = 'Not quite — try that stroke again'; },
      onComplete: d => {
        const total = d.totalMistakes;
        store.writes = store.writes || {};
        const prev = store.writes[c.id] || { count: 0, best: null };
        store.writes[c.id] = { done: true, count: prev.count + 1, best: prev.best === null ? total : Math.min(prev.best, total) };
        save();
        $('#status', box).textContent = `🎉 Complete! ${total} mistake${total === 1 ? '' : 's'}`;
        const last = state.index === state.ids.length - 1;
        $('#done', box).innerHTML = `<div class="fb ok"><div class="msg">${total === 0 ? 'Perfect! ✓' : 'Well done ✓'}</div>
          <span class="spacer"></span><button class="btn" id="again">Draw again</button>
          ${last ? '' : '<button class="btn primary" id="nextc">Next character →</button>'}</div>`;
        $('#again', box).addEventListener('click', () => renderDraw(c, n));
        const nx = $('#nextc', box); if (nx) nx.addEventListener('click', () => go(1));
      },
    });
  }

  keyHandler = e => {
    if (e.key === 'Escape') closeWriter();
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'ArrowRight') go(1);
  };
  render();
}

function closeWriter() {
  if (!writerModal) return;
  const { el, state, savedKeys } = writerModal;
  if (state.writer) { try { state.writer.cancelQuiz(); } catch (e) { /* not in quiz */ } }
  el.remove();
  document.body.classList.remove('noscroll');
  keyHandler = savedKeys;
  writerModal = null;
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-write]');
  if (!b) return;
  const ids = b.dataset.write.split(',').map(Number);
  openWriter(ids, 0, b.dataset.mode || 'watch');
});
window.addEventListener('hashchange', closeWriter);
