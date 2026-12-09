'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../lib/senuri');

const LIST = `<?xml version="1.0" encoding="UTF-8"?>
<response><header><resultCode>00</resultCode><resultMsg>NORMAL SERVICE.</resultMsg></header>
<body><items>
<item><jobId>J1</jobId><recrtTitle>어린이 등하교 안전지킴이 모집</recrtTitle><oranNm>양산시니어클럽</oranNm><workPlcNm></workPlcNm><deadline>접수중</deadline><frDd>20261101</frDd><toDd>20261215</toDd><acptMthd>방문</acptMthd></item>
<item><jobId>J2</jobId><recrtTitle>공원 환경정비 참여자</recrtTitle><oranNm>OO복지관</oranNm><workPlcNm></workPlcNm><deadline>접수중</deadline><toDd>20261210</toDd></item>
<item><jobId>J3</jobId><recrtTitle>경로당 급식 도우미</recrtTitle><oranNm>부산 OO구 시니어클럽</oranNm><workPlcNm>부산 해운대구</workPlcNm><deadline>접수중</deadline></item>
<item><jobId>J4</jobId><recrtTitle>도서관 정리 &amp; 안내</recrtTitle><oranNm>양산시노인복지관</oranNm><workPlcNm>경남 양산시</workPlcNm><deadline>마감</deadline></item>
</items><numOfRows>1000</numOfRows><pageNo>1</pageNo><totalCount>4</totalCount></body></response>`;
const DETAIL = {
  J1: `<response><header><resultCode>00</resultCode></header><body><items><item><jobId>J1</jobId><wantedTitle>어린이 등하교 안전지킴이 모집</wantedTitle><plDetAddr>50612 경상남도 양산시 물금읍 범어로 1</plDetAddr><age>만 65세 이상</age><clerk>홍길동 055-123-4567</clerk><frAcptDd>20261101</frAcptDd><toAcptDd>20261215</toAcptDd><etcItm>근무: 월~금 08:00~10:00, 월 29만원</etcItm></item></items></body></response>`,
  J2: `<response><header><resultCode>00</resultCode></header><body><items><item><jobId>J2</jobId><plDetAddr>50500 경상남도 양산시 중앙로 39</plDetAddr><etcItm>월, 수, 금 오후 근무 / 시급 10,320원</etcItm></item></items></body></response>`,
  J3: `<response><header><resultCode>00</resultCode></header><body><items><item><jobId>J3</jobId><plDetAddr>부산광역시 해운대구 OO로 1</plDetAddr></item></items></body></response>`
};

test('XML 목록을 읽고 엔티티를 푼다', () => {
  const r = S.parseResponse(LIST);
  assert.equal(r.totalCount, 4);
  assert.equal(r.items[3].recrtTitle, '도서관 정리 & 안내');
});

test('오류 코드는 이름 있는 오류로 바꾼다', () => {
  const xml = '<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE ERROR</errMsg><returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>';
  assert.throws(() => S.parseResponse(xml), e => e.code === 'KEY_NOT_REGISTERED');
  assert.throws(() => S.parseResponse('<!DOCTYPE x><response/>'), e => e.code === 'UNSAFE_XML');
});

test('근무 요일·시간대를 글에서 뽑고, 없으면 null', () => {
  assert.deepEqual(S.parseSchedule('월~금 08:00~10:00').days, ['월', '화', '수', '목', '금']);
  assert.equal(S.parseSchedule('월~금 08:00~10:00').slot, '오전');
  assert.deepEqual(S.parseSchedule('월, 수, 금 오후 근무').days, ['월', '수', '금']);
  assert.equal(S.parseSchedule('월, 수, 금 오후 근무').slot, '오후');
  assert.equal(S.parseSchedule('09시~17시').slot, '종일');
  assert.deepEqual(S.parseSchedule('자세한 내용은 문의'), { days: null, slot: null, timeText: '' });
});

test('정규화: 지역(읍면동)·업종·연락처·급여', () => {
  const row = S.parseResponse(LIST).items[0], d = S.parseResponse(DETAIL.J1).items[0];
  const j = S.normalize(row, d, new Date('2026-11-27T00:00:00Z'));
  assert.equal(j.region, '물금읍');
  assert.equal(j.cat, 'safe');
  assert.equal(j.phone, '055-123-4567');
  assert.equal(j.pay, '월 29만원');
  assert.equal(j.status, '모집중');
  assert.equal(j.period, '2026.11.01 ~ 2026.12.15');
  // 동 지역 도로명 주소처럼 읍면동이 없으면 region 은 null (지어내지 않음)
  const j2 = S.normalize(S.parseResponse(LIST).items[1], S.parseResponse(DETAIL.J2).items[0]);
  assert.equal(j2.region, null);
  assert.equal(j2.pay, '시급 10,320원');
});

