'use strict';
/*
 * 한국노인인력개발원 노인 구인정보 API (공공데이터포털, 서비스 ID B552474/SenuriService)
 *   목록: getJobList?serviceKey=&pageNo=&numOfRows=   → jobId, recrtTitle, oranNm, workPlcNm, deadline, frDd, toDd, acptMthd ...
 *   상세: getJobInfo?serviceKey=&id={jobId}             → wantedTitle, plDetAddr, age, clerk, plbizNm, frAcptDd, toAcptDd, etcItm ...
 * 응답은 XML. 목록에는 근무지(workPlcNm)가 비어 있는 경우가 많아서, 주소는 상세 조회로 보강한다.
 * 필드 이름은 공개된 활용 사례를 기준으로 했고, 활용신청 후 받은 명세서와 다르면 FIELD_MAP 만 고치면 된다.
 */

const BASE = 'https://apis.data.go.kr/B552474/SenuriService';
const FIELD_MAP = {
  list: { id: 'jobId', title: 'recrtTitle', org: 'oranNm', place: 'workPlcNm', state: 'deadline', from: 'frDd', to: 'toDd', apply: 'acptMthd' },
  detail: { title: ['wantedTitle', 'recrtTitle'], addr: ['plDetAddr', 'workPlcNm'], age: ['age'], clerk: ['clerk'], biz: ['plbizNm'],
    from: ['frAcptDd', 'frDd'], to: ['toAcptDd', 'toDd'], etc: ['etcItm'] }
};

const REGIONS = ['강서동', '덕계동', '동면', '물금읍', '삼성동', '상북면', '서창동', '소주동', '양주동', '원동면', '중앙동', '평산동', '하북면'];
const DAYS = ['월', '화', '수', '목', '금', '토', '일'];

/* 업종 12개 (노인일자리 사업 유형: 공익활동·역량활용·사회서비스·시장형을 참고). 위에서부터 먼저 맞는 것 */
const CAT_RULES = [
  ['food', /급식|배식|조리|주방|반찬|식당|도시락|밥/],
  ['drive', /운전|배달|택배|배송|차량|운송|기사/],
  ['shop', /카페|바리스타|판매|매장|편의점|마트|계산|가게|상점|제과|제빵/],
  ['safe', /안전|지킴이|교통|감시|순찰|등하교|방범|계도|불법|산불/],
  ['culture', /문화|관광|해설|공연|역사|박물관|전시|축제|예술/],
  ['edu', /강사|교육|학습|공부|방과후|독서|한글|교사|지도사|멘토/],
  ['farm', /농사|농업|농장|텃밭|원예|조경|화단|꽃|숲\s*가꾸|양봉/],
  ['env', /환경|청소|정화|미화|정비|분리|재활용|쓰레기|공원|하천|숲/],
  ['care', /돌봄|경로당|노노|말벗|안부|케어|어린이집|보육|도우미|복지|간병|요양/],
  ['fac', /시설|주차|경비|관리|청사|수리|체육|관리원/],
  ['adm', /행정|사무|민원|도서관|자료|서류|전산|접수|안내/],
];

function decodeXml(s) {
  return String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').trim();
}

class ApiError extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }

