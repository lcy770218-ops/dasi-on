'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server');

async function start(extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dasion-'));
  const sent = [];
  const app = createApp(Object.assign({ dataDir: dir, adminToken: 'admin-secret', log: () => {}, yangsan: false,
    sms: { mode: 'dev', send: async (to, text) => { sent.push({ to, text }); return { dev: true }; } } }, extra));
  await app.ready;
  const server = http.createServer(app.handler);
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, p, body, token) => {
    const res = await fetch(base + p, { method, headers: Object.assign({ 'content-type': 'application/json' }, token ? { authorization: 'Bearer ' + token } : {}), body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: res.headers.get('content-type').includes('json') ? await res.json() : await res.text() };
  };
  return { call, sent, dir, close: () => new Promise(r => server.close(r)) };
}

test('일자리 검색은 가입 없이 열린다 (키 없음 → source none)', async () => {
  const s = await start();
  const r = await s.call('GET', '/api/jobs');
  assert.equal(r.status, 200);
  assert.equal(r.body.source, 'none');
  assert.equal(r.body.reason, 'NO_KEY');
  await s.close();
});

test('(문자 방식) 가입 → 경력 등록 → 기관 제안 → 회원이 제안 확인 → 탈퇴', async () => {
  const s = await start({ authMode: 'sms' });
  // 로그인 없이 재능 API 는 막힘
  assert.equal((await s.call('GET', '/api/talents')).status, 401);
  // 잘못된 번호
  assert.equal((await s.call('POST', '/api/auth/request-code', { phone: '02-123-4567' })).status, 400);
  const rc = await s.call('POST', '/api/auth/request-code', { phone: '010-1234-5678' });
  assert.equal(rc.status, 200);
  const code = rc.body.devCode;
  assert.match(code, /^\d{6}$/);
  // 1분 안에 다시 요청하면 거절
  assert.equal((await s.call('POST', '/api/auth/request-code', { phone: '01012345678' })).status, 429);
  // 동의 없으면 가입 불가, 이때 인증번호는 그대로 남는다
  assert.equal((await s.call('POST', '/api/auth/verify', { phone: '01012345678', code, name: '김영수' })).body.error, 'CONSENT_REQUIRED');
  // 틀린 번호
  assert.equal((await s.call('POST', '/api/auth/verify', { phone: '01012345678', code: '000000' === code ? '111111' : '000000', name: '김영수', consent: true })).body.error, 'WRONG_CODE');
  const v = await s.call('POST', '/api/auth/verify', { phone: '01012345678', code, name: '김영수', birthYear: 1958, consent: true });
  assert.equal(v.status, 200);
  assert.equal(v.body.isNew, true);
  assert.equal(v.body.member.phoneMasked, '010-****-5678');
  const token = v.body.token;
  // 같은 인증번호 재사용 불가
  assert.equal((await s.call('POST', '/api/auth/verify', { phone: '01012345678', code, consent: true, name: 'x' })).body.error, 'CODE_EXPIRED');

  const t = await s.call('POST', '/api/talents', { text: '시내버스 운전을 30년 했어요. 무사고 표창을 받았어요.' }, token);
  assert.equal(t.status, 201);
  assert.equal(t.body.talent.field, '운전·배달');
  assert.equal(t.body.talent.note, '경력 30년');

  // 기관: 토큰 없으면 거절, 있으면 이름 가린 목록 (전화번호 없음)
  assert.equal((await s.call('GET', '/api/admin/talents')).status, 401);
  assert.equal((await s.call('GET', '/api/admin/talents', null, 'wrong')).status, 401);
  const list = await s.call('GET', '/api/admin/talents', null, 'admin-secret');
  assert.equal(list.body.talents.length, 1);
  assert.match(list.body.talents[0].who, /^김\*수 · \d0대$/);
  assert.ok(!JSON.stringify(list.body).includes('5678'));

  const of = await s.call('POST', '/api/admin/offers', { talentId: list.body.talents[0].talentId, org: '양산 OO복지관', title: '복지관 차량 운행', schedule: '주 3회 · 오전', pay: '시급 12,000원', contact: '055-000-0000' }, 'admin-secret');
  assert.equal(of.status, 201);
  const mine = await s.call('GET', '/api/offers', null, token);
  assert.equal(mine.body.offers.length, 1);
  assert.equal(mine.body.offers[0].title, '복지관 차량 운행');

  // 비공개로 바꾸면 기관 목록에서 빠진다
  await s.call('PATCH', '/api/me', { share: false }, token);
  assert.equal((await s.call('GET', '/api/admin/talents', null, 'admin-secret')).body.talents.length, 0);

  // 탈퇴하면 모든 정보 삭제, 토큰 무효
  assert.equal((await s.call('DELETE', '/api/me', null, token)).status, 200);
  assert.equal((await s.call('GET', '/api/me', null, token)).status, 401);
  await new Promise(r => setTimeout(r, 500));
  const saved = JSON.parse(fs.readFileSync(path.join(s.dir, 'db.json'), 'utf8'));
  assert.equal(Object.keys(saved.members).length + Object.keys(saved.talents).length + Object.keys(saved.offers).length, 0);
  await s.close();
});

