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
  assert.equal(r.text, '시내버스 운전 30년 · 무사고 표창 수상'); assert.equal(r.method, 'ai');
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
  assert.equal(r.text, '전기 수리 일 25년'); assert.equal(r.method, 'rule');
});

test('키가 없으면 규칙 기반 모드', () => {
  assert.equal(createPolisher({}).mode, 'rule');
});

test('무료 교정: 오타·음성 인식 오류를 사전·자모 비교로 고치고, 정상 낱말은 건드리지 않음', () => {
  const { freePolish } = require('../lib/polish');
  const { correct } = require('../lib/korean');
  const r = freePolish('어 저는 그 시내뻐스 운전을 삼십년 했구요 음 무사고로 표장도 바닷어요 그리고 정비 자격쯩도 있어요');
  assert.equal(r.text, '시내버스 운전 30년 · 무사고 표창 수상 · 정비 자격증 보유');
  assert.ok(r.fixes.some(f => f.from === '시내뻐스' && f.to === '시내버스'));
  assert.equal(freePolish('식당 주방에서 이십년 일했고 한식조리사 자격쯩 잇습니다 김치 담그는거 잘해요').text, '식당 주방 20년 · 한식조리사 자격증 보유 · 김치 담그기 능숙');
  assert.equal(freePolish('초등 학교 선생님으로 서른 다섯해 있었고 퇴직하고 도서관에서 독서지도 봉사 하고있어요').text, '초등학교 교사 35년 · 퇴직 후 도서관에서 독서지도 봉사 중');
  assert.equal(freePolish('택시 운정을 이십년 햇어요').text, '택시 운전 20년');
  for (const ok of ['저는 가게를 했어요', '사과 농사를 지었어요', '시장에서 장사를 했어요', '교수로 일했어요', '버스 기사']) assert.deepEqual(correct(ok).fixes, [], ok);
});

test('내 컴퓨터 AI(Ollama): 성공하면 local-ai, 꺼져 있으면 무료 교정으로', async () => {
  let body;
  const okFetch = async (url, init) => { body = JSON.parse(init.body); return { ok: true, json: async () => ({ message: { content: '시내버스 운전 30년 · 무사고 표창 수상' } }) }; };
  const r = await createPolisher({ ollamaUrl: 'http://localhost:11434', fetchImpl: okFetch }).polish('시내뻐스 운전을 삼십년 했어요');
  assert.equal(r.method, 'local-ai');
  assert.equal(body.model, 'exaone3.5:7.8b');
  assert.match(body.messages[1].content, /시내버스/); // 사전 교정을 먼저 거친 문장을 보냄
  const down = async () => { throw new Error('ECONNREFUSED'); };
  assert.equal((await createPolisher({ ollamaUrl: 'http://localhost:11434', fetchImpl: down }).polish('택시 운정을 이십년 햇어요')).text, '택시 운전 20년');
});

test('Gemini: 요청 형식, 생각 부분 제외, 429면 다음 모델, 키 오류면 무료 교정', async () => {
  const calls = [];
  const okFetch = async (url, init) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '생각 중', thought: true }, { text: '시내버스 운전 30년 · 무사고 표창 수상' }] } }] }) };
  };
  const r = await createPolisher({ geminiKey: 'g-key', fetchImpl: okFetch }).polish('시내뻐스 운전을 삼십년 했어요');
  assert.equal(r.text, '시내버스 운전 30년 · 무사고 표창 수상');
  assert.equal(r.method, 'gemini');
  assert.match(calls[0].url, /models\/gemini-flash-lite-latest:generateContent$/);
  assert.equal(calls[0].headers['x-goog-api-key'], 'g-key');
  assert.match(calls[0].body.systemInstruction.parts[0].text, /오타/);
  assert.equal(calls[0].body.contents[0].parts[0].text, '시내뻐스 운전을 삼십년 했어요'); // 경력 문장만 보냄

  // 첫 모델 429 → Flash-Lite 로
  const used = [];
  const limited = async (url) => {
    used.push(url);
    if (url.includes('gemini-flash-lite-latest')) return { ok: false, status: 429, json: async () => ({ error: { message: 'quota' } }) };
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '택시 운전 20년' }] } }] }) };
  };
  const r2 = await createPolisher({ geminiKey: 'k', fetchImpl: limited }).polish('택시 운정을 이십년 햇어요');
  assert.equal(r2.engine, 'gemini-flash-latest');
  assert.equal(used.length, 2);

  // 키 오류 → 다른 모델 시도 없이 무료 교정
  let n = 0;
  const badKey = async () => { n++; return { ok: false, status: 400, json: async () => ({ error: { message: 'API key not valid' } }) }; };
  const r3 = await createPolisher({ geminiKey: 'bad', fetchImpl: badKey }).polish('택시 운정을 이십년 햇어요');
  assert.equal(r3.method, 'rule'); assert.equal(r3.text, '택시 운전 20년'); assert.equal(n, 1);
});

test('무료 교정: "했고요" 같은 말끝이 남지 않음', () => {
  const { freePolish } = require('../lib/polish');
  assert.ok(!/함요|음요/.test(freePolish('회계 일도 조금 했고요. 표창도 받았고요').text));
});

test('Gemini: 응답 없음(시간 초과)이면 다음 모델로 넘어감', async () => {
  const used = [];
  const f = async (url) => { used.push(url); if (used.length === 1) { const e = new Error('The operation was aborted due to timeout'); e.name = 'TimeoutError'; throw e; }
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '택시 운전 20년' }] } }] }) }; };
  const r = await createPolisher({ geminiKey: 'k', fetchImpl: f }).polish('택시 운정을 이십년 햇어요');
  assert.equal(r.method, 'gemini'); assert.equal(used.length, 2);
});