/** XML 응답 → { totalCount, items[] } . 오류 코드면 ApiError */
function parseResponse(xml) {
  const text = String(xml || '');
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new ApiError('UNSAFE_XML');
  const code = (text.match(/<resultCode>([^<]*)<\/resultCode>/) || text.match(/<returnReasonCode>([^<]*)<\/returnReasonCode>/) || [])[1];
  const msg = (text.match(/<resultMsg>([^<]*)<\/resultMsg>/) || text.match(/<returnAuthMsg>([^<]*)<\/returnAuthMsg>/) || [])[1];
  if (code == null) throw new ApiError('INVALID_RESPONSE', '응답 형식을 알 수 없습니다');
  if (!['00', '0000', '0'].includes(code.trim())) {
    const known = { '20': 'SERVICE_ACCESS_DENIED', '22': 'DAILY_LIMIT', '30': 'KEY_NOT_REGISTERED', '31': 'KEY_EXPIRED', '32': 'IP_NOT_REGISTERED' };
    throw new ApiError(known[code.trim()] || 'API_ERROR_' + code.trim(), msg ? decodeXml(msg) : undefined);
  }
  const items = [];
  for (const block of text.match(/<item>[\s\S]*?<\/item>/g) || []) {
    const o = {};
    const inner = block.slice(6, -7); // <item> ... </item> 바깥 태그 제거
    for (const m of inner.matchAll(/<([A-Za-z][A-Za-z0-9]*)>([\s\S]*?)<\/\1>/g)) o[m[1]] = decodeXml(m[2]);
    items.push(o);
  }
  const total = Number((text.match(/<totalCount>(\d+)<\/totalCount>/) || [])[1] || items.length);
  return { totalCount: total, items };
}