test('정적 파일과 경로 이탈 차단', async () => {
  const s = await start();
  const r = await s.call('GET', '/');
  assert.equal(r.status, 200);
  assert.match(r.body, /다시 ON/);
  assert.notEqual((await s.call('GET', '/..%2fserver.js')).status, 200);
  await s.close();
});

test('(기본) 번호+4자리 비밀번호 가입·로그인, 잠금, 문자 API 꺼짐', async () => {
  const s = await start();
  assert.equal((await s.call('GET', '/api/config')).body.authMode, 'pin');
  assert.equal((await s.call('POST', '/api/auth/request-code', { phone: '01012345678' })).status, 404);
  const base = { name: '이영희', phone: '010-2222-3333', birthYear: 1960, consent: true };
  assert.equal((await s.call('POST', '/api/auth/signup', Object.assign({}, base, { consent: false, pin: '5827' }))).body.error, 'CONSENT_REQUIRED');
  assert.equal((await s.call('POST', '/api/auth/signup', Object.assign({}, base, { pin: '12a4' }))).body.error, 'BAD_PIN');
  assert.equal((await s.call('POST', '/api/auth/signup', Object.assign({}, base, { pin: '1111' }))).body.error, 'WEAK_PIN');
  const su = await s.call('POST', '/api/auth/signup', Object.assign({}, base, { pin: '5827' }));
  assert.equal(su.status, 200);
  assert.ok(su.body.token);
  assert.equal((await s.call('POST', '/api/auth/signup', Object.assign({}, base, { pin: '5827' }))).status, 409);
  // 로그인
  const ok = await s.call('POST', '/api/auth/login', { phone: '01022223333', pin: '5827' });
  assert.equal(ok.status, 200);
  assert.equal((await s.call('GET', '/api/me', null, ok.body.token)).body.member.name, '이영희');
  // 5번 틀리면 잠금, 맞는 비밀번호도 거절
  for (let i = 1; i <= 5; i++) assert.equal((await s.call('POST', '/api/auth/login', { phone: '01022223333', pin: '0000' })).body.error, 'WRONG_LOGIN');
  assert.equal((await s.call('POST', '/api/auth/login', { phone: '01022223333', pin: '5827' })).body.error, 'LOCKED');
  // 비밀번호는 원문으로 저장되지 않는다
  await new Promise(r => setTimeout(r, 500));
  const saved = fs.readFileSync(path.join(s.dir, 'db.json'), 'utf8');
  assert.ok(!saved.includes('"5827"'));
  await s.close();
});

