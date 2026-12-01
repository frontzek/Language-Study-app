'use strict';
// Validates data_src/illustrations/part-NN.json and builds app/illustration-data.js.
//   node data_src/build_illustrations.cjs                 build everything (all 1000 required)
//   node data_src/build_illustrations.cjs --check <file>  validate one part file only
//   node data_src/build_illustrations.cjs --split         write todo-NN.json work packets
//   node data_src/build_illustrations.cjs --sheet <file>  write an HTML contact sheet next to the part file
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const dir = path.join(__dirname, 'illustrations');
const load = f => vm.runInNewContext(fs.readFileSync(path.join(root, 'app', f), 'utf8') + '; ' + (f === 'data.js' ? 'CHARS' : 'CHARACTER_GUIDES'));
const CHARS = load('data.js');
const GUIDES = load('guide-data.js');

const TAGS = new Set(['g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon']);
const ATTRS = new Set(['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'points',
  'transform', 'class', 'fill', 'stroke', 'stroke-width', 'opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'fill-rule']);
const CLASSES = new Set(['f', 'soft', 'acc', 'accf', 'dash']);
const COLOR = /^(none|currentColor|#[0-9a-fA-F]{3,6})$/;
const NUM = /^-?\d+(\.\d+)?$/;

function validateSvg(svg) {
  const errors = [];
  if (typeof svg !== 'string' || !svg.trim()) return ['empty svg'];
  if (svg.length > 3000) errors.push('svg longer than 3000 characters');
  if (svg.includes('"')) errors.push('use single quotes for attributes');
  const stack = [];
  let elements = 0, pos = 0;
  const re = /<(\/?)([a-zA-Z]+)([^<>]*?)(\/?)>/g;
  let m;
  while ((m = re.exec(svg))) {
    if (svg.slice(pos, m.index).trim()) errors.push('text outside tags');
    pos = re.lastIndex;
    const [, close, tag, attrText, selfClose] = m;
    if (!TAGS.has(tag)) { errors.push(`tag <${tag}> not allowed`); continue; }
    if (close) {
      if (stack.pop() !== tag) errors.push(`unbalanced </${tag}>`);
      continue;
    }
    elements++;
    const rest = attrText.replace(/([a-zA-Z][\w-]*)\s*=\s*'([^']*)'/g, (_, name, value) => {
      if (!ATTRS.has(name)) errors.push(`attribute ${name} not allowed`);
      else if (name === 'class' && !value.split(/\s+/).every(v => CLASSES.has(v))) errors.push(`class "${value}" not allowed`);
      else if ((name === 'fill' || name === 'stroke') && !COLOR.test(value)) errors.push(`${name}="${value}" not allowed`);
      else if (name === 'd' && !/^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s-]+$/.test(value)) errors.push('invalid path data');
      else if (name === 'transform' && !/^((translate|scale|rotate)\([-\d.,\s]+\)\s*)+$/.test(value)) errors.push('invalid transform');
      else if (['cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'stroke-width', 'opacity'].includes(name) && !NUM.test(value)) errors.push(`${name}="${value}" is not a number`);
      return '';
    });
    if (rest.trim()) errors.push(`cannot parse attributes: ${rest.trim()}`);
    if (!selfClose) stack.push(tag);
  }
  if (svg.slice(pos).trim()) errors.push('text outside tags');
  if (stack.length) errors.push('unclosed tags');
  if (elements < 3) errors.push('too simple (fewer than 3 elements)');
  if (elements > 60) errors.push('too many elements (more than 60)');
  return errors;
}

function readPart(file) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const problems = [];
  const known = new Set(CHARS.map(c => c.hanzi));
  for (const [hanzi, item] of Object.entries(data)) {
    if (!known.has(hanzi)) problems.push(`${hanzi}: not one of the 1000 characters`);
    if (!item || typeof item.caption !== 'string' || item.caption.trim().length < 12 || item.caption.length > 130) problems.push(`${hanzi}: caption must be 12-130 characters describing the picture`);
    if (item) for (const e of validateSvg(item.svg)) problems.push(`${hanzi}: ${e}`);
  }
  return { data, problems };
}

