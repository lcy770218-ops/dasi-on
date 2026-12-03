'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createPolisher, ruleBased } = require('../lib/polish');

test('규칙 기반 다듬기: 군말·숫자·말끝 정리, 없는 사실은 안 만듦', () => {
  assert.equal(ruleBased('어 저는 그 시내버스 운전을 삼십 년 했어요. 음 무사고로 표창을 받았어요'), '시내버스 운전 30년 · 무사고 표창 수상');
  assert.equal(ruleBased('초등학교 교사로 서른다섯 해 일했어요 그리고 독서 지도도 했어요'), '초등학교 교사 35년 · 독서 지도');
  assert.equal(ruleBased('음 그러니까 식당에서 조리를 이십 년 정도 했고요, 한식 조리사 자격증이 있어요'), '식당에서 조리 20년 · 한식 조리사 자격증 보유');
  assert.equal(ruleBased(''), '');
});

test('AI 다듬기: 요청 형식(모델·effort·fallbacks)과 결과', async () => {
  let sent;
  const client = { beta: { messages: { create: async (p) => { sent = p; return { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '시내버스 운전 30년 · 무사고 표창 수상' }] }; } } } };
  const p = createPolisher({ client });
  const r = await p.polish('시내버스 운전을 삼십 년 했어요');
  assert.deepEqual(r, { text: '시내버스 운전 30년 · 무사고 표창 수상', method: 'ai' });
  assert.equal(sent.model, 'claude-opus-5-5');
  assert.equal(sent.output_config.effort, 'medium');
  assert.match(sent.system, /오타/);
  assert.equal(sent.fallbacks, 'default');
  assert.deepEqual(sent.betas, ['server-side-fallback-2026-07-01']);
  assert.equal(sent.thinking, undefined); // Opus 5.5 는 thinking 을 끌 수 없으므로 보내지 않음
});

test('AI 가 거절하거나 오류가 나면 규칙 기반으로 대신', async () => {
  const refuse = { beta: { messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } } };
  assert.equal((await createPolisher({ client: refuse }).polish('전기 수리 일을 이십오년 했습니다')).method, 'rule');
  const boom = { beta: { messages: { create: async () => { throw new Error('network'); } } } };
  const r = await createPolisher({ client: boom }).polish('전기 수리 일을 이십오년 했습니다');
  assert.deepEqual(r, { text: '전기 수리 일 25년', method: 'rule' });
});

test('키가 없으면 규칙 기반 모드', () => {
  assert.equal(createPolisher({}).mode, 'rule');
});
