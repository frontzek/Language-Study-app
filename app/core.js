'use strict';
/* ---------- tiny helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $('#app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sample = (a, n) => shuffle(a).slice(0, n);
const rnd = a => a[Math.floor(Math.random() * a.length)];
const DAY = 864e5;

/* ---------- tones & pinyin ---------- */
const TONE_LABEL = { 1: 'flat', 2: 'rising', 3: 'dip', 4: 'falling', 5: 'neutral' };
const TONE_NAME = { 1: 'Tone 1 · high & flat', 2: 'Tone 2 · rising', 3: 'Tone 3 · dip (low)', 4: 'Tone 4 · falling', 5: 'Neutral tone · light & short' };
const TONE_PATH = { 1: 'M4 6 H36', 2: 'M4 22 L36 6', 3: 'M4 10 L14 24 L36 6', 4: 'M4 6 L36 24', 5: '' };
const toneSvg = t => `<svg viewBox="0 0 40 30" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${t === 5 ? '<circle cx="20" cy="15" r="3.5" fill="currentColor" stroke="none"/>' : `<path d="${TONE_PATH[t]}"/>`}</svg>`;
const MARKS = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', 'ü': 'ǖǘǚǜ' };

function splitPinyin(p) {
  let tone = 5, base = '';
  for (const ch of p.normalize('NFC').toLowerCase()) {
    let hit = false;
    for (const [v, ms] of Object.entries(MARKS)) {
      const i = ms.indexOf(ch);
      if (i >= 0) { base += v; tone = i + 1; hit = true; break; }
    }
    if (!hit) base += ch;
  }
  return { base, tone };
}

function addTone(base, tone) {
  if (tone === 5) return base;
  let pos = base.indexOf('a');
  if (pos < 0) pos = base.indexOf('e');
  if (pos < 0 && base.includes('ou')) pos = base.indexOf('o');
  if (pos < 0) for (let k = base.length - 1; k >= 0; k--) if ('iouü'.includes(base[k])) { pos = k; break; }
  if (pos < 0) return base;
  return base.slice(0, pos) + MARKS[base[pos]][tone - 1] + base.slice(pos + 1);
}

// "ni3", "nǐ", "ni", "nu:3", "nv3" -> {base, tone|null}
function parseTyped(s) {
  s = s.trim().toLowerCase().replace(/u:/g, 'ü').replace(/v/g, 'ü');
  const m = s.match(/^([a-zü]+)([0-5])$/);
  if (m) return { base: m[1], tone: m[2] === '0' ? 5 : +m[2] };
  if (/^[a-zü]+$/.test(s)) return { base: s, tone: null };
  return splitPinyin(s);
}

CHARS.forEach(c => { c.base = splitPinyin(c.pinyin).base; c.unit = SECTIONS[c.section - 1].unit; });
const ALL_IDS = CHARS.map(c => c.id);
const UNIT_IDS = {};
SECTIONS.forEach(s => (UNIT_IDS[s.unit] = UNIT_IDS[s.unit] || []).push(...s.chars));
const UNIT_COUNT = Math.max(...SECTIONS.map(s => s.unit));

const pyHTML = c => `<span class="py t${c.tone}">${esc(c.pinyin)}</span>`;
const infoHTML = c => `<span class="hz">${c.hanzi}</span> ${pyHTML(c)} <span class="mn">${esc(c.meaning)}</span>`;

/* ---------- speech ---------- */
let zhVoice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const v = speechSynthesis.getVoices();
  zhVoice = v.find(x => /zh[-_]CN/i.test(x.lang)) || v.find(x => /^zh/i.test(x.lang)) || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener('voiceschanged', pickVoice); }
const hasVoice = () => !!zhVoice;
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-CN'; u.rate = 0.8;
  if (zhVoice) u.voice = zhVoice;
  speechSynthesis.speak(u);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-speak]');
  if (b) speak(b.dataset.speak);
});

/* ---------- progress store ---------- */
const KEY = 'hanziStudy.v1';
const PROFILE_KEY = 'hanziStudy.profiles.v1';
const BOX_DAYS = [0, 1, 3, 7, 14, 30];
const blank = () => ({ sections: {}, reviews: {}, chars: {}, settings: {}, phrases: {} });
function storageError(error) {
  console.error('Unable to access saved study progress.', error);
  let notice = $('#storage-error');
  if (!notice) {
    notice = document.createElement('p');
    notice.id = 'storage-error'; notice.className = 'storage-error'; notice.setAttribute('role', 'alert');
    document.body.prepend(notice);
  }
  notice.textContent = 'Progress could not be loaded or saved. Check browser storage permissions and available space. Do not close this page until saving works.';
}
let profiles;
try {
  const saved = localStorage.getItem(PROFILE_KEY);
  profiles = saved ? JSON.parse(saved) : { activeId: null, users: [] };
  if (!profiles || !Array.isArray(profiles.users) ||
      profiles.users.some(u => !u || typeof u.id !== 'string' || typeof u.name !== 'string' || !u.progress) ||
      (profiles.activeId !== null && !profiles.users.some(u => u.id === profiles.activeId))) {
    throw new Error('Invalid saved profiles');
  }
  if (!saved) {
    const legacy = localStorage.getItem(KEY);
    if (legacy) {
      profiles.users.push({ id: 'legacy', name: 'Existing learner', progress: Object.assign(blank(), JSON.parse(legacy)) });
      profiles.activeId = 'legacy';
    }
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profiles));
  }
} catch (error) {
  storageError(error);
  throw error;
}
const activeUser = () => profiles.users.find(u => u.id === profiles.activeId);
profiles.users.forEach(u => { u.progress = Object.assign(blank(), u.progress); });
let store = activeUser()?.progress || blank();
function save() {
  if (activeUser()) activeUser().progress = store;
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profiles));
    $('#storage-error')?.remove();
    return true;
  } catch (error) { storageError(error); return false; }
}

// Leitner boxes: miss -> box 0 (due now); hit -> next box, longer interval
function gradeChar(id, ok) {
  const s = store.chars[id] || (store.chars[id] = { box: 0, due: 0, ok: 0, bad: 0 });
  if (ok) { s.ok++; s.box = Math.min(5, s.box + 1); } else { s.bad++; s.box = 0; }
  s.due = Date.now() + BOX_DAYS[s.box] * DAY;
  save();
}
const isSeen = id => { const s = store.chars[id]; return !!s && s.ok + s.bad > 0; };
const isMastered = id => (store.chars[id]?.box || 0) >= 3;
const isDue = id => isSeen(id) && store.chars[id].due <= Date.now();
const sectionDone = id => !!store.sections[id]?.done;
const isLearned = id => (store.chars[id]?.ok || 0) > 0 || sectionDone(CHARS[id].section);
function priorReviewIds(exclude = [], n = 5) {
  const pool = ALL_IDS.filter(i => !exclude.includes(i) && (isSeen(i) || isLearned(i)));
  const due = shuffle(pool.filter(isDue));
  return [...due, ...shuffle(pool.filter(i => !isDue(i)))].slice(0, n);
}

let keyHandler = null;
document.addEventListener('keydown', e => { if (keyHandler && !e.target.closest('.character-aid')) keyHandler(e); });
