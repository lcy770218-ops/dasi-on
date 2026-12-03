'use strict';
/*
 * 양산시청 누리집 수집 (PPT 13쪽 01 '양산시청 공공근로', 03 '지자체 공공근로 게시물')
 *
 * 구조 출처: 경남 강사 공고 수집 공개 프로젝트(thskal17-sudo/Gyeongnam-Instructor-Announcement)의
 *   sources.yaml 검증 기록 (2026-09-27, 해외 서버에서 목록·상세 정상)
 *   - 고시/공고 목록: /portal/saeol/gosi/list.do?mid=0102010000
 *     행: table.bod_list.gosi tbody tr / 제목: td.list_tit a / 날짜: td.list_date
 *     제목 링크는 href="#" + onclick=req.post(this) 이고, 상세 GET 주소가 data-action 속성에 통째로 있다
 *   - 상세 본문: div.bod_view div.view_cont
 *   - 2쪽 이후 페이지 이동 방식은 확인되지 않음(pageIndex 를 줘도 1쪽이 옴) → 1쪽만 본다
 *   - 채용안내 게시판(/job/board/post/list.do?bcIdx=31)도 같은 방식
 * 코드는 이 앱에서 새로 작성했다. 실제 페이지가 바뀌면 scripts/probe.js 로 확인하고 고친다.
 */
const { textOf, innerByClass, attr, decodeEntities } = require('../html');
const { extractFields, workLines } = require('../extract');
const { pickNotice, attachText, kindOf } = require('../attach');
const { classify } = require('../categories');
const { parseSchedule, regionFrom } = require('../senuri');

const BASE = 'https://www.yangsan.go.kr';
// 고시·공고는 하루에도 수십 건이 올라와 1쪽(10건)에는 일자리 글이 없을 때가 많다 (2026-12-03 점검: 1쪽 10건 모두 도시계획·과태료).
// 그래서 제목 검색(searchType=tit)으로 일자리 낱말마다 30건씩 본다. 채용안내(bcIdx=31)는 '잘못된 접근'만 돌려줘서 뺐다.
const GOSI = BASE + '/portal/saeol/gosi/list.do?mid=0102010000';
const GOSI_WORDS = ['모집', '채용', '공공근로', '일자리', '참여자'];
const DEFAULT_LISTS = [
  { name: '양산시청 고시·공고', urls: [GOSI].concat(GOSI_WORDS.map(w => `${GOSI}&page=1&pageSize=30&searchType=tit&searchTxt=${encodeURIComponent(w)}`)) }
];
// 일자리 공고만 남기기 (제목 기준)
const JOB_WORDS = /공공근로|일자리|참여자|채용|모집|기간제|근로자|인력|강사|지도사|지도자|도우미|지킴이|요원|관리원|미화원|경비원|운전원|시니어|어르신|노인|선발/;
const NOISE_WORDS = /합격자|최종\s*합격|결과\s*공고|선정\s*결과|선정자|당첨|입찰|공모전|교육생|수강생|임용시험|면접\s*시험|서류\s*전형\s*결과|취소\s*공고|입주자|분양|보상|열람|도시계획|지구단위|사방지|과태료|공시송달|체납|압류|반송|주민등록|위원|대행자|용역|제안서|업체|사업자|위탁|수탁|보조사업|공수의|병원\s*모집/;

