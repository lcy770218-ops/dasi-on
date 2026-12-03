'use strict';
/*
 * 여러 출처를 한 번에 모으는 수집기.
 *   - senuri  : 한국노인인력개발원 노인 구인정보 API (PPT 02 '노인 일자리 지원센터' 쪽 공고가 모이는 곳) — 키 필요
 *   - yangsan : 양산시청 고시·공고 / 채용안내 (PPT 01·03) — 키 필요 없음
 *   - work24  : 고용24 채용정보 API (PPT 04) — 키 필요
 * 한 출처가 실패하면 그 출처의 지난번 공고를 그대로 둔다(한 곳이 막혀도 목록이 통째로 비지 않게).
 * 서버(server.js)가 쓰는 수집기 모양(init/refresh/snapshot/error/hasKey/load)을 그대로 따른다.
 */
const norm = s => String(s || '').replace(/\s|[()[\]·.,\-]/g, '').toLowerCase();

function createMultiCollector({ sources, storage, log = () => {} }) {
  let state = null;   // { updatedAt, jobs, sources: { id: { name, ok, count, error, at, report } } }
  let running = null, lastError = null;
  const enabled = () => sources.filter(s => !s.needsKey || (s.hasKey && s.hasKey()));

  async function init() {
    for (const s of sources) if (s.init) { try { await s.init(); } catch (e) { log(`${s.name} 준비 실패: ${e.message}`); } }
    if (storage) { try { state = await storage.read('multi-cache'); } catch {} }
  }

  async function doRefresh() {
    const prev = (state && state.sources) || {};
    const byId = {}, info = {};
    for (const s of enabled()) {
      const t = Date.now();
      try {
        const r = await s.collect();
        byId[s.id] = r.jobs;
        info[s.id] = { name: s.name, ok: true, count: r.jobs.length, at: new Date().toISOString(), seconds: Math.round((Date.now() - t) / 1000), report: r.report || [] };
        log(`수집 완료 - ${s.name}: ${r.jobs.length}건 (${Math.round((Date.now() - t) / 1000)}초)`);
      } catch (e) {
        // 실패하면 지난번 공고 유지
        byId[s.id] = ((state && state.jobs) || []).filter(j => j.source === s.id);
        info[s.id] = Object.assign({}, prev[s.id] || {}, { name: s.name, ok: false, error: (e.code ? e.code + ': ' : '') + e.message, failedAt: new Date().toISOString(), count: byId[s.id].length });
        log(`수집 실패 - ${s.name}: ${e.code || ''} ${e.message}`);
      }
    }
    // 같은 공고가 두 출처에 있으면 하나만 (제목+기관이 같은 것)
    const seen = new Set(), jobs = [];
    for (const id of ['yangsan', 'yangsansj', 'senuri', 'ysjob', 'work24', ...Object.keys(byId)]) {
      for (const j of byId[id] || []) { const k = norm(j.title) + '|' + norm(j.org); if (seen.has(k) || seen.has(j.id)) continue; seen.add(k); seen.add(j.id); jobs.push(j); }
      delete byId[id];
    }
    state = { updatedAt: new Date().toISOString(), jobs, sources: info, via: 'server' };
    lastError = Object.values(info).some(x => x.ok) ? null : Object.assign(new Error(Object.values(info).map(x => x.error).join(' / ') || '수집할 출처가 없습니다'), { code: 'ALL_SOURCES_FAILED' });
    if (storage) { try { await storage.write('multi-cache', state); } catch (e) { log('공고 저장 실패: ' + e.message); } }
    return state;
  }

  return {
    init,
    refresh() { if (!running) running = doRefresh().finally(() => { running = null; }); return running; },
    // 공고가 하나라도 있을 때만 '실제 공고'로 쓴다 (없으면 화면은 예시 데이터)
    snapshot: () => (state && state.jobs && state.jobs.length ? state : null),
    status: () => ({ updatedAt: state && state.updatedAt, via: state && state.via, sources: (state && state.sources) || {}, enabled: enabled().map(s => s.id), all: sources.map(s => ({ id: s.id, name: s.name, needsKey: s.needsKey, hasKey: !s.needsKey || !!(s.hasKey && s.hasKey()) })) }),
    error: () => lastError,
    hasKey: () => enabled().length > 0,
    isRunning: () => !!running,
    /** 미리 모아 둔 결과(GitHub jobs.json)를 받아 넣기 */
    async load(snap) {
      state = Object.assign({ sources: {} }, snap, { via: snap.via || 'upload' });
      lastError = null;
      if (storage) { try { await storage.write('multi-cache', state); } catch {} }
      return state;
    }
  };
}

