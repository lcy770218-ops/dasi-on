const test = require('node:test');
const assert = require('node:assert');
const { searchCerts, LIST, COMMON } = require('../public/certs.js');

test('자격증 찾기: 급수까지 정확히 말하면 바로 넣는다', () => {
  assert.deepStrictEqual(searchCerts('사회복지사 2급이요').add, ['사회복지사 2급']);
  assert.deepStrictEqual(searchCerts('컴활 이급 있어요').add, ['컴퓨터활용능력 2급']);
  assert.deepStrictEqual(searchCerts('일종 보통 면허랑 요양보호사 있어요').add, ['운전면허 1종 보통', '요양보호사']);
  assert.deepStrictEqual(searchCerts('지게차 운전').add, ['지게차운전기능사']); // '운전'만으로 운전면허를 넣지 않는다
});

test('자격증 찾기: 한식 "2급"처럼 없는 급수는 후보와 안내로', () => {
  const r = searchCerts('한숙조리사 자격증2급을 한식 자격증있어. 2급이야');
  assert.deepStrictEqual(r.add, []);
  assert.deepStrictEqual(r.cands.map(c => c.v), ['한식조리기능사', '한식조리산업기사']);
  assert.match(r.notes.join(' '), /급수.*없고 기능사/);
  assert.match(searchCerts('요양보호사 2급').notes[0], /급수 구분이 없/);
});

test('자격증 찾기: 급수를 모르면 급수별 후보 + 급수 모름', () => {
  const r = searchCerts('사회복지사 있어요');
  assert.deepStrictEqual(r.cands.map(c => c.v), ['사회복지사 1급', '사회복지사 2급', '사회복지사 3급', '사회복지사']);
  assert.strictEqual(r.cands[3].sub, '급수 모름');
  assert.ok(searchCerts('운전면허 있어요').cands.some(c => c.v === '운전면허 2종 보통'));
});

test('자격증 찾기: 없음, 목록에 없는 자격증, 자주 있는 목록', () => {
  assert.strictEqual(searchCerts('없어요').none, true);
  assert.deepStrictEqual(searchCerts('미싱 자격증 있어요').cands.map(c => c.v), ['미싱']);
  for (const n of COMMON) assert.ok(LIST.some(it => it.n === n), n);
});
