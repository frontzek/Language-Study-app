'use strict';

// Curated translations avoid generating unnatural sentences from random characters.
const PHRASES = [
  ['我 也 去', 'I am going too.', 'wǒ yě qù'],
  ['你 来', 'You come.', 'nǐ lái'],
  ['他 回 来', 'He comes back.', 'tā huí lái'],
  ['她 也 来', 'She comes too.', 'tā yě lái'],
  ['我 要 去', 'I want to go.', 'wǒ yào qù'],
  ['你 们 都 来', 'All of you come.', 'nǐ men dōu lái'],
  ['这 些 人', 'These people', 'zhè xiē rén'],
  ['那 些 人', 'Those people', 'nà xiē rén'],
  ['我 的', 'Mine', 'wǒ de'],
  ['你 的', 'Yours', 'nǐ de'],
  ['他 的', 'His', 'tā de'],
  ['我 和 你', 'You and I', 'wǒ hé nǐ'],
  ['一 年', 'One year', 'yì nián'],
  ['三 天', 'Three days', 'sān tiān'],
  ['五 月', 'May', 'wǔ yuè'],
  ['我 不 去', 'I am not going.', 'wǒ bú qù'],
  ['我 没 有', 'I do not have any.', 'wǒ méi yǒu'],
  ['我 也 是', 'I am too.', 'wǒ yě shì'],
  ['你 很 高', 'You are tall.', 'nǐ hěn gāo'],
  ['他 很 高', 'He is tall.', 'tā hěn gāo'],
  ['人 很 多', 'There are many people.', 'rén hěn duō'],
  ['我 看 见 你 了', 'I saw you.', 'wǒ kàn jiàn nǐ le'],
  ['我 想 回 去', 'I want to go back.', 'wǒ xiǎng huí qù'],
  ['我 不 知 道', 'I do not know.', 'wǒ bù zhī dào'],
  ['再 见', 'Goodbye', 'zài jiàn'],
  ['你 好', 'Hello', 'ní hǎo'],
  ['我 很 好', 'I am well.', 'wǒ hěn hǎo'],
  ['我 爱 你', 'I love you.', 'wǒ ài nǐ'],
  ['我 想 喝 水', 'I want to drink water.', 'wǒ xiǎng hē shuǐ'],
  ['我 在 家', 'I am at home.', 'wǒ zài jiā'],
  ['我 们 回 家 吧', 'Let us go home.', 'wǒ men huí jiā ba'],
  ['我 是 学 生', 'I am a student.', 'wǒ shì xué sheng'],
  ['她 是 老 师', 'She is a teacher.', 'tā shì lǎo shī'],
  ['今 天 很 冷', 'It is cold today.', 'jīn tiān hěn lěng'],
  ['明 天 见', 'See you tomorrow.', 'míng tiān jiàn'],
  ['我 喜 欢 学 中 文', 'I like learning Chinese.', 'wǒ xǐ huan xué zhōng wén'],
  ['我 们 一 起 去', 'Let us go together.', 'wǒ men yì qǐ qù'],
  ['我 看 了 看', 'I took a look.', 'wǒ kàn le kàn'],
].map(([text, meaning, pinyin]) => {
  const tokens = text.split(' ');
  const ids = [...new Set(tokens.map(h => CHARS.find(c => c.hanzi === h)?.id))];
  if (ids.includes(undefined)) throw new Error(`Unknown character in phrase: ${text}`);
  return { id: tokens.join(''), tokens, ids, meaning, pinyin };
});

function availablePhrases(currentIds = []) {
  return PHRASES.filter(p => p.ids.every(i => currentIds.includes(i) || isLearned(i)) &&
    (!currentIds.length || p.ids.some(i => currentIds.includes(i))));
}

function phraseQuestion(p) {
  return {
    charIds: p.ids, phraseId: p.id,
    mount(el, answer) {
      const tiles = shuffle(p.tokens.map((text, id) => ({ text, id })));
      const chosen = [];
      let answered = false;
      el.innerHTML = `<div class="q-label">Build the Chinese phrase</div>
        <div class="q-prompt">${esc(p.meaning)}</div>
        <p class="hint">Choose characters in order. Click a chosen character to put it back.</p>
        <div class="phrase-answer row" id="phrase-answer" aria-label="Your phrase"></div>
        <div class="row phrase-tiles">${tiles.map(t => `<button class="btn hz phrase-tile" data-tile="${t.id}" aria-label="Choose ${t.text}">${t.text}</button>`).join('')}</div>
        <div class="row"><button class="btn" id="phrase-clear" type="button">Clear</button><button class="btn primary" id="phrase-check" type="button" disabled>Check</button></div><div id="fb"></div>`;
      const draw = () => {
        $('#phrase-answer', el).innerHTML = chosen.map(id => `<button class="btn hz phrase-tile" data-chosen="${id}" aria-label="Remove ${p.tokens[id]}">${p.tokens[id]}</button>`).join('');
        $$('[data-tile]', el).forEach(b => { b.disabled = chosen.includes(+b.dataset.tile); });
        $('#phrase-check', el).disabled = chosen.length !== p.tokens.length;
        $$('[data-chosen]', el).forEach(b => b.addEventListener('click', () => {
          if (answered) return;
          chosen.splice(chosen.indexOf(+b.dataset.chosen), 1); draw();
        }));
      };
      $$('[data-tile]', el).forEach(b => b.addEventListener('click', () => {
        if (answered) return;
        chosen.push(+b.dataset.tile); draw();
      }));
      $('#phrase-clear', el).addEventListener('click', () => { if (!answered) { chosen.length = 0; draw(); } });
      $('#phrase-check', el).addEventListener('click', () => {
        if (answered || chosen.length !== p.tokens.length) return;
        answered = true;
        const ok = chosen.map(i => p.tokens[i]).join('') === p.id;
        $$('button', el).forEach(b => { b.disabled = true; });
        $('#fb', el).innerHTML = feedback(ok, [], `${p.id} · ${esc(p.pinyin)} · ${esc(p.meaning)}`) +
          `<button class="btn" data-speak="${p.id}">Listen to phrase</button>`;
        answer(ok);
      });
    },
    pressKey() {},
  };
}

function phraseQuestions(currentIds = [], n = 3) {
  const pool = shuffle(availablePhrases(currentIds));
  pool.sort((a, b) => (store.phrases[a.id]?.ok || 0) - (store.phrases[b.id]?.ok || 0));
  return pool.slice(0, n).map(phraseQuestion);
}
