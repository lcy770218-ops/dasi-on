'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { hwpxText } = require('../lib/hwpx');
const Y = require('../lib/sources/yangsan');
const W = require('../lib/sources/work24');
const { createMultiCollector } = require('../lib/sources');
const { memoryStorage } = require('../lib/storage');

const fx = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));
const NOW = new Date('2026-11-27T03:00:00Z');

test('hwpx 첨부에서 본문 글자 꺼내기 (ZIP + section XML)', () => {
  const t = hwpxText(fx('sample.hwpx'));
  assert.match(t, /^2026년 하반기 공공근로 사업 참여자 모집 공고/);
  assert.match(t, /만 18세 이상 69세 이하 근로능력자/);  // 한 문단의 여러 <hp:t> 를 잇기
  assert.match(t, /시급 10,320원 & 부대경비/);          // &amp; 풀기
  assert.throws(() => hwpxText(Buffer.from('HWP Document File V5')), /ZIP 형식이 아닙니다/); // 예전 .hwp
});

test('양산시청 목록: data-action 상세 주소, 일자리 공고만 남기기', () => {
  const rows = Y.parseList(fx('yangsan-list.html').toString(), 'https://www.yangsan.go.kr/portal/saeol/gosi/list.do?mid=0102010000');
  assert.equal(rows.length, 4);
  assert.equal(rows[0].id, '80412');
  assert.equal(rows[0].url, 'https://www.yangsan.go.kr/portal/saeol/gosi/view.do?notAncmtMgtNo=80412&mid=0102010000');
  assert.equal(rows[0].date, '20261120');
  const kept = rows.filter(r => Y.JOB_WORDS.test(r.title) && !Y.NOISE_WORDS.test(r.title)).map(r => r.title);
  assert.deepEqual(kept, ['2027년 상반기 공공근로 사업 참여자 모집 공고', '어린이 등하교 안전지킴이 참여자 모집']); // 도시계획 고시·합격자 발표 제외
});

test('양산시청 상세: 본문(중첩 div 포함)·첨부 → 마감·인원·급여·연령·시간·전화 추출', () => {
  const d = Y.parseDetail(fx('yangsan-detail-text.html').toString(), 'https://www.yangsan.go.kr/portal/saeol/gosi/view.do?notAncmtMgtNo=80412');
  assert.match(d.body, /8\. 문의 : 일자리경제과 055-392-2581/); // 안쪽 div 까지
  assert.equal(d.attachments[0].name, '공고문.hwpx');
  assert.equal(d.attachments[0].url, 'https://www.yangsan.go.kr/common/file/download.do?atchFileId=FILE_1&fileSn=0');
  const job = Y.toJob({ id: '80412', title: '2027년 상반기 공공근로 사업 참여자 모집 공고', url: 'u', date: '20261120' }, { text: d.body, attachments: d.attachments }, '양산시청 고시·공고', NOW);
  assert.equal(job.status, '모집중');
  assert.equal(job.deadline, '20261207');
  assert.equal(job.people, 300);
  assert.equal(job.pay, '시급 10,320원');
  assert.equal(job.who, '만 18~70세');
  assert.equal(job.phone, '055-392-2581');
  assert.deepEqual(job.days, ['월', '화', '수', '목', '금']);
  assert.equal(job.slot, '종일'); // 09:00~15:00 (6시간, 낮 시간 걸침)
});