test('기관 토큰으로 공고 업로드 → 누구나 실제 공고로 조회', async () => {
  const s = await start();
  const jobs = [{ id: 'senuri-X1', title: '안전지킴이', cat: 'safe', region: '물금읍', status: '모집중', source: 'senuri' }];
  assert.equal((await s.call('POST', '/api/admin/jobs', { jobs })).status, 401);
  const up = await s.call('POST', '/api/admin/jobs', { updatedAt: '2026-11-27T00:00:00Z', jobs }, 'admin-secret');
  assert.equal(up.body.count, 1);
  const r = await s.call('GET', '/api/jobs');
  assert.equal(r.body.source, 'live');
  assert.equal(r.body.jobs[0].title, '안전지킴이');
  await s.close();
});

test('테스터 2명: 경력 등록 → (가입 없이) 인재 둘러보기 → 가입 후 제안 → 수락 → 번호 공개', async () => {
  const s = await start();
  const seeker = (await s.call('POST', '/api/auth/signup', { name: '김영수', phone: '010-1111-2222', birthYear: 1958, pin: '5827', consent: true })).body.token;
  await s.call('POST', '/api/talents', { text: '시내버스 운전을 30년 했어요.' }, seeker);
  await s.call('POST', '/api/talents', { text: '초등학교 교사 35년, 독서 지도' }, seeker);
  // 가입 없이 둘러보기: 가린 정보만
  const anon = (await s.call('GET', '/api/talent-search')).body.talents;
  assert.equal(anon.length, 2);
  assert.ok(!JSON.stringify(anon).includes('2222') && !JSON.stringify(anon).includes('김영수'));
  // 제안은 가입 후
  assert.equal((await s.call('POST', '/api/offers', { talentId: anon[0].talentId, title: 'x', org: 'y' })).status, 401);
  const hirer = (await s.call('POST', '/api/auth/signup', { name: '박담당', phone: '010-3333-4444', pin: '7391', consent: true })).body.token;
  // 한 계정으로 경력 등록도 가능 (역할 구분 없음), 내 경력도 검색에 보이되 mine 표시
  assert.equal((await s.call('POST', '/api/talents', { text: '복지관 사무 20년' }, hirer)).status, 201);
  const all = (await s.call('GET', '/api/talent-search', null, hirer)).body.talents;
  assert.equal(all.length, 3);
  assert.equal(all.filter(x => x.mine).length, 1);
  assert.equal((await s.call('GET', '/api/talent-search', null, seeker)).body.talents.filter(x => x.mine).length, 2);
  const found = (await s.call('GET', '/api/talent-search?field=' + encodeURIComponent('운전·배달'), null, hirer)).body.talents;
  assert.equal(found.length, 1);
  assert.equal(found[0].who, '김*수 · 60대');
  assert.equal((await s.call('GET', '/api/talent-search?q=' + encodeURIComponent('독서'), null, hirer)).body.talents.length, 1);
  // 기관 이름은 첫 제안 때 받는다
  assert.equal((await s.call('POST', '/api/offers', { talentId: found[0].talentId, title: '복지관 차량 운행' }, hirer)).body.error, 'ORG_REQUIRED');
  const of = await s.call('POST', '/api/offers', { talentId: found[0].talentId, org: '양산 OO복지관', title: '복지관 차량 운행', schedule: '주 3회 · 오전', pay: '시급 12,000원', message: '경력을 보고 연락드려요' }, hirer);
  assert.equal(of.status, 201);
  assert.equal((await s.call('GET', '/api/me', null, hirer)).body.member.org, '양산 OO복지관');
  assert.equal((await s.call('POST', '/api/offers', { talentId: found[0].talentId, title: '또' }, hirer)).status, 409);
  const own = (await s.call('GET', '/api/talents', null, hirer)).body.talents[0];
  // 본인 경력에는 제안 불가
  const self = await s.call('POST', '/api/offers', { talentId: own.id, title: '셀프', org: 'x' }, hirer);
  assert.equal(self.body.error, 'OWN_TALENT'); assert.match(self.body.message, /본인 경력/);
  // 수락 전: 번호 모름
  const pick = list => list.find(o => o.title === '복지관 차량 운행');
  let sent = (await s.call('GET', '/api/offers/sent', null, hirer)).body.offers;
  assert.equal(pick(sent).status, 'sent'); assert.equal(pick(sent).seekerPhone, null);
  // 받은 쪽: 제안과 보낸 사람 연락처 → 수락
  const got = (await s.call('GET', '/api/offers', null, seeker)).body.offers;
  assert.equal(got[0].org, '양산 OO복지관'); assert.equal(got[0].contact, '010-3333-4444');
  assert.equal((await s.call('POST', `/api/offers/${got[0].id}/respond`, { answer: 'accepted' }, hirer)).status, 404);
  assert.equal((await s.call('POST', `/api/offers/${got[0].id}/respond`, { answer: 'accepted' }, seeker)).body.status, 'accepted');
  sent = (await s.call('GET', '/api/offers/sent', null, hirer)).body.offers;
  assert.equal(pick(sent).seekerPhone, '010-1111-2222'); assert.equal(pick(sent).seekerName, '김영수');
  // 탈퇴하면 상대 목록에서도 사라짐
  await s.call('DELETE', '/api/me', null, seeker);
  assert.equal(pick((await s.call('GET', '/api/offers/sent', null, hirer)).body.offers), undefined);
  await s.close();
});