function checkDuplicates(all) {
  const problems = [], seen = new Map();
  for (const [hanzi, item] of Object.entries(all)) {
    const key = item.svg.replace(/\s+/g, ' ').trim();
    if (seen.has(key)) problems.push(`${hanzi}: identical drawing to ${seen.get(key)}`);
    else seen.set(key, hanzi);
  }
  return problems;
}

const arg = process.argv[2];
if (arg === '--split') {
  fs.mkdirSync(dir, { recursive: true });
  for (let part = 0; part < 10; part++) {
    const items = CHARS.slice(part * 100, part * 100 + 100).map(c => ({
      hanzi: c.hanzi, pinyin: c.pinyin, meaning: c.meaning, dictionary: GUIDES[c.hanzi].definition, theme: c.theme, shape: GUIDES[c.hanzi].decomposition,
    }));
    fs.writeFileSync(path.join(dir, `todo-${String(part + 1).padStart(2, '0')}.json`), JSON.stringify(items, null, 1));
  }
  console.log('Wrote 10 work packets');
} else if (arg === '--check') {
  const { data, problems } = readPart(path.resolve(process.argv[3]));
  problems.push(...checkDuplicates(data));
  const todo = process.argv[3].replace(/part-(\d+)\.json$/, 'todo-$1.json');
  if (fs.existsSync(todo)) {
    const wanted = JSON.parse(fs.readFileSync(todo, 'utf8')).map(x => x.hanzi);
    for (const h of wanted) if (!data[h]) problems.push(`${h}: missing`);
  }
  console.log(`${Object.keys(data).length} illustrations, ${problems.length} problems`);
  problems.slice(0, 60).forEach(p => console.log(' - ' + p));
  process.exit(problems.length ? 1 : 0);
} else if (arg === '--sheet') {
  const file = path.resolve(process.argv[3]);
  const { data } = readPart(file);
  const cells = Object.entries(data).map(([h, it]) => {
    const c = CHARS.find(x => x.hanzi === h);
    return `<div class=c><div class=h>${h} <small>${c.pinyin}</small></div><svg viewBox='0 0 160 110' fill='none' stroke='#d6336c' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'>${it.svg}</svg><div class=m>${c.meaning}</div><div class=p>${it.caption}</div></div>`;
  }).join('');
  const out = file.replace(/\.json$/, '.html');
  fs.writeFileSync(out, `<!doctype html><meta charset=utf-8><style>body{font:13px system-ui;margin:8px;display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.c{border:1px solid #ccc;padding:6px;border-radius:8px}.h{font:700 22px sans-serif}small{font:12px system-ui}svg{width:100%;background:#f6f7fb;border-radius:6px}.m{font-weight:600}.p{color:#666;font-size:11px}.f,.accf{fill:#d6336c}.soft{fill:#d6336c;opacity:.25}.acc{stroke:#1c7ed6}.dash{stroke-dasharray:6 5}</style>${cells}`);
  console.log(out);
} else {
  const all = {}, problems = [];
  for (const file of fs.readdirSync(dir).filter(f => /^part-\d+\.json$/.test(f)).sort()) {
    const part = readPart(path.join(dir, file));
    problems.push(...part.problems.map(p => `${file}: ${p}`));
    for (const [h, item] of Object.entries(part.data)) {
      if (all[h]) problems.push(`${h}: defined in more than one part`);
      all[h] = item;
    }
  }
  for (const c of CHARS) if (!all[c.hanzi]) problems.push(`${c.hanzi}: missing illustration`);
  problems.push(...checkDuplicates(all));
  if (problems.length) {
    console.log(`${problems.length} problems`);
    problems.slice(0, 80).forEach(p => console.log(' - ' + p));
    process.exit(1);
  }
  const ordered = Object.fromEntries(CHARS.map(c => [c.hanzi, { caption: all[c.hanzi].caption, svg: all[c.hanzi].svg.replace(/\s+/g, ' ').trim() }]));
  fs.writeFileSync(path.join(root, 'app', 'illustration-data.js'),
    '// Generated by data_src/build_illustrations.cjs from data_src/illustrations/part-*.json; do not edit.\n' +
    '// One original illustration per character, created for this app.\n' +
    `const ILLUSTRATIONS = ${JSON.stringify(ordered, null, 1)};\n`);
  console.log(`Built ${Object.keys(ordered).length} illustrations`);
}
