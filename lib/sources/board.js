'use strict';
/*
 * 일반 게시판 수집기 (구조를 미리 확인하지 못한 사이트용, 넓게 찾고 probe 로 확인)
 *  - 양산노인일자리창출지원센터 https://yangsansj.or.kr/yss/work/w03.do (구인/구직 > 취업정보)
 *    2026-11-27 화면 확인: 총 1,533건, 매일 새 글. 열 = 번호 / 제목 / 작성자 / 작성일 / 진행상황(모집중·마감)
 *    어르신 대상 구인만 올라오는 곳이라 시니어 필터가 필요 없다. 제목이 짧아("미화직 모집") 상세는 본문에서 읽는다.
 *    공고에 연락처가 없으면 센터(055-392-5651~3)로 안내한다
 *  - 양산시청 일자리 구인/구직등록 https://www.yangsan.go.kr/job/board/post/list.do?bcIdx=33&mid=0201030000
 *    지역 업체가 올리는 일반 구인이라 시니어를 분명히 언급한 글만 남긴다
 */
const { textOf, innerByClass, attr, decodeEntities } = require('../html');
const { extractFields } = require('../extract');
const { classify } = require('../categories');
const { parseSchedule, regionFrom } = require('../senuri');
const { SENIOR_WORDS } = require('./work24');