test('수집기: 양산 공고만, 상세로 주소 보강, 마감 제외', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    const u = new URL(url); calls.push(u.pathname.split('/').pop());
    const op = u.pathname.split('/').pop();
    const body = op === 'getJobList' ? LIST : DETAIL[u.searchParams.get('id')] || '<response><header><resultCode>00</resultCode></header><body><items></items></body></response>';
    return { ok: true, status: 200, text: async () => body };
  };
  const col = S.createCollector({ key: 'abc%2Bdef', fetchImpl });
  const st = await col.refresh();
  const ids = st.jobs.map(j => j.sourceId).sort();
  assert.deepEqual(ids, ['J1', 'J2']); // J1: 기관명에 양산, J2: 상세 주소가 양산, J3: 부산, J4: 마감
  assert.ok(calls.includes('getJobInfo'));
});

test('키가 없으면 수집하지 않는다', async () => {
  const col = S.createCollector({ key: '' });
  await assert.rejects(col.refresh(), e => e.code === 'NO_KEY');
  assert.equal(col.hasKey(), false);
});

test('Supabase 저장소: 표 한 줄에 읽기/쓰기 (가짜 서버)', async () => {
  const { supabaseStorage } = require('../lib/storage');
  const rows = new Map(); const seen = [];
  const fetchImpl = async (url, init) => {
    const u = new URL(url); seen.push(init.headers.apikey);
    if (init.method === 'GET') { const k = decodeURIComponent(u.searchParams.get('key').replace(/^eq\./, '')); return { ok: true, json: async () => rows.has(k) ? [{ value: rows.get(k) }] : [] }; }
    const b = JSON.parse(init.body); rows.set(b.key, b.value); return { ok: true, text: async () => '' };
  };
  const st = supabaseStorage({ url: 'https://x.supabase.co/', key: 'svc', fetchImpl });
  assert.equal(await st.read('db'), null);
  await st.write('db', { members: { a: 1 } });
  assert.deepEqual(await st.read('db'), { members: { a: 1 } });
  assert.ok(seen.every(k => k === 'svc'));
});

test('수집기: 저장소에 결과를 남기고 다시 켜면 읽어 온다', async () => {
  const { memoryStorage } = require('../lib/storage');
  const storage = memoryStorage();
  const fetchImpl = async (url) => {
    const u = new URL(url), op = u.pathname.split('/').pop();
    return { ok: true, status: 200, text: async () => op === 'getJobList' ? LIST : (DETAIL[u.searchParams.get('id')] || '<response><header><resultCode>00</resultCode></header><body><items></items></body></response>') };
  };
  await S.createCollector({ key: 'k', fetchImpl, storage }).refresh();
  const again = S.createCollector({ key: 'k', fetchImpl, storage });
  await again.init();
  assert.equal(again.snapshot().jobs.length, 2);
  const det = await storage.read('details-cache');
  assert.ok(det.J1.plDetAddr);            // 양산 공고는 상세 유지
  assert.equal(det.J3, undefined);         // 목록에서 이미 부산으로 나온 공고는 상세를 부르지 않음 (호출량 절약)
});

test('Supabase 저장소: 새 비밀 키(sb_secret_)는 apikey 에만, 예전 키(eyJ)는 Authorization 에도', async () => {
  const { supabaseStorage } = require('../lib/storage');
  const got = [];
  const fetchImpl = async (url, init) => { got.push(init.headers); return { ok: true, json: async () => [] }; };
  await supabaseStorage({ url: 'https://x.supabase.co', key: 'sb_secret_abc', fetchImpl }).read('db');
  await supabaseStorage({ url: 'https://x.supabase.co', key: 'eyJhbGci.x.y', fetchImpl }).read('db');
  assert.equal(got[0].apikey, 'sb_secret_abc'); assert.equal(got[0].authorization, undefined);
  assert.equal(got[1].authorization, 'Bearer eyJhbGci.x.y');
});

test('Supabase 저장소: 주소에 /rest/v1/ 까지 붙여 넣어도 한 번만 붙인다', async () => {
  const { supabaseStorage } = require('../lib/storage');
  const urls = [];
  const fetchImpl = async (url) => { urls.push(url); return { ok: true, json: async () => [] }; };
  await supabaseStorage({ url: 'https://abc.supabase.co/rest/v1/', key: 'sb_secret_x', fetchImpl }).read('db');
  await supabaseStorage({ url: ' https://abc.supabase.co ', key: 'sb_secret_x', fetchImpl }).read('db');
  for (const u of urls) assert.ok(u.startsWith('https://abc.supabase.co/rest/v1/dasion_kv?'), u);
});
