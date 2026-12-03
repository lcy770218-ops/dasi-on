'use strict';
/*
 * 고용24(옛 워크넷) 채용정보 Open API (PPT 13쪽 04 '고용넷 등 포털사이트')
 *   요청: https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo210L01.do
 *         ?authKey=…&callTp=L&returnType=XML&startPage=1&display=100&region=…
 *   - 인증키는 고용24 > OPEN-API > 서비스 소개 및 신청에서 '채용정보' API 로 받는다.
 *     공개 프로젝트 보고로는 개인회원 키는 "개인회원은 사용할 수 없는 OPEN-API" 로 0건이었고 기업회원 키로 해결했다
 *     (yeongseon/kpubdata #161). 확인 필요.
 *   - 지역 코드: 경남 48000 은 공개 프로젝트에서 사용 확인. 양산시 48330 은 행정구역 코드 기준 추정 → probe 로 확인.
 *
 * PPT 14쪽 문제 1 "'나이 무관' 공고가 대부분 → 60세 이상 조건을 가를 수 없고, 실제로는 고령자를 안 뽑는 곳이 많다":
 *   기본값은 제목·조건에 시니어를 분명히 언급한 공고만 남긴다(SENIOR_WORDS). '나이 무관'만 있는 공고는 뺀다.
 *   WORK24_INCLUDE_ANY_AGE=1 이면 '나이 무관' 공고도 넣되 "고령자 채용 여부는 전화로 확인" 표시를 붙인다.
 */
const { classify } = require('../categories');
const { regionFrom } = require('../senuri');

const ENDPOINT = 'https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo210L01.do';
const SENIOR_WORDS = /시니어|고령|장년|중장년|노인|어르신|은퇴|정년\s*퇴직|퇴직자|실버|5060|6070|50\s*세|55\s*세|60\s*세|65\s*세|70\s*세|50대|60대|70대/;
const ANY_AGE = /나이\s*무관|연령\s*무관|연령\s*제한\s*없/;

function parseItems(xml) {
  const err = xml.match(/<(?:error|messageCd|errMsg|returnReasonCode)>([^<]*)</i);
  if (/<error>|<errMsg>/i.test(xml) && !/<wanted>/i.test(xml)) { const e = new Error('고용24 오류: ' + (err ? err[1] : xml.slice(0, 200))); e.code = 'WORK24_ERROR'; throw e; }
  const items = [];
  for (const block of xml.match(/<wanted>[\s\S]*?<\/wanted>/g) || []) {
    const o = {};
    for (const m of block.slice(8, -9).matchAll(/<([A-Za-z][A-Za-z0-9]*)>([\s\S]*?)<\/\1>/g)) o[m[1]] = m[2].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
    items.push(o);
  }
  const total = +((xml.match(/<total>(\d+)<\/total>/) || [])[1] || items.length);
  return { total, items };
}

const fmtYmd = s => { const m = String(s || '').match(/(\d{2,4})-(\d{2})-(\d{2})/); if (!m) return ''; const y = m[1].length === 2 ? '20' + m[1] : m[1]; return `${y}${m[2]}${m[3]}`; };

function toJob(w, includeAnyAge, now = new Date()) {
  const all = Object.values(w).join(' ');
  const senior = SENIOR_WORDS.test(all), anyAge = ANY_AGE.test(all);
  if (!senior && !(includeAnyAge && anyAge)) return null;
  const close = fmtYmd(w.closeDt), today = new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
  const pay = w.sal || [w.salTpNm, w.minSal && w.maxSal ? `${w.minSal}~${w.maxSal}원` : w.minSal ? w.minSal + '원' : ''].filter(Boolean).join(' ');
  return {
    id: 'w24-' + (w.wantedAuthNo || w.wantedNo || Buffer.from(w.title || '').toString('base64').slice(0, 16)), source: 'work24', sourceName: '고용24',
    title: w.title || '제목 없음', org: w.company || '', cat: classify(`${w.title || ''} ${w.jobsNm || ''}`),
    region: regionFrom(`${w.region || ''} ${w.basicAddr || ''}`), addr: [w.basicAddr, w.detailAddr].filter(Boolean).join(' ') || w.region || '',
    days: null, slot: null, timeText: w.holidayTpNm || '', pay, who: senior ? '시니어 우대·가능 (공고 확인)' : '나이 무관 (고령자 채용 여부는 전화로 확인)',
    people: null, status: !close || close >= today ? '모집중' : '모집마감', period: close ? `~ ${close.slice(0, 4)}.${close.slice(4, 6)}.${close.slice(6)}` : (w.closeDt || ''),
    deadline: close, apply: '고용24 공고에서 지원', phone: '', clerk: '', postedAt: fmtYmd(w.regDt),
    note: [w.career && `경력: ${w.career}`, w.minEdubg && `학력: ${w.minEdubg}`, w.holidayTpNm && `근무형태: ${w.holidayTpNm}`].filter(Boolean).join('\n'),
    url: w.wantedMobileInfoUrl || w.wantedInfoUrl || '', attachments: [], ageUncertain: !senior
  };
}

function createWork24Source({ key, region = '48330', includeAnyAge = false, fetchImpl = fetch, log = () => {}, maxPages = 3 } = {}) {
  async function collect() {
    if (!key) { const e = new Error('WORK24_API_KEY 가 없습니다'); e.code = 'NO_KEY'; throw e; }
    const all = [];
    let total = 0;
    for (let page = 1; page <= maxPages; page++) {
      const url = new URL(ENDPOINT);
      url.search = new URLSearchParams({ authKey: key, callTp: 'L', returnType: 'XML', startPage: String(page), display: '100', region });
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(25000) });
      if (!res.ok) { const e = new Error('고용24 HTTP ' + res.status); e.status = res.status; throw e; }
      const r = parseItems(await res.text());
      total = r.total; all.push(...r.items);
      if (all.length >= total || !r.items.length) break;
    }
    const jobs = all.map(w => toJob(w, includeAnyAge)).filter(Boolean);
    return { jobs, report: [{ list: '고용24 채용정보', rows: all.length, total, jobRows: jobs.length, region }] };
  }
  return { id: 'work24', name: '고용24', needsKey: true, hasKey: () => !!key, collect };
}

module.exports = { createWork24Source, parseItems, toJob, SENIOR_WORDS };
