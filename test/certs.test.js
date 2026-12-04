const test = require('node:test');
const assert = require('node:assert');
const { searchCerts, ALL, COMMON } = require('../public/certs.js');

test('자격증 찾기: 급수까지 정확히 말하면 바로 넣는다', () => {
  assert.deepStrictEqual(searchCerts('사회복지사 2급이요').add, ['사회복지사 2급']);
  assert.deepStrictEqual(searchCerts('컴활 이급 있어요').add, ['컴퓨터활용능력 2급']);
  assert.deepStrictEqual(searchCerts('일종 보통 면허랑 요양보호사 있어요').add, ['운전면허 1종 보통', '요양보호사']);
  assert.deepStrictEqual(searchCerts('지게차 운전').add, ['지게차운전기능사']); // '운전'만으로 운전면허를 넣지 않는다
});

test('자격증 찾기: 한식 "2급"처럼 없는 급수는 후보와 안내로', () => {
  const r = searchCerts('한숙조리사 자격증2급을 한식 자격증있어. 2급이야');
  assert.deepStrictEqual(r.add, []);
  assert.deepStrictEqual(r.cands.slice(0, 2).map(c => c.v), ['한식조리기능사', '한식조리산업기사']); // 가까운 순서
  assert.match(r.notes.join(' '), /한식조리 자격은 '급수'가 없고 기능사·산업기사로 나뉘어요/);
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
  assert.deepStrictEqual(searchCerts('도시락 자격증 있어요').cands.map(c => c.v), ['도시락']);
  assert.strictEqual(searchCerts('미싱 자격증 있어요').cands[0].v, '양장기능사');
  for (const n of COMMON) assert.ok(ALL.includes(n), n);
  assert.ok(ALL.length > 250);
});

test('자격증 찾기: 잘못 알아들은 이름도 비슷한 자격증을 앞에', () => {
  assert.strictEqual(searchCerts('한숙조리사').cands[0].v, '한식조리기능사');
  assert.deepStrictEqual(searchCerts('요양보호서').add, ['요양보호사']);
  assert.deepStrictEqual(searchCerts('사회복지서 이급').add, ['사회복지사 2급']);
});

test('자격증 찾기: 국가기술자격 종목 이름 (한국산업인력공단 목록)', () => {
  assert.deepStrictEqual(searchCerts('피복아크용접기능사').add, ['피복아크용접기능사']);
  assert.deepStrictEqual(searchCerts('지게차 운전 기능사랑 굴삭기').add.sort(), ['굴착기운전기능사', '지게차운전기능사']); // '운전기능사' 안의 '전기'는 아님
  assert.deepStrictEqual(searchCerts('전기 자격증 있어요').cands.map(c => c.v), ['전기기능사', '전기산업기사', '전기기사', '전기기능장']);
  assert.deepStrictEqual(searchCerts('버스운전자격').add, ['버스운전자격']); // '운전자격' 안의 '전자'는 아님
  assert.deepStrictEqual(searchCerts('직업상담사 2급').add, ['직업상담사 2급']);
  assert.deepStrictEqual(searchCerts('떡 만드는 자격증').add, ['떡제조기능사']);
});