/** 노인일자리 API 수집기를 출처 모양으로 감싼다 */
function senuriSource(collector) {
  return {
    id: 'senuri', name: '노인일자리 (한국노인인력개발원)', needsKey: true, hasKey: () => collector.hasKey(),
    init: () => collector.init && collector.init(),
    async collect() {
      const st = await collector.refresh();
      const jobs = st.jobs.map(j => Object.assign({ sourceName: '노인일자리여기', url: '' }, j, { source: 'senuri' }));
      return { jobs, report: [{ list: '노인 구인정보 API', rows: st.scanned, open: st.openScanned, jobRows: jobs.length }] };
    }
  };
}

/** 설정값으로 수집기 만들기 (서버와 scripts/collect.js 가 같이 쓴다) */
function buildCollector({ storage, log = () => {}, apiKey, regionKeyword, yangsan = true, work24Key, work24Region, work24AnyAge, fetchImpl }) {
  const { createCollector } = require('../senuri');
  const { createYangsanSource } = require('./yangsan');
  const { createWork24Source } = require('./work24');
  const sources = [senuriSource(createCollector({ key: apiKey, keyword: regionKeyword || '양산', storage, log, fetchImpl: fetchImpl || fetch }))];
  if (yangsan) {
    const { createBoardSource, YANGSANSJ_LISTS, YANGSAN_JOBBOARD_LISTS, WELFARE_SOURCES, PARTICIPANT_KEEP, STAFF_DROP } = require('./board');
    sources.push(createYangsanSource({ storage, log, fetchImpl: fetchImpl || fetch }));
    sources.push(createBoardSource({ id: 'yangsansj', name: '양산노인일자리창출지원센터', orgName: '양산노인일자리창출지원센터', lists: YANGSANSJ_LISTS, log, fetchImpl: fetchImpl || fetch, maxDetails: 30,
      defaults: { who: '어르신 대상 (센터 취업알선)', apply: '양산노인일자리창출지원센터에 전화 문의 후 방문', phone: '055-392-5651', clerk: '양산노인일자리창출지원센터' } }));
    sources.push(createBoardSource({ id: 'ysjob', name: '양산시청 구인정보', orgName: '양산 지역 업체', lists: YANGSAN_JOBBOARD_LISTS, seniorOnly: true, log, fetchImpl: fetchImpl || fetch }));
    // 노인일자리 수행기관 게시판 (양산시 복지포털 '노인일자리' 안내에 나온 기관들). 어르신 참여자 모집 글만 남긴다
    for (const w of WELFARE_SOURCES) sources.push(createBoardSource({ id: w.id, name: w.name, orgName: w.name, lists: w.lists, keep: PARTICIPANT_KEEP, drop: STAFF_DROP, maxAgeDays: 120, staleDays: 400, gapMs: 700, maxDetails: 10, defaults: w.defaults, log, fetchImpl: fetchImpl || fetch }));
  }
  sources.push(createWork24Source({ key: work24Key, region: work24Region || '48330', includeAnyAge: !!work24AnyAge, log, fetchImpl: fetchImpl || fetch }));
  return createMultiCollector({ sources, storage, log });
}

module.exports = { createMultiCollector, senuriSource, buildCollector };