test('읽음 표시와 자동 다듬기 API', async () => {
  const s = await start();
  const A = (await s.call('POST', '/api/auth/signup', { name: '김영수', phone: '010-1111-2222', pin: '5827', consent: true })).body.token;
  const B = (await s.call('POST', '/api/auth/signup', { name: '박담당', phone: '010-3333-4444', pin: '7391', consent: true })).body.token;
  // 다듬기: 로그인 필요, 키 없으면 규칙 기반
  assert.equal((await s.call('POST', '/api/polish', { text: '운전을 삼십 년 했어요' })).status, 401);
  const pol = await s.call('POST', '/api/polish', { text: '어 시내버스 운전을 삼십 년 했어요' }, A);
  assert.equal(pol.body.text, '시내버스 운전 30년'); assert.equal(pol.body.method, 'rule');
  // 제안 → 읽기 전/후
  const t = (await s.call('POST', '/api/talents', { text: '시내버스 운전 30년' }, A)).body.talent;
  const o = (await s.call('POST', '/api/offers', { talentId: t.id, org: '양산 OO복지관', title: '차량 운행' }, B)).body.offer;
  let sent = (await s.call('GET', '/api/offers/sent', null, B)).body.offers[0];
  assert.equal(sent.readAt, null);
  assert.equal((await s.call('GET', '/api/offers', null, A)).body.offers[0].readAt, null);
  // 남의 제안은 읽음 처리 안 됨
  assert.equal((await s.call('POST', '/api/offers/seen', { received: [o.id] }, B)).body.updated, 0);
  assert.equal((await s.call('POST', '/api/offers/seen', { received: [o.id] }, A)).body.updated, 1);
  sent = (await s.call('GET', '/api/offers/sent', null, B)).body.offers[0];
  assert.ok(sent.readAt);
  assert.equal(sent.newAnswer, false);
  // 답하면 보낸 사람에게 "새 답" → 확인하면 꺼짐
  await s.call('POST', `/api/offers/${o.id}/respond`, { answer: 'accepted' }, A);
  assert.equal((await s.call('GET', '/api/offers/sent', null, B)).body.offers[0].newAnswer, true);
  await s.call('POST', '/api/offers/seen', { sent: [o.id] }, B);
  assert.equal((await s.call('GET', '/api/offers/sent', null, B)).body.offers[0].newAnswer, false);
  await s.close();
});