const pick = (o, keys) => { for (const k of [].concat(keys)) if (o && o[k]) return o[k]; return ''; };
const fmtDate = d => /^\d{8}$/.test(d || '') ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}` : (d || '');
const todayYmd = (now = new Date()) => {
  const k = new Date(now.getTime() + 9 * 3600e3); // KST
  return k.toISOString().slice(0, 10).replace(/-/g, '');
};
function findPhones(text) {
  const out = new Set();
  for (const m of String(text).matchAll(/(?<!\d)(0\d{1,2})[-.)\s]?(\d{3,4})[-.\s]?(\d{4})(?!\d)/g)) out.add(`${m[1]}-${m[2]}-${m[3]}`);
  return [...out];
}
function classify(title) { for (const [id, re] of CAT_RULES) if (re.test(title)) return id; return 'etc'; }
function regionFrom(...texts) {
  const t = texts.join(' ');
  return REGIONS.find(r => t.includes(r)) || null;
}

/** 자유 텍스트에서 근무 요일·시간대 추출. 모르면 null (지어내지 않음) */
function parseSchedule(text) {
  const t = String(text || '').replace(/\s+/g, ' ');
  let days = null;
  const range = t.match(/([월화수목금토일])\s*(?:요일)?\s*[~\-–]\s*([월화수목금토일])/);
  if (range) {
    const a = DAYS.indexOf(range[1]), b = DAYS.indexOf(range[2]);
    if (a >= 0 && b >= a) days = DAYS.slice(a, b + 1);
  }
  if (!days) {
    const list = t.match(/(?:^|[\s(])([월화수목금토일](?:\s*[,·ㆍ/]\s*[월화수목금토일]){1,6})(?=[\s)요]|$)/);
    if (list) days = DAYS.filter(d => list[1].includes(d));
  }
  if (!days && /주\s*5\s*일|평일/.test(t)) days = DAYS.slice(0, 5);

  let slot = null, timeText = '';
  const tm = t.match(/(\d{1,2})\s*[:시]\s*(\d{2})?\s*분?\s*[~\-–]\s*(\d{1,2})\s*[:시]\s*(\d{2})?/);
  if (tm) {
    const s = +tm[1], e = +tm[3];
    if (s <= 24 && e <= 24 && e > s) {
      timeText = `${String(s).padStart(2, '0')}:${tm[2] || '00'} ~ ${String(e).padStart(2, '0')}:${tm[4] || '00'}`;
      slot = e - s >= 6 ? '종일' : s >= 12 ? '오후' : e <= 13 ? '오전' : '종일';
    }
  }
  if (!slot) {
    if (/시간\s*협의|협의\s*후|탄력/.test(t)) slot = '시간 협의';
    else if (/오전/.test(t) && !/오후/.test(t)) slot = '오전';
    else if (/오후/.test(t) && !/오전/.test(t)) slot = '오후';
    else if (/종일|전일/.test(t)) slot = '종일';
  }
  return { days: days && days.length ? days : null, slot, timeText };
}
function parsePay(text) {
  const m = String(text || '').match(/(월|시급|시간당|일급|일당|연봉)\s*(?:약\s*)?([\d,]+(?:\.\d+)?)\s*(만\s*)?원/);
  return m ? `${m[1]} ${m[2]}${m[3] ? '만' : ''}원` : '';
}

/** 목록 행 + (선택) 상세 행 → 앱이 쓰는 공고 객체 */
function normalize(row, detail, now = new Date()) {
  if (detail && detail._skip) detail = null;
  const L = FIELD_MAP.list, D = FIELD_MAP.detail;
  const title = pick(detail, D.title) || row[L.title] || '제목 없음';
  const addr = pick(detail, D.addr) || row[L.place] || '';
  const etc = pick(detail, D.etc);
  const all = [title, addr, etc, row[L.apply], pick(detail, D.clerk)].join(' ');
  const to = pick(detail, D.to) || row[L.to] || '';
  const from = pick(detail, D.from) || row[L.from] || '';
  const open = row[L.state] ? row[L.state] === '접수중' : (to ? to >= todayYmd(now) : true);
  const sched = parseSchedule(`${title} ${etc}`);
  const phones = findPhones(detail ? Object.values(detail).join(' ') : all);
  return {
    id: 'senuri-' + row[L.id],
    sourceId: row[L.id],
    source: 'senuri',
    title,
    org: row[L.org] || pick(detail, D.biz) || '',
    cat: classify(title),
    region: regionFrom(addr, title),
    addr,
    days: sched.days,
    slot: sched.slot,
    timeText: sched.timeText,
    pay: parsePay(etc),
    who: pick(detail, D.age),
    clerk: pick(detail, D.clerk),
    status: open ? '모집중' : '모집마감',
    period: from || to ? `${fmtDate(from)} ~ ${fmtDate(to)}` : '',
    apply: row[L.apply] || '',
    phone: phones[0] || '',
    note: etc.slice(0, 600)
  };
}

/** 이 공고가 대상 지역(기본 '양산')인지. 상세가 없으면 목록 정보로만 판단 */
function inRegion(row, detail, keyword) {
  const L = FIELD_MAP.list;
  if (detail && detail._skip) detail = null;
  return [row[L.place], row[L.org], row[L.title], pick(detail, FIELD_MAP.detail.addr), pick(detail, FIELD_MAP.detail.biz)]
    .some(v => v && v.includes(keyword));
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

/**
 * 수집기. 결과는 storage('jobs-cache')에, 상세 조회 기록은 storage('details-cache')에 둔다.
 * 상세 기록은 양산 공고만 내용을 남기고, 나머지는 "양산 아님" 표시만 남겨 크기를 작게 유지한다.
 * opts: { key, keyword, storage, fetchImpl, pageSize, maxPages, detailBudget, log }
 */
function createCollector(opts) {
  const o = Object.assign({ keyword: '양산', pageSize: 1000, maxPages: 15, detailBudget: 150, fetchImpl: fetch, log: () => {} }, opts);
  const SKIP = { _skip: 1 };
  let state = null; // { updatedAt, jobs, via }
  let details = new Map();
  let running = null, lastError = null;

  async function init() {
    if (!o.storage) return;
    try { state = await o.storage.read('jobs-cache'); } catch (e) { o.log('공고 캐시를 읽지 못했습니다: ' + e.message); }
    try { details = new Map(Object.entries((await o.storage.read('details-cache')) || {})); } catch (e) {}
  }
  async function persist() {
    if (!o.storage) return;
    const keep = new Set(((state && state.jobs) || []).map(j => j.sourceId));
    const slim = {};
    for (const [id, d] of details) slim[id] = d && !d._skip && (keep.has(id) || inRegion({}, d, o.keyword)) ? d : SKIP;
    try { await o.storage.write('jobs-cache', state); await o.storage.write('details-cache', slim); }
    catch (e) { o.log('공고 캐시 저장 실패: ' + e.message); }
  }

  async function call(op, params) {
    if (!o.key) throw new ApiError('NO_KEY', 'DATA_GO_KR_KEY 가 설정되지 않았습니다');
    const url = new URL(`${BASE}/${op}`);
    let key = o.key; try { key = decodeURIComponent(o.key); } catch {}
    url.search = new URLSearchParams({ serviceKey: key, ...params });
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await o.fetchImpl(url, { signal: AbortSignal.timeout(30000) });
        if (!res.ok) throw new ApiError('HTTP_' + res.status);
        return parseResponse(await res.text());
      } catch (e) {
        lastErr = e;
        if (e instanceof ApiError && !/^HTTP_5/.test(e.code)) throw e; // 키 오류 등은 재시도하지 않음
        await sleep(500 * (attempt + 1));
      }
    }
    throw lastErr;
  }

  async function detail(id) {
    if (details.has(id)) return details.get(id);
    const { items } = await call('getJobInfo', { id });
    const d = items.find(i => !i.jobId || i.jobId === id) || null;
    if (d) details.set(id, d);
    return d;
  }

  async function doRefresh() {
    const started = Date.now();
    const rows = [];
    for (let page = 1; page <= o.maxPages; page++) {
      const { items, totalCount } = await call('getJobList', { pageNo: String(page), numOfRows: String(o.pageSize) });
      rows.push(...items);
      const anyOpen = items.some(r => r[FIELD_MAP.list.state] === '접수중');
      if (!items.length || rows.length >= totalCount || !anyOpen) break;
      await sleep(300);
    }
    const open = rows.filter(r => !r[FIELD_MAP.list.state] || r[FIELD_MAP.list.state] === '접수중');
    // 1) 목록 정보만으로 양산이 확실한 공고 + 이미 상세가 있는 공고
    const picked = new Map();
    for (const r of open) {
      const d = details.get(r.jobId) || null;
      if (inRegion(r, d, o.keyword)) picked.set(r.jobId, r);
    }
    // 2) 상세 조회: 양산 후보는 전부, 근무지가 비어 있는 나머지는 예산 안에서 조금씩(다음 갱신 때 이어서)
    const need = [...picked.keys()].filter(id => !details.has(id));
    const unknown = open.filter(r => !picked.has(r.jobId) && !details.has(r.jobId) && !r[FIELD_MAP.list.place]).map(r => r.jobId);
    const queue = [...need, ...unknown.slice(0, Math.max(0, o.detailBudget - need.length))];
    let ok = 0, fail = 0;
    for (let i = 0; i < queue.length; i += 3) {
      await Promise.all(queue.slice(i, i + 3).map(id => detail(id).then(() => ok++).catch(() => fail++)));
      await sleep(150);
    }
    for (const r of open) if (!picked.has(r.jobId) && inRegion(r, details.get(r.jobId), o.keyword)) picked.set(r.jobId, r);
    const jobs = [...picked.values()].map(r => normalize(r, details.get(r.jobId)));
    state = { updatedAt: new Date().toISOString(), jobs, via: 'server', scanned: rows.length, openScanned: open.length, detailOk: ok, detailFail: fail };
    await persist();
    lastError = null;
    o.log(`노인일자리 수집 완료: 전체 ${rows.length}건 중 접수중 ${open.length}건, '${o.keyword}' ${jobs.length}건 (상세 ${ok}건 성공/${fail}건 실패, ${Math.round((Date.now() - started) / 1000)}초)`);
    return state;
  }

  return {
    refresh() {
      if (!running) running = doRefresh().catch(e => { lastError = e; o.log('노인일자리 수집 실패: ' + (e.code || '') + ' ' + e.message); throw e; }).finally(() => { running = null; });
      return running;
    },
    init,
    snapshot: () => state,
    error: () => lastError,
    hasKey: () => !!o.key,
    /** 다른 곳(노트북)에서 모은 결과를 받아 넣는다 */
    async load(snap) { state = Object.assign({}, snap, { via: snap.via || 'upload' }); lastError = null; await persist(); return state; }
  };
}

module.exports = { parseResponse, normalize, parseSchedule, parsePay, classify, regionFrom, findPhones, inRegion, createCollector, ApiError, REGIONS, FIELD_MAP };