function decodeBody(buf, contentType) {
  const head = buf.slice(0, 2048).toString('latin1');
  const cs = ((contentType || '').match(/charset=([\w-]+)/i) || head.match(/charset=["']?([\w-]+)/i) || [])[1] || 'utf-8';
  try { return new TextDecoder(/euc-?kr|ks_c_5601/i.test(cs) ? 'euc-kr' : 'utf-8').decode(buf); } catch { return buf.toString('utf8'); }
}

/** 목록 HTML → [{ id, title, url, date }] */
function parseList(html, pageUrl) {
  const rows = [];
  const seen = new Set();
  for (const tr of html.match(/<tr\b[\s\S]*?<\/tr>/gi) || []) {
    // 상세 주소: data-action → href → onclick 순서로 찾는다
    const a = (tr.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || []).find(x => /data-action=|view\.do|notAncmtMgtNo|postIdx|bIdx/i.test(x));
    if (!a) continue;
    const open = a.match(/<a\b[^>]*>/i)[0];
    let href = attr(open, 'data-action') || attr(open, 'href');
    if (!href || href === '#' || /^javascript/i.test(href)) {
      const oc = attr(open, 'onclick'); const m = oc.match(/['"]([^'"]*view\.do[^'"]*)['"]/); href = m ? m[1] : '';
    }
    if (!href || href === '#') continue;
    const url = new URL(decodeEntities(href), pageUrl).toString();
    const id = (url.match(/(?:notAncmtMgtNo|postIdx|bIdx|nttId|idx)=(\d+)/i) || [])[1] || url;
    if (seen.has(id)) continue; seen.add(id);
    const title = textOf(a).replace(/\s*새\s*글\s*$/, '').replace(/\s+/g, ' ').trim();
    const dm = textOf(tr).match(/(20\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
    rows.push({ id, title, url, date: dm ? `${dm[1]}${dm[2].padStart(2, '0')}${dm[3].padStart(2, '0')}` : '' });
  }
  return rows;
}

/** 상세 HTML → { body, attachments:[{name,url}] } */
function parseDetail(html, pageUrl) {
  const view = innerByClass(html, 'view_cont') || innerByClass(html, 'bod_view') || innerByClass(html, 'view') || '';
  const box = innerByClass(html, 'bod_view') || view || html;
  const attachments = [];
  for (const a of box.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || []) {
    const open = a.match(/<a\b[^>]*>/i)[0];
    const name = textOf(a).replace(/\s*\(\d+(\.\d+)?\s*[KMG]?B\)\s*$/i, '').trim();
    let href = attr(open, 'href');
    // 2026-12 양산시청: <a href="#" onclick="goDownload('원래이름','저장이름','/ntishome/file/upload/...')"> → 민원 서버의 FileDown.jsp
    const gd = attr(open, 'onclick').match(/goDownload\(\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'/);
    if (gd) {
      const u = 'https://eminwon.yangsan.go.kr/emwp/jsp/ofr/FileDown.jsp?user_file_nm=' + encodeURIComponent(decodeEntities(gd[1])) + '&sys_file_nm=' + encodeURIComponent(decodeEntities(gd[2])) + '&file_path=' + encodeURIComponent(decodeEntities(gd[3]));
      attachments.push({ name: name || decodeEntities(gd[1]), url: u }); continue;
    }
    if (href === '#') href = '';
    if (!/download|filedown|fileDown|atchFile|file_down|FileDown/i.test(href + ' ' + attr(open, 'onclick')) && !/\.(hwpx?|pdf|docx?|xlsx?)$/i.test(name)) continue;
    if (!href || /^javascript/i.test(href)) {
      const oc = attr(open, 'onclick') || href; const m = oc.match(/['"]((?:\/|https?:)[^'"]*(?:down|file)[^'"]*)['"]/i); href = m ? m[1] : '';
    }
    if (!href) continue;
    attachments.push({ name: name || '첨부파일', url: new URL(decodeEntities(href), pageUrl).toString() });
  }
  return { body: textOf(view || html).slice(0, 20000), attachments, meta: metaOf(html) };
}

/** 제목 아래 회색 칸(view_info): 담당 부서·담당자/연락처. 본문(view_cont) 밖에 있어 따로 읽는다
 *  2026-12-03 확인: <li class="view_gosiadmin"><span>담당자/연락처</span> : 김지윤 / 055-392-7104</li> */
function metaOf(html) {
  const box = innerByClass(html, 'view_info') || '';
  const out = {};
  for (const li of box.match(/<li\b[\s\S]*?<\/li>/gi) || []) {
    const k = textOf((li.match(/<span\b[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '').replace(/\s+/g, '');
    const v = textOf(li.replace(/<span\b[^>]*>[\s\S]*?<\/span>/i, '')).replace(/^[\s:：]+/, '').replace(/\s+/g, ' ').trim();
    if (!k || !v) continue;
    if (/담당부서/.test(k)) out.dept = v;
    else if (/담당자|연락처/.test(k)) {
      const ph = v.match(/(0\d{1,2})[-.)\s]?(\d{3,4})[-.\s]?(\d{4})/);
      if (ph) out.phone = `${ph[1]}-${ph[2]}-${ph[3]}`;
      const who = v.split('/')[0].replace(/[\d\-.()\s]+$/, '').trim(); if (who && !/\d{3}/.test(who)) out.clerk = who;
    }
  }
  return out;
}

const todayYmd = (now = new Date()) => new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
function daysBetween(a, b) { const p = s => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); return Math.round((p(b) - p(a)) / 864e5); }

/** 목록 한 줄 + 상세 → 앱의 공고 모양 */
function toJob(row, detail, listName, now = new Date()) {
  const text = detail.text || '', meta = detail.meta || {};
  const f = extractFields(text, { year: +(row.date || todayYmd(now)).slice(0, 4) });
  const today = todayYmd(now);
  const sched = parseSchedule(`${row.title}\n${f.timeText || ''}\n${workLines(text.slice(0, 3000))}`);
  const status = f.deadline ? (f.deadline >= today ? '모집중' : '모집마감') : (row.date && daysBetween(row.date, today) <= 21 ? '모집중' : '모집마감');
  return {
    id: 'ys-' + row.id, sourceId: row.id, source: 'yangsan', sourceName: listName,
    title: row.title, org: meta.dept ? (/^양산/.test(meta.dept) ? meta.dept : '양산시 ' + meta.dept) : '양산시', cat: classify(row.title + ' ' + text.slice(0, 500)),
    region: regionFrom(row.title, text.slice(0, 2000)), addr: '',
    days: sched.days, slot: sched.slot, timeText: f.timeText || sched.timeText || '',
    pay: f.pay || '', who: f.who || '', people: f.people || null, status,
    period: f.period || '', deadline: f.deadline || '', apply: f.apply || '', phone: meta.phone || f.phone || '', /* 공고 머리의 공식 담당 연락처가 본문 속 번호보다 정확 */
    clerk: meta.phone ? [meta.dept, meta.clerk].filter(Boolean).join(' ') : '',
    workPeriod: f.workPeriod || '', postedAt: row.date,
    note: text.slice(0, 800), url: row.url, attachments: detail.attachments || [],
    textFrom: detail.textFrom || 'page', statusGuessed: !f.deadline
  };
}

function createYangsanSource({ fetchImpl = fetch, lists = DEFAULT_LISTS, storage, log = () => {}, maxDetails = 30 } = {}) {
  let details = new Map(); // 상세는 한 번 읽으면 기억 (같은 공고를 매번 다시 받지 않기)
  async function get(url, binary) {
    const res = await fetchImpl(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; DasiON/2.3; school research demo)', accept: binary ? '*/*' : 'text/html' }, signal: AbortSignal.timeout(25000), redirect: 'follow' });
    if (!res.ok) { const e = new Error(`HTTP ${res.status} ${url}`); e.status = res.status; throw e; }
    const buf = Buffer.from(await res.arrayBuffer());
    return binary ? buf : decodeBody(buf, res.headers.get('content-type'));
  }
  async function init() { if (storage) { try { details = new Map(Object.entries((await storage.read('yangsan-details')) || {})); } catch {} } }

  // 첨부 서버(eminwon.yangsan.go.kr)는 GitHub(해외)에서 될 때도 있고 안 될 때도 있다 (2026-12-03: 같은 날 실행마다 0·4·9건 성공).
  // 그래서 ① 연속 3번 접속이 안 될 때만 이번 수집의 첨부를 멈추고 ② 한 번 읽은 첨부 글은 기억해 다음 수집에 그대로 쓴다.
  let attachFails = 0;
  const attachBlocked = () => attachFails >= 3;
  const needsAttach = (text, atts) => {
    const f0 = extractFields(text);
    // 본문이 짧거나 급여·대상 중 하나라도 없으면 (2026-12-03: '채용인원 11명'만 있는 본문에서 급여를 놓쳤다 — 급여·자격은 첨부 공고문에만 있음)
    return !!pickNotice(atts) && (text.replace(/\s/g, '').length < 150 || !f0.pay || !f0.who);
  };
  async function readAttach(doc) {
    try { const t = await attachText(await get(doc.url, true)); attachFails = 0; return t; }
    catch (e) {
      log(`양산시청: 첨부 ${doc.name} 를 읽지 못했습니다 - ${e.message}`);
      if (/fetch failed|ECONN|ENOTFOUND|timeout|aborted/i.test(e.message + ' ' + (e.cause && e.cause.code)) && ++attachFails === 3) log('양산시청: 첨부 서버에 연속 3번 접속되지 않아 이번에는 첨부를 건너뜁니다');
      return null;
    }
  }
  async function readDetail(row) {
    let known = details.get(row.id);
    if (known && !known.meta) { // 예전 기록: 담당 연락처만 새로 읽고, 이미 읽어 둔 첨부 글은 살린다
      try { known.meta = parseDetail(await get(row.url), row.url).meta || {}; } catch { known = null; }
    }
    if (known) {
      // 지난번에 첨부를 못 읽었으면 이번에 다시 시도 (본문 글은 그대로)
      if (known.textFrom === 'page' && !attachBlocked() && needsAttach(known.text, known.attachments)) {
        const doc = pickNotice(known.attachments), t = await readAttach(doc);
        if (t) { known.text = (known.text ? known.text + '\n\n' : '') + t; known.textFrom = kindOf(doc) || 'attach'; }
      }
      return known;
    }
    const html = await get(row.url);
    const d = parseDetail(html, row.url);
    let text = d.body, textFrom = 'page';
    // 본문이 거의 비어 있고 hwpx·pdf 첨부가 있으면 첨부 중 '공고문'에서 글자를 꺼낸다 (PPT 14쪽 문제 2. 지원서·동의서 양식은 뒤로)
    if (!attachBlocked() && needsAttach(text, d.attachments)) {
      const doc = pickNotice(d.attachments), t = await readAttach(doc);
      if (t) { text = (text ? text + '\n\n' : '') + t; textFrom = kindOf(doc) || 'attach'; }
    }
    const detail = { text: text.slice(0, 12000), attachments: d.attachments.slice(0, 10), textFrom, meta: d.meta || {} };
    details.set(row.id, detail);
    return detail;
  }

  async function collect() {
    attachFails = 0;
    const jobs = [], report = [];
    for (const list of lists) {
      try {
        // 여러 검색 쪽을 합친다 (같은 글은 한 번만). 한 쪽이 실패해도 나머지로 계속
        const rows = [], ids = new Set(); let okPages = 0, lastErr = null;
        for (const u of list.urls || [list.url]) {
          try { for (const r of parseList(await get(u), u)) if (!ids.has(r.id)) { ids.add(r.id); rows.push(r); } okPages++; }
          catch (e) { lastErr = e; }
        }
        if (!okPages) throw lastErr || new Error('목록 없음');
        rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
        const today = todayYmd();
        // 검색에는 몇 달 전 글도 나오므로 최근 90일 글만
        const targets = rows.filter(r => JOB_WORDS.test(r.title) && !NOISE_WORDS.test(r.title) && (!r.date || daysBetween(r.date, today) <= 90)).slice(0, maxDetails);
        let ok = 0;
        for (const r of targets) {
          try { jobs.push(toJob(r, await readDetail(r), list.name)); ok++; }
          catch (e) { log(`양산시청: 상세를 읽지 못했습니다 (${r.title.slice(0, 30)}) - ${e.message}`); jobs.push(toJob(r, { text: '' }, list.name)); }
        }
        report.push({ list: list.name, rows: rows.length, jobRows: targets.length, detailOk: ok });
      } catch (e) {
        report.push({ list: list.name, error: e.message });
        log(`양산시청 목록 실패 (${list.name}): ${e.message}`);
      }
    }
    if (storage) { try { await storage.write('yangsan-details', Object.fromEntries([...details].slice(-200))); } catch {} }
    const failedAll = report.every(r => r.error);
    if (failedAll) { const e = new Error(report.map(r => r.error).join(' / ')); e.code = 'YANGSAN_UNREACHABLE'; throw e; }
    return { jobs, report };
  }
  return { id: 'yangsan', name: '양산시청', needsKey: false, init, collect };
}

module.exports = { createYangsanSource, parseList, parseDetail, toJob, JOB_WORDS, NOISE_WORDS, DEFAULT_LISTS };