const JOB = /모집|채용|구인|일자리|참여자|근무|사원|직원|인력|선발|파트|알바|경비|미화|요양|조리|운전|관리원|도우미/;
const NOISE = /합격자|결과|선정자|입찰|공모전|교육생|수강생|면접\s*일정|안내문|휴무|행사|축제|설명회/;
const todayYmd = (now = new Date()) => new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
const ageDays = (ymd, now) => { if (!ymd) return null; const t = Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8)); return Math.round((Date.parse(todayYmd(now).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')) - t) / 864e5); };

function decodeBody(buf, contentType) {
  const head = buf.slice(0, 2048).toString('latin1');
  const cs = ((contentType || '').match(/charset=([\w-]+)/i) || head.match(/charset=["']?([\w-]+)/i) || [])[1] || 'utf-8';
  try { return new TextDecoder(/euc-?kr|ks_c_5601/i.test(cs) ? 'euc-kr' : 'utf-8').decode(buf); } catch { return buf.toString('utf8'); }
}

/** 표 형식 게시판 목록 → [{id,title,url,date,stateText}] (링크·날짜를 넓게 찾는다) */
function parseBoardList(html, pageUrl) {
  const rows = [], seen = new Set();
  for (const tr of html.match(/<tr\b[\s\S]*?<\/tr>|<li\b[^>]*>[\s\S]*?<\/li>/gi) || []) {
    const anchors = tr.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
    const a = anchors.sort((x, y) => textOf(y).length - textOf(x).length)[0]; // 글자가 가장 긴 링크 = 제목
    if (!a) continue;
    const open = a.match(/<a\b[^>]*>/i)[0];
    let href = attr(open, 'data-action') || attr(open, 'href');
    // 양산시청 일자리 게시판: href="#" + data-req-get-p-idx="글번호" → view.do?...&pIdx=글번호 (2026-12-03 목록 확인)
    const pIdx = attr(open, 'data-req-get-p-idx');
    if (pIdx && /^\d+$/.test(pIdx)) href = pageUrl.replace(/list\.do/, 'view.do') + (pageUrl.includes('?') ? '&' : '?') + 'pIdx=' + pIdx; // 상세는 POST 로만 열림 (GET 은 HTTP 500)
    if (!href || href === '#' || /^javascript/i.test(href)) {
      const oc = attr(open, 'onclick') + ' ' + href;
      const m = oc.match(/['"]((?:\.{0,2}\/|https?:)[^'"]*\.(?:do|php|jsp|asp|html?)[^'"]*)['"]/i) || oc.match(/\(\s*['"]?(\d{2,})['"]?/);
      href = m ? (/^\d+$/.test(m[1]) ? `${pageUrl.split('?')[0]}?mode=view&idx=${m[1]}` : m[1]) : '';
    }
    const title = textOf(a).replace(/\s+/g, ' ').replace(/\s*(새\s*글|NEW)\s*$/i, '').trim();
    if (!href || !title || title.length < 4) continue;
    let url; try { url = new URL(decodeEntities(href), pageUrl).toString(); } catch { continue; }
    const id = (url.match(/[?&](?:pIdx|idx|seq|no|nttId|bIdx|postIdx|wr_id|num|articleNo|pNum)=(\d+)/i) || [])[1] || url;
    if (seen.has(id)) continue; seen.add(id);
    const t = textOf(tr);
    const dm = t.match(/(20\d{2}|\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
    const y = dm ? (dm[1].length === 2 ? '20' + dm[1] : dm[1]) : '';
    rows.push({ id, title, url, form: pIdx ? 'pIdx=' + pIdx : null, date: dm ? `${y}${dm[2].padStart(2, '0')}${dm[3].padStart(2, '0')}` : '', stateText: (t.match(/모집중|접수중|진행중|마감|모집완료|종료/) || [''])[0] });
  }
  return rows;
}

/** 상세 페이지의 표(제목칸 <th> + 내용칸 <td>)를 {이름: 값} 으로. 노인일자리창출지원센터 상세가 이 모양
 *  (2026-12-03 확인: 모집직종·근무지역·모집인원·연령·성별·경력사항·급여·근무시간·근무내용·지원방법) */
function pairsOf(html) {
  const out = {};
  const clean = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '');
  for (const m of clean.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>\s*<td\b[^>]*>([\s\S]*?)<\/td>/gi)) {
    const k = textOf(m[1]).replace(/\s+/g, ''), v = textOf(m[2]).replace(/\s+/g, ' ').trim();
    if (k && v && k.length <= 8 && !(k in out)) out[k] = v;
  }
  return out;
}

function bodyOf(html) {
  for (const cls of ['view_cont', 'view_content', 'board_view', 'bbs_view', 'bod_view', 'view_con', 'viewContent', 'board-view', 'content_view', 'cont_view']) {
    const inner = innerByClass(html, cls); if (inner && textOf(inner).length > 30) return textOf(inner);
  }
  const main = html.match(/<(main|article)\b[\s\S]*?<\/\1>/i);
  return textOf(main ? main[0] : html).slice(0, 8000);
}

function createBoardSource({ id, name, lists, seniorOnly = false, staleDays = 365, fetchImpl = fetch, log = () => {}, maxDetails = 20, orgName, defaults = {} }) {
  const details = new Map();
  async function get(url, form) {
    const headers = { 'user-agent': 'Mozilla/5.0 (compatible; DasiON/2.7; school research demo)' };
    const opt = { headers, signal: AbortSignal.timeout(25000), redirect: 'follow' };
    if (form) { opt.method = 'POST'; headers['content-type'] = 'application/x-www-form-urlencoded'; opt.body = form; }
    const res = await fetchImpl(url, opt);
    if (!res.ok) { const e = new Error(`HTTP ${res.status} ${url}`); e.status = res.status; throw e; }
    return decodeBody(Buffer.from(await res.arrayBuffer()), res.headers.get('content-type'));
  }
  async function collect(now = new Date()) {
    const jobs = [], report = [];
    for (const list of lists) {
      try {
        const rows = parseBoardList(await get(list.url), list.url);
        const newest = rows.map(r => r.date).filter(Boolean).sort().pop() || '';
        const stale = newest && ageDays(newest, now) > staleDays;
        // 날짜가 있는 글이 있으면 날짜 없는 줄(메뉴의 '구인/구직', '채용공고' 같은 링크)은 버린다
        const dated = rows.some(r => r.date);
        const targets = rows.filter(r => (!dated || r.date) && JOB.test(r.title) && !NOISE.test(r.title)).slice(0, maxDetails);
        let kept = 0;
        for (const r of targets) {
          let d = details.get(r.id);
          if (d == null) {
            try { const html = r.form ? await get(r.url.replace(/[?&]pIdx=\d+/, ''), r.form) : await get(r.url); const pairs = pairsOf(html); d = { pairs, text: Object.keys(pairs).length >= 3 ? Object.entries(pairs).map(([k, v]) => `${k}: ${v}`).join('\n') : bodyOf(html) }; details.set(r.id, d); }
            catch (e) { d = { pairs: {}, text: '' }; log(`${name}: 상세 실패 ${e.message}`); }
          }
          const P = d.pairs || {}, text = d.text || '';
          if (seniorOnly && !SENIOR_WORDS.test(r.title + ' ' + text)) continue;
          const f = extractFields(text, { year: +(r.date || todayYmd(now)).slice(0, 4) });
          // 표에 있는 값이 있으면 그것을 먼저 쓴다 (본문에서 짐작한 값보다 정확)
          const age = (P['연령'] || '').match(/(\d{2})\s*[~\-]\s*(\d{2})|(\d{2})\s*세?\s*이상/);
          if (age) f.who = age[3] ? `만 ${age[3]}세 이상` : `만 ${age[1]}~${age[2]}세`;
          if (P['급여']) f.pay = P['급여'];
          if (P['근무시간']) f.timeText = P['근무시간'];
          if (P['모집인원'] && /\d/.test(P['모집인원'])) f.people = parseInt(P['모집인원'].match(/\d+/)[0], 10);
          if (P['지원방법']) f.apply = P['지원방법'];
          const today = todayYmd(now);
          // 목록의 '진행상황' 열(모집중/마감)이 있으면 그것을 따른다
          const closedByText = /마감|모집완료|종료/.test(r.stateText), openByText = /모집중|접수중|진행중/.test(r.stateText);
          const status = closedByText ? '모집마감' : openByText ? '모집중' : f.deadline ? (f.deadline >= today ? '모집중' : '모집마감') : (r.date && ageDays(r.date, now) <= 21 ? '모집중' : '모집마감');
          const sched = parseSchedule(`${r.title}\n${f.timeText || ''}\n${text.slice(0, 3000)}`);
          jobs.push({ id: `${id}-${r.id}`, sourceId: r.id, source: id, sourceName: list.name, title: r.title, org: orgName || name,
            cat: classify(r.title + ' ' + (P['모집직종'] || text.slice(0, 500))), /* 본문 전체를 넣으면 '출퇴근 차량' 같은 말에 끌려 엉뚱한 분야가 됨 */ region: regionFrom(r.title + ' ' + (P['근무지역'] || ''), P['근무지역'] ? '' : text.slice(0, 2000)), addr: P['근무지역'] || '',
            days: sched.days, slot: sched.slot, timeText: f.timeText || sched.timeText || '', pay: f.pay || '', who: f.who || defaults.who || '', people: f.people || null,
            status, period: f.period || '', deadline: f.deadline || '', apply: f.apply || defaults.apply || '', phone: f.phone || defaults.phone || '', clerk: f.phone ? '' : (defaults.clerk || ''), postedAt: r.date,
            note: (P['근무내용'] || text).slice(0, 800), url: r.form ? list.url : r.url, /* POST 로만 열리는 글은 목록 주소로 안내 */ attachments: [], statusGuessed: !f.deadline && !closedByText && !openByText });
          kept++;
        }
        report.push({ list: list.name, rows: rows.length, jobRows: kept, newest, stale: !!stale });
        if (stale) log(`${list.name}: 가장 최근 글이 ${newest} — 게시판 갱신이 멈춘 것으로 보입니다`);
      } catch (e) { report.push({ list: list.name, error: e.message }); log(`${list.name} 목록 실패: ${e.message}`); }
    }
    if (report.every(r => r.error)) { const e = new Error(report.map(r => r.error).join(' / ')); e.code = 'UNREACHABLE'; throw e; }
    return { jobs, report };
  }
  return { id, name, needsKey: false, collect };
}

const YANGSANSJ_LISTS = [{ name: '양산노인일자리창출지원센터 취업정보', url: 'https://yangsansj.or.kr/yss/work/w03.do' }];
const YANGSAN_JOBBOARD_LISTS = [{ name: '양산시청 구인정보', url: 'https://www.yangsan.go.kr/job/board/post/list.do?bcIdx=33&mid=0201030000' }];

module.exports = { createBoardSource, parseBoardList, bodyOf, pairsOf, YANGSANSJ_LISTS, YANGSAN_JOBBOARD_LISTS };