test('개발자 관리: 예시 공고 연락처, 시연용 공고 추가·수정·삭제, 예전 분야 이름 변환', async () => {
  const s = await start();
  assert.equal((await s.call('GET', '/api/admin/demo')).status, 401);
  assert.equal((await s.call('PUT', '/api/admin/settings', { samplePhone: '12345' }, 'admin-secret')).status, 400);
  await s.call('PUT', '/api/admin/settings', { samplePhone: '01099998888' }, 'admin-secret');
  let jobs = (await s.call('GET', '/api/jobs')).body;
  assert.equal(jobs.samplePhone, '010-9999-8888');
  const add = await s.call('POST', '/api/admin/demo-jobs', { title: '복지관 차량 운행 보조', cat: 'drive', region: '물금읍', days: ['월', '수', '금'], slot: '오전', phone: '010-9999-8888', status: '모집중' }, 'admin-secret');
  assert.equal(add.status, 201);
  jobs = (await s.call('GET', '/api/jobs')).body;
  assert.equal(jobs.demoJobs.length, 1);
  assert.deepEqual(jobs.demoJobs[0].days, ['월', '수', '금']);
  await s.call('PUT', '/api/admin/demo-jobs/' + add.body.job.id, { title: '고친 제목', phone: '055-123-4567' }, 'admin-secret');
  jobs = (await s.call('GET', '/api/jobs')).body;
  assert.equal(jobs.demoJobs[0].title, '고친 제목'); assert.equal(jobs.demoJobs[0].phone, '055-123-4567');
  await s.call('DELETE', '/api/admin/demo-jobs/' + add.body.job.id, null, 'admin-secret');
  assert.equal((await s.call('GET', '/api/jobs')).body.demoJobs.length, 0);
  await s.close();
  await new Promise(r => setTimeout(r, 600)); // 앞 서버의 저장이 끝난 뒤
  // 예전 이름으로 저장된 경력 → 새 이름
  const fs2 = require('node:fs');
  fs2.writeFileSync(path.join(s.dir, 'db.json'), JSON.stringify({ members: { m1: { id: 'm1', name: '김', phone: '01011112222', share: true } }, talents: { t1: { id: 't1', memberId: 'm1', field: '운전·운송', title: '버스', text: '버스', createdAt: '2026-01-01' } } }));
  const s2 = await start({ dataDir: s.dir });
  assert.equal((await s2.call('GET', '/api/talent-search')).body.talents[0].field, '운전·배달');
  await s2.close();
});

test('ALLOW_SELF_OFFER=1 로 켜면 본인 경력에도 제안 가능 (기본은 불가)', async () => {
  const s = await start({ allowSelfOffer: true });
  const tok = (await s.call('POST', '/api/auth/signup', { name: '김', phone: '010-1212-3434', pin: '5827', consent: true })).body.token;
  const t = (await s.call('POST', '/api/talents', { text: '버스 운전 10년' }, tok)).body.talent;
  assert.equal((await s.call('POST', '/api/offers', { talentId: t.id, title: 'x', org: 'y' }, tok)).status, 201);
  await s.close();
});