test('양산시청 수집: 본문이 짧으면 hwpx 첨부를 읽어 항목을 채움, 목록 실패는 오류로', async () => {
  const pages = {
    'list.do': fx('yangsan-list.html'), '80412': fx('yangsan-detail-text.html'), '80390': fx('yangsan-detail-short.html'), 'FILE_2': fx('sample.hwpx')
  };
  const fetchImpl = async (url) => {
    const k = Object.keys(pages).find(k => String(url).includes(k));
    if (!k) return { ok: false, status: 404, headers: new Map(), arrayBuffer: async () => new ArrayBuffer(0) };
    const buf = pages[k];
    return { ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' }, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) };
  };
  const src = Y.createYangsanSource({ fetchImpl, lists: [{ name: '고시·공고', url: 'https://www.yangsan.go.kr/portal/saeol/gosi/list.do?mid=0102010000' }] });
  const r = await src.collect();
  assert.equal(r.jobs.length, 2);
  const guard = r.jobs.find(j => j.sourceId === '80390');
  assert.equal(guard.textFrom, 'hwpx');
  assert.equal(guard.people, 344); assert.equal(guard.phone, '055-392-2581');
  const bad = Y.createYangsanSource({ fetchImpl: async () => { throw new Error('ECONNREFUSED'); } });
  await assert.rejects(bad.collect(), e => e.code === 'YANGSAN_UNREACHABLE');
});

test('고용24: 시니어를 분명히 언급한 공고만 (나이 무관은 설정 시에만, 확인 안내 붙임)', () => {
  const { total, items } = W.parseItems(fx('work24-list.xml').toString());
  assert.equal(total, 3); assert.equal(items.length, 3);
  const jobs = items.map(w => W.toJob(w, false, NOW)).filter(Boolean);
  assert.deepEqual(jobs.map(j => j.title), ['아파트 경비원 모집 (60세 이상 우대)']);
  assert.equal(jobs[0].region, '물금읍'); assert.equal(jobs[0].deadline, '20261220'); assert.equal(jobs[0].status, '모집중');
  const withAny = items.map(w => W.toJob(w, true, NOW)).filter(Boolean);
  assert.equal(withAny.length, 2);
  assert.match(withAny[1].who, /전화로 확인/);
  assert.throws(() => W.parseItems('<error>인증키가 유효하지 않습니다</error>'), /고용24 오류/);
});

test('여러 출처 수집: 실패한 출처는 지난 공고 유지, 중복 제거, 출처별 상태', async () => {
  let fail = false;
  const a = { id: 'yangsan', name: '양산시청', needsKey: false, collect: async () => { if (fail) throw new Error('막힘'); return { jobs: [{ id: 'ys-1', title: '공공근로 모집', org: '양산시', source: 'yangsan' }] }; } };
  const b = { id: 'senuri', name: '노인일자리', needsKey: true, hasKey: () => true, collect: async () => ({ jobs: [{ id: 's-1', title: '공공근로  모집', org: '양산시', source: 'senuri' }, { id: 's-2', title: '경로당 급식', org: '복지관', source: 'senuri' }] }) };
  const c = { id: 'work24', name: '고용24', needsKey: true, hasKey: () => false, collect: async () => { throw new Error('쓰이면 안 됨'); } };
  const col = createMultiCollector({ sources: [a, b, c], storage: memoryStorage() });
  const s1 = await col.refresh();
  assert.deepEqual(s1.jobs.map(j => j.id), ['ys-1', 's-2']);   // 같은 제목·기관은 하나만
  assert.equal(s1.sources.work24, undefined);                  // 키 없는 출처는 안 돌림
  fail = true;
  const s2 = await col.refresh();
  assert.equal(s2.sources.yangsan.ok, false);
  assert.ok(s2.jobs.some(j => j.id === 'ys-1'));              // 실패해도 지난 공고 유지
  assert.equal(col.error(), null);                             // 한 곳이라도 성공하면 전체 오류 아님
});

test('양산노인일자리창출지원센터 취업정보: 진행상황 열, 짧은 제목, 센터 연락처 기본값', async () => {
  const B = require('../lib/sources/board');
  const rows = B.parseBoardList(fx('yangsansj-list.html').toString(), 'https://yangsansj.or.kr/yss/work/w03.do');
  assert.deepEqual(rows.filter(r => r.date).map(r => [r.title, r.date, r.stateText]), [['미화직 모집', '20261127', '모집중'], ['조리사 모집', '20261127', '모집중'], ['경비직 모집', '20261002', '마감']]);
  assert.equal(rows.find(r => r.date).url, 'https://yangsansj.or.kr/yss/work/w03.do?mode=view&idx=40211'); assert.ok(!rows.some(r => r.title === '구인/구직')); // 표가 있으면 메뉴 <li> 는 읽지 않는다
  const fetchImpl = async url => { const b = String(url).includes('mode=view') ? fx('yangsansj-detail.html') : fx('yangsansj-list.html'); return { ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' }, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  const src = B.createBoardSource({ id: 'yangsansj', name: '센터', lists: B.YANGSANSJ_LISTS, fetchImpl, defaults: { phone: '055-392-5651', who: '어르신 대상' } });
  const { jobs, report } = await src.collect(NOW);
  assert.equal(jobs.length, 3); assert.equal(report[0].stale, false);
  const j = jobs[0];
  assert.equal(j.status, '모집중'); assert.equal(j.statusGuessed, false);
  assert.equal(j.pay, '월 900,000원'); assert.equal(j.who, '만 60세 이상'); assert.equal(j.region, '물금읍');
  assert.deepEqual(j.days, ['월', '화', '수', '목', '금']); assert.equal(j.slot, '오전');
  assert.equal(j.phone, '055-392-5651');                 // 공고에 번호가 없으면 센터 번호
  assert.equal(jobs[2].status, '모집마감');                // '마감' 열
});

test('센터 상세 표(실제 구조) → 근무지역·연령·급여·시간·지원방법, 양산시청 첨부 goDownload 주소', async () => {
  const B = require('../lib/sources/board');
  const P = B.pairsOf(fx('yangsansj-detail-table.html').toString());
  assert.equal(P['모집직종'], '생산직'); assert.equal(P['근무지역'], '산막공단'); assert.equal(P['연령'], '60~62');
  const list = '<table><tbody><tr><td>1</td><td><a href="/yss/work/w03_dtl.do?pNum=1568">생산직 모집</a></td><td>관리자</td><td>2026-12-03</td><td>모집중</td></tr></tbody></table>';
  const fetchImpl = async url => { const b = String(url).includes('pNum') ? fx('yangsansj-detail-table.html') : Buffer.from(list); return { ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' }, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  const { jobs } = await B.createBoardSource({ id: 'yangsansj', name: '센터', lists: B.YANGSANSJ_LISTS, fetchImpl, defaults: { phone: '055-392-5651' } }).collect(new Date('2026-12-03T03:00:00Z'));
  const j = jobs[0];
  assert.equal(j.sourceId, '1568'); assert.equal(j.addr, '산막공단'); assert.equal(j.who, '만 60~62세');
  assert.equal(j.pay, '시급 10,320원'); assert.equal(j.people, 1); assert.match(j.timeText, /06:00~15:00/);
  assert.match(j.apply, /전화문의/); assert.ok(!/물금읍/.test(j.region || ''));   // 꼬리말 주소에 끌리지 않음
  const d = Y.parseDetail(`<div class="bod_view"><div class="view_cont">본문</div><a href="#" onclick="goDownload('공고문.hwpx', '공고문_1.hwpx', '/ntishome/file/upload/ofr/ofr/20261202'); return false;" class="download"><span>공고문.hwpx</span></a></div>`, 'https://www.yangsan.go.kr/portal/saeol/gosi/view.do');
  assert.equal(d.attachments.length, 1);
  assert.match(d.attachments[0].url, /^https:\/\/eminwon\.yangsan\.go\.kr\/emwp\/jsp\/ofr\/FileDown\.jsp\?user_file_nm=/);
  assert.ok(Y.NOISE_WORDS.test('2027년 양산시 산림사업의 관리업무대행자 모집 공고'));
});

test('노인일자리 수행기관 게시판: 표+메뉴 섞인 목록, fView POST 상세, 잘린 제목, 참여자 모집만', async () => {
  const B = require('../lib/sources/board');
  const list = `<ul class="lnb"><li><a href="/bbs/bbs01/list.do">공지사항</a></li><li><a href="/bbs/bbs16/list.do">채용공고</a></li>
  <li><table class="tblst"><tbody>
  <tr><td>810</td><td class="left"><a href="javascript:fView('949','N','0')"> [모집] 2027년 노인일자리 및 사회활동지원사업 참여자모집&nbsp;</a></td><td>2026-11-24</td><td>관리자</td></tr>
  <tr><td>809</td><td class="left"><a href="javascript:fView('948','N','0')"> 2027년 기간제근로자(노인일자리 담당자) 채용 공고</a></td><td>2026-11-23</td><td>관리자</td></tr>
  <tr><td>808</td><td class="left"><a href="javascript:fView('947','N','0')"> 2027년 양산노인일자리창출지원센터 노인일자리 및 사회 ..</a></td><td>2026-11-22</td><td>관리자</td></tr>
  <tr><td>700</td><td class="left"><a href="javascript:fView('700','N','0')"> 2026년 노인일자리 참여자 모집</a></td><td>2025-11-20</td><td>관리자</td></tr>
  </tbody></table></li></ul>`;
  const url = 'https://yscswc.or.kr/bbs/bbs01/list.do';
  const rows = B.parseBoardList(list, url);
  assert.equal(rows.length, 4);
  assert.equal(rows[0].postUrl, 'https://yscswc.or.kr/bbs/bbs01/view.do');
  assert.equal(rows[0].form, 'board_no=949&fix_yn=N&board_id=bbs01&page_index=1');
  const seen = [];
  const detail = no => no === '947' ? '<span class="tit">2027년 양산노인일자리창출지원센터 노인일자리 및 사회활동지원사업 참여자 모집</span><table><tr><th>작성자</th><td>관리자</td><th>등록일</th><td>2026-11-22</td><th>조회수</th><td>3</td></tr><tr><td class="left cont">모집기간: 2026. 11. 22. ~ 12. 10.</td></tr></table>'
    : `<span class="tit">글 ${no}</span><table><tr><th>작성자</th><td>관리자</td><th>등록일</th><td>2026-11-24</td><th>조회수</th><td>9</td></tr><tr><td class="left cont">&nbsp;<img src="a.jpg"></td></tr></table><div class="lnb">메뉴 글자 가득 메뉴 글자 가득 메뉴 글자 가득 메뉴 글자 가득</div>`;
  const fetchImpl = async (u, opt) => { seen.push(opt.body || u); const b = Buffer.from(opt.body ? detail(opt.body.match(/board_no=(\d+)/)[1]) : list); return { ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' }, arrayBuffer: async () => b }; };
  const src = B.createBoardSource({ id: 'yscswc', name: '양산시노인복지관', lists: [{ name: '공지', url }], keep: B.PARTICIPANT_KEEP, drop: B.STAFF_DROP, maxAgeDays: 120, fetchImpl, defaults: { phone: '055-367-9789', note: '원문 확인' } });
  const { jobs } = await src.collect(new Date('2026-12-03T03:00:00Z'));
  assert.deepEqual(jobs.map(j => j.title), ['[모집] 2027년 노인일자리 및 사회활동지원사업 참여자모집', '2027년 양산노인일자리창출지원센터 노인일자리 및 사회활동지원사업 참여자 모집']);
  assert.ok(!seen.some(b => /board_no=948|board_no=700/.test(b))); // 담당자 채용·120일 지난 글은 상세도 안 연다
  assert.equal(jobs[0].note, '원문 확인'); // 본문이 이미지뿐이면 메뉴 글자 대신 안내 문구
  assert.equal(jobs[0].url, url); // POST 로만 열리는 글은 목록 주소로
  assert.equal(jobs[1].deadline, '20261210');
  assert.equal(jobs[0].phone, '055-367-9789');
});

test('공고문 PDF: 글자 꺼내기 → 접수기간·인원·급여·자격·시간·전화 (본문이 그림뿐인 게시판도 PDF 로 채움)', async () => {
  const { pdfText } = require('../lib/pdf');
  const { extractFields } = require('../lib/extract');
  const t = await pdfText(fx('notice-sample.pdf'));
  assert.match(t, /시험사업단 참여자 모집 공고/);
  const f = extractFields(t, { year: 2026 });
  assert.equal(f.deadline, '20261211'); assert.equal(f.period, '2026.11.30 ~ 2026.12.11'); // '접수기간 및 방법' 제목이 아니라 아래 '기 간' 줄
  assert.equal(f.people, 1250); assert.equal(f.pay, '시급 10,700원'); assert.equal(f.who, '만 65세 이상');
  assert.equal(f.timeText, '월 21~30시간 정도(1일 3시간)'); assert.equal(f.workPeriod, '11개월'); assert.equal(f.phone, '055-372-1321');

  const B = require('../lib/sources/board');
  const list = '<table><tr><td>1</td><td><a href="/board.php?type=notice&amp;id=9">2027년 노인 일자리 및 사회활동 지원사업 시험사업단 참여자 모집 공고</a></td><td>2026.11.24</td></tr></table>';
  const detail = '<h1 class="page-title">2027년 노인 일자리 및 사회활동 지원사업 시험사업단 참여자 모집 공고</h1><p>첨부파일: <a href="/uploads/boards/x.pdf">시험_참여자_모집공고.pdf</a> <a href="/uploads/boards/y.pdf">참여신청서.pdf</a></p><div class="board-content"><p><img src="data:image/jpeg;base64,AAAA"></p></div>';
  const got = [];
  const fetchImpl = async u => { got.push(String(u)); const b = /x\.pdf/.test(u) ? fx('notice-sample.pdf') : Buffer.from(/id=9/.test(u) ? detail : list); return { ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' }, arrayBuffer: async () => b }; };
  const src = B.createBoardSource({ id: 'yscsc', name: '시험클럽', lists: [{ name: '공지', url: 'https://club.example/board.php?type=notice' }], keep: B.PARTICIPANT_KEEP, drop: B.STAFF_DROP, fetchImpl, defaults: { phone: '055-000-0000', note: '첨부 확인' } });
  const { jobs } = await src.collect(new Date('2026-12-03T03:00:00Z'));
  assert.equal(jobs.length, 1);
  const j = jobs[0];
  assert.ok(!got.some(u => /y\.pdf/.test(u))); // 신청서 양식이 아니라 공고문 PDF 를 읽는다
  assert.equal(j.pay, '시급 10,700원'); assert.equal(j.who, '만 65세 이상'); assert.equal(j.people, 1250);
  assert.equal(j.deadline, '20261211'); assert.equal(j.status, '모집중'); assert.equal(j.statusGuessed, false);
  assert.equal(j.attachments.length, 2);
  assert.match(j.note, /시험사업단 참여자 모집 공고/);
});

test('양산시청 상세: 제목 아래 담당 부서·연락처를 읽고, 접수 시간을 근무시간으로 착각하지 않는다', () => {
  const d = Y.parseDetail(fx('yangsan-detail-meta.html').toString(), 'https://www.yangsan.go.kr/portal/saeol/gosi/view.do');
  assert.deepEqual(d.meta, { dept: '동면', phone: '055-392-7104', clerk: '김지윤' });
  const j = Y.toJob({ id: '80578', title: '2027년 동면 공중화장실 기간제 근로자 채용 공고', date: '20261201', url: 'u' }, { text: d.body, attachments: d.attachments, meta: d.meta }, '양산시청', new Date('2026-12-03T03:00:00Z'));
  assert.equal(j.phone, '055-392-7104'); assert.equal(j.clerk, '동면 김지윤'); assert.equal(j.org, '양산시 동면');
  assert.equal(j.timeText, ''); assert.equal(j.slot, null); // "5. 접수기간 : … 09:00~18:00" 은 접수 시간
  assert.equal(j.people, 11); assert.equal(j.deadline, '20261210');
  assert.equal(j.attachments.length, 1);
});

test('양산시청: 첨부를 못 읽은 공고는 기억해 두었다가 다음 수집에서 첨부만 다시 읽는다', async () => {
  const { memoryStorage: mem } = require('../lib/storage');
  const storage = mem();
  const list = fx('yangsan-list.html');
  let attachOk = false; const hits = [];
  const fetchImpl = async url => {
    url = String(url); hits.push(url);
    if (/FileDown|\.hwpx/i.test(url)) { if (!attachOk) throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } }); const b = fx('notice-sample.pdf'); return { ok: true, status: 200, headers: { get: () => 'application/pdf' }, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; }
    const b = /view\.do/.test(url) ? Buffer.from(fx('yangsan-detail-meta.html').toString().replace(/<div class="view_cont">[\s\S]*?<\/div>/, '<div class="view_cont">채용 공고입니다. 붙임 참조</div>')) : list;
    return { ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' }, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
  };
  const one = [{ name: '시험', urls: ['https://www.yangsan.go.kr/portal/saeol/gosi/list.do?mid=0102010000'] }];
  const s1 = Y.createYangsanSource({ fetchImpl, storage, lists: one, maxDetails: 1 }); await s1.init();
  const r1 = await s1.collect();
  if (!r1.jobs.length) return; // 목록 시험 자료에 최근 일자리 글이 없으면 건너뜀
  assert.equal(r1.jobs[0].textFrom, 'page'); assert.equal(r1.jobs[0].pay, '');
  assert.equal(r1.jobs[0].phone, '055-392-7104');
  attachOk = true; hits.length = 0;
  const s2 = Y.createYangsanSource({ fetchImpl, storage, lists: one, maxDetails: 1 }); await s2.init();
  const r2 = await s2.collect();
  assert.ok(!hits.some(u => /view\.do/.test(u))); // 상세 쪽은 다시 받지 않고
  assert.notEqual(r2.jobs[0].textFrom, 'page'); assert.equal(r2.jobs[0].pay, '시급 10,700원'); // 첨부만 다시 읽어 급여를 채움
});
