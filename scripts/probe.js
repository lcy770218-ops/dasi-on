'use strict';
/*
 * 사이트 점검:  npm run probe
 * 각 출처에 실제로 접속해 받은 원본을 data/probe/ 에 저장하고, 무엇을 찾았는지 보여 준다.
 * 개발 환경(해외 서버)에서는 한국 공공 사이트에 접속이 안 되는 경우가 많아, 한국에 있는 노트북에서 돌린다.
 * 결과 폴더(data/probe)를 압축해서 개발 담당에게 보내면 실제 페이지에 맞춰 고칠 수 있다.
 * 키(.env)는 결과 파일에 들어가지 않는다 (주소에서 지운다).
 */
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
require('../lib/env').loadEnv(root);
const Y = require('../lib/sources/yangsan');
const W = require('../lib/sources/work24');
const B = require('../lib/sources/board');
const { parseResponse } = require('../lib/senuri');
const { extractFields } = require('../lib/extract');
const { hwpxText } = require('../lib/hwpx');

const out = path.join(root, 'data', 'probe');
fs.mkdirSync(out, { recursive: true });
const lines = [];
const say = (...a) => { const s = a.join(' '); console.log(s); lines.push(s); };
const hide = s => String(s).replace(/(serviceKey|authKey)=[^&]+/g, '$1=***');
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; DasiON/2.3; school research demo)' };

async function get(url, binary) {
  const t = Date.now();
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000), redirect: 'follow' });
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, ms: Date.now() - t, buf, type: res.headers.get('content-type') || '', text: binary ? null : new TextDecoder(/euc-?kr/i.test(res.headers.get('content-type') || '') ? 'euc-kr' : 'utf-8').decode(buf) };
}
const save = (name, data) => fs.writeFileSync(path.join(out, name), data);

async function probeYangsan() {
  say('\n■ 양산시청 누리집');
  for (const [i, list] of Y.DEFAULT_LISTS.entries()) {
    try {
      const lu = (list.urls || [list.url])[1] || (list.urls || [list.url])[0]; // 검색 쪽('모집') 하나로 점검
      const r = await get(lu);
      save(`yangsan-list-${i + 1}.html`, r.buf);
      const rows = Y.parseList(r.text, lu);
      const jobs = rows.filter(x => Y.JOB_WORDS.test(x.title) && !Y.NOISE_WORDS.test(x.title));
      say(`  [${list.name}] HTTP ${r.status} (${r.ms}ms, ${r.buf.length}바이트) · 글 ${rows.length}개 · 일자리 글 ${jobs.length}개`);
      rows.slice(0, 8).forEach(x => say(`    ${jobs.includes(x) ? '★' : ' '} ${x.date || '날짜?'} ${x.title.slice(0, 50)}`));
      if (!rows.length) say('    ✗ 목록에서 글을 찾지 못했습니다 → 페이지 구조가 다를 수 있음 (저장된 파일을 보내 주세요)');
      for (const [k, x] of jobs.slice(0, 3).entries()) {
        const d = await get(x.url);
        save(`yangsan-detail-${i + 1}-${k + 1}.html`, d.buf);
        const det = Y.parseDetail(d.text, x.url);
        const f = extractFields(det.body);
        say(`    · 상세 "${x.title.slice(0, 30)}" HTTP ${d.status} · 본문 ${det.body.length}자 · 첨부 ${det.attachments.length}개 ${det.attachments.map(a => a.name).join(', ').slice(0, 80)}`);
        say(`      찾은 항목: ${Object.entries(f).map(([a, b]) => `${a}=${String(b).slice(0, 25)}`).join(' | ') || '(없음)'}`);
        const hx = det.attachments.find(a => /\.hwpx/i.test(a.name + a.url));
        if (hx) {
          try { const h = await get(hx.url, true); save(`yangsan-attach-${i + 1}-${k + 1}.hwpx`, h.buf); const t = hwpxText(h.buf); say(`      hwpx 첨부 HTTP ${h.status} · 글자 ${t.length}자 · 찾은 항목 ${Object.keys(extractFields(t)).join(',') || '없음'}`); }
          catch (e) { say(`      ✗ hwpx 첨부를 읽지 못함: ${e.message}`); }
        }
      }
    } catch (e) { say(`  [${list.name}] ✗ 접속 실패: ${e.cause ? e.cause.code || e.cause.message : e.message}`); }
  }
}