test('사양한 받은 제안 지우기, 관리자 비밀번호 다시 정하기, 버전 일치', async () => {
  const s = await start();
  const A = (await s.call('POST', '/api/auth/signup', { name: '김영수', phone: '010-1111-2222', pin: '5827', consent: true })).body.token;
  const B = (await s.call('POST', '/api/auth/signup', { name: '박담당', phone: '010-3333-4444', pin: '7391', consent: true })).body.token;
  const t = (await s.call('POST', '/api/talents', { text: '버스 운전 10년' }, A)).body.talent;
  const o = (await s.call('POST', '/api/offers', { talentId: t.id, org: '복지관', title: '차량 운행' }, B)).body.offer;
  // 답하기 전에는 지울 수 없음
  assert.equal((await s.call('POST', `/api/offers/${o.id}/hide`, null, A)).body.error, 'NOT_DECLINED');
  await s.call('POST', `/api/offers/${o.id}/respond`, { answer: 'declined' }, A);
  assert.equal((await s.call('POST', `/api/offers/${o.id}/hide`, null, B)).status, 404); // 보낸 사람은 못 지움
  assert.equal((await s.call('POST', `/api/offers/${o.id}/hide`, null, A)).status, 200);
  assert.equal((await s.call('GET', '/api/offers', null, A)).body.offers.length, 0);
  assert.equal((await s.call('GET', '/api/offers/sent', null, B)).body.offers[0].status, 'declined'); // 보낸 쪽 기록은 남음
  // 관리자: 비밀번호 다시 정하기 (잠금도 풀림)
  for (let i = 0; i < 5; i++) await s.call('POST', '/api/auth/login', { phone: '01011112222', pin: '0000' });
  const mem = (await s.call('GET', '/api/admin/members', null, 'admin-secret')).body.members.find(m => m.name === '김영수');
  assert.equal(mem.phone, '010-1111-2222');
  assert.equal((await s.call('POST', `/api/admin/members/${mem.id}/pin`, { pin: '12a4' }, 'admin-secret')).status, 400);
  await s.call('POST', `/api/admin/members/${mem.id}/pin`, { pin: '4682' }, 'admin-secret');
  assert.equal((await s.call('POST', '/api/auth/login', { phone: '01011112222', pin: '4682' })).status, 200);
  // 화면 코드 버전 = package.json 버전
  const appJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
  assert.equal(appJs.match(/const APP_VERSION = '([^']+)'/)[1], require('../package.json').version);
  assert.equal((await s.call('GET', '/api/config')).body.version, require('../package.json').version);
  await s.close();
});

test('말로 인재 찾기: 조건 정리(성별 제외 안내) → 키워드·경력 햇수·나이로 검색', async () => {
  const s = await start();
  const mk = async (name, phone, birthYear, text) => {
    const tok = (await s.call('POST', '/api/auth/signup', { name, phone, birthYear, pin: '5827', consent: true })).body.token;
    await s.call('POST', '/api/talents', { text }, tok); return tok;
  };
  await mk('김영수', '010-1111-0001', 1958, '시내버스 운전 30년 · 무사고 표창');
  await mk('이철수', '010-1111-0002', 1990, '택배 운전 5년');
  await mk('박영희', '010-1111-0003', null, '관광버스 운전 25년');          // 태어난 해 없음
  await mk('최민수', '010-1111-0004', 1960, '식당 주방 조리 20년');
  const q = (await s.call('POST', '/api/talent-query', { text: '이십년 정도 운전한 경력있는 사십세 이상의 남자를 찾아줘' })).body;
  assert.deepEqual(q.filters.keywords, ['운전']);
  assert.equal(q.filters.minYears, 20); assert.equal(q.filters.minAge, 40);
  assert.deepEqual(q.chips.map(c => c.label), ['운전', '경력 20년 이상', '40세 이상']);
  assert.match(q.notes[0], /성별/);
  const r = (await s.call('GET', '/api/talent-search?kw=' + encodeURIComponent('운전') + '&minYears=20&minAge=40')).body;
  assert.deepEqual(r.talents.map(t => t.title), ['시내버스 운전 30년 · 무사고 표창']); // 5년차·나이 모름 제외
  assert.equal(r.excluded.noAge, 1);
  // "조리사"로 찾아도 "조리"가 나옴
  assert.equal((await s.call('GET', '/api/talent-search?kw=' + encodeURIComponent('조리사'))).body.talents.length, 1);
  // 여러 낱말: 하나만 맞아도 나오고, 많이 맞는 순서
  const multi = (await s.call('GET', '/api/talent-search?kw=' + encodeURIComponent('버스,운전'))).body.talents.map(t => t.title);
  assert.equal(multi.length, 3); assert.ok(!multi[2].includes('버스'));
  await s.close();
});