async function probeBoards() {
  for (const [tag, lists] of [['yangsansj', B.YANGSANSJ_LISTS], ['ysjob', B.YANGSAN_JOBBOARD_LISTS]]) {
    for (const list of lists) {
      say(`\n■ ${list.name}`);
      try {
        const r = await get(list.url);
        save(`${tag}-list.html`, r.buf);
        const rows = B.parseBoardList(r.text, list.url);
        const newest = rows.map(x => x.date).filter(Boolean).sort().pop() || '(날짜 못 찾음)';
        say(`  HTTP ${r.status} (${r.ms}ms, ${r.buf.length}바이트) · 글 ${rows.length}개 · 가장 최근 ${newest}`);
        rows.slice(0, 8).forEach(x => say(`    ${x.date || '날짜?'} ${x.stateText || ''} ${x.title.slice(0, 50)}  → ${x.url.slice(0, 90)}`));
        if (!rows.length) say('    ✗ 목록에서 글을 찾지 못했습니다 → 저장된 파일을 보내 주세요');
        const posts = rows.some(x => x.date) ? rows.filter(x => x.date) : rows; // 메뉴 줄 말고 실제 글
        for (const [k, x] of posts.slice(0, 2).entries()) {
          try { const d = await get(x.url); save(`${tag}-detail-${k + 1}.html`, d.buf); const body = B.bodyOf(d.text); say(`    · 상세 HTTP ${d.status} · 본문 ${body.length}자 · 찾은 항목: ${Object.keys(extractFields(body)).join(',') || '없음'}`); }
          catch (e) { say(`    · 상세 ✗ ${e.message}`); }
        }
      } catch (e) { say(`  ✗ 접속 실패: ${e.cause ? e.cause.code || e.cause.message : e.message}`); }
    }
  }
}

async function probeSenuri() {
  say('\n■ 노인일자리 API (공공데이터포털 한국노인인력개발원)');
  const key = process.env.DATA_GO_KR_KEY;
  if (!key) return say('  - DATA_GO_KR_KEY 가 없어 건너뜀');
  try {
    const url = new URL('https://apis.data.go.kr/B552474/SenuriService/getJobList');
    let k = key; try { k = decodeURIComponent(key); } catch {}
    url.search = new URLSearchParams({ serviceKey: k, pageNo: '1', numOfRows: '100' });
    const r = await get(url);
    save('senuri-list.xml', r.buf);
    const p = parseResponse(r.text);
    const ys = p.items.filter(i => Object.values(i).join(' ').includes('양산'));
    say(`  HTTP ${r.status} (${r.ms}ms) · 전체 ${p.totalCount}건 중 1쪽 ${p.items.length}건 · '양산' 들어간 것 ${ys.length}건`);
    say(`  필드 이름: ${Object.keys(p.items[0] || {}).join(', ')}`);
  } catch (e) { say(`  ✗ ${e.code || ''} ${hide(e.message)}`); }
}

async function probeWork24() {
  say('\n■ 고용24 채용정보 API');
  const key = process.env.WORK24_API_KEY;
  if (!key) return say('  - WORK24_API_KEY 가 없어 건너뜀 (고용24 > OPEN-API 에서 채용정보 키 신청)');
  for (const region of [process.env.WORK24_REGION || '48330', '48000']) {
    try {
      const url = new URL('https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo210L01.do');
      url.search = new URLSearchParams({ authKey: key, callTp: 'L', returnType: 'XML', startPage: '1', display: '100', region });
      const r = await get(url);
      save(`work24-${region}.xml`, r.buf);
      const p = W.parseItems(r.text);
      const senior = p.items.filter(w => W.SENIOR_WORDS.test(Object.values(w).join(' ')));
      say(`  지역 ${region}: HTTP ${r.status} · 전체 ${p.total}건 · 1쪽 ${p.items.length}건 · 시니어 언급 ${senior.length}건`);
      if (p.items[0]) say(`  필드 이름: ${Object.keys(p.items[0]).join(', ')}`);
      if (!p.items.length) say(`  응답 앞부분: ${r.text.slice(0, 200).replace(/\s+/g, ' ')}`);
    } catch (e) { say(`  지역 ${region}: ✗ ${hide(e.message)}`); }
  }
}

(async () => {
  say(`다시 ON 사이트 점검 · ${new Date().toLocaleString('ko-KR')}`);
  await probeYangsan();
  await probeBoards();
  await probeSenuri();
  await probeWork24();
  fs.writeFileSync(path.join(out, 'report.txt'), lines.join('\n'));
  say(`\n결과를 ${out} 에 저장했습니다. 이 폴더를 압축해서 보내 주세요 (키는 들어 있지 않습니다).`);
})();
