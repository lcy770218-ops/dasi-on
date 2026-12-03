'use strict';
/*
 * 일자리 공고를 모은다 (양산시청·노인일자리창출지원센터·양산시 구인정보·노인일자리 API·고용24).
 *
 *   node scripts/collect.js                               → 모으기만 (data/ 에 저장)
 *   node scripts/collect.js --out jobs.json               → 모은 결과를 파일로 (GitHub Actions 가 쓰는 방식)
 *   node scripts/collect.js --prev jobs.json --out jobs.json
 *                                                         → 지난 결과에서 이어서 (실패한 출처는 지난 공고 유지)
 *   node scripts/collect.js --push https://내앱주소        → 모은 뒤 서버로 올리기 (.env 의 ADMIN_TOKEN)
 *
 * 키(.env 또는 환경변수): DATA_GO_KR_KEY(노인일자리), WORK24_API_KEY(고용24). 양산시청 쪽은 키가 필요 없다.
 */
const fs = require('node:fs');
const path = require('node:path');
const { buildCollector } = require('../lib/sources');
const { fileStorage } = require('../lib/storage');

const root = path.join(__dirname, '..');
require('../lib/env').loadEnv(root);
const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const pushUrl = opt('--push'), outFile = opt('--out'), prevFile = opt('--prev');
const token = opt('--token') || process.env.ADMIN_TOKEN;

(async () => {
  if (pushUrl && !token) { console.error('서버로 올리려면 .env 에 서버와 같은 ADMIN_TOKEN 을 넣거나 --token 을 붙여 주세요.'); process.exit(1); }
  const dataDir = path.resolve(root, process.env.DATA_DIR || 'data');
  const storage = fileStorage(dataDir);
  // 지난 결과에서 이어서: 수집기가 실패한 출처의 공고를 유지하도록 지난 묶음을 넣어 둔다
  if (prevFile && fs.existsSync(prevFile)) {
    try { const prev = JSON.parse(fs.readFileSync(prevFile, 'utf8')); await storage.write('multi-cache', prev); console.log(`지난 결과 ${prev.jobs ? prev.jobs.length : 0}건에서 이어서 모읍니다 (${prev.updatedAt || '?'})`); }
    catch (e) { console.log('지난 결과를 읽지 못해 처음부터 모읍니다: ' + e.message); }
  }
  const env = process.env;
  const col = buildCollector({ storage, log: console.log, apiKey: env.DATA_GO_KR_KEY, regionKeyword: env.REGION_KEYWORD, yangsan: env.YANGSAN_DISABLE !== '1',
    work24Key: env.WORK24_API_KEY, work24Region: env.WORK24_REGION, work24AnyAge: env.WORK24_INCLUDE_ANY_AGE === '1' });
  await col.init();
  console.log('수집 출처: ' + col.status().all.map(x => `${x.name}${x.hasKey ? '' : '(키 없음)'}`).join(', ') + '\n공고를 모으는 중… (처음에는 몇 분 걸릴 수 있어요)');
  const snap = await col.refresh();
  for (const x of Object.values(snap.sources)) console.log(`  ${x.ok ? '✓' : '✗'} ${x.name}: ${x.ok ? x.count + '건' : x.error}`);
  if (outFile) {
    const file = path.resolve(outFile);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(Object.assign({}, snap, { via: 'github' }), null, 1));
    console.log(`결과를 ${file} 에 저장했습니다: ${snap.jobs.length}건`);
  }
  // 모든 출처가 실패하면 실패로 끝낸다 (GitHub Actions 에 빨간 표시로 보이게)
  if (!Object.values(snap.sources).some(x => x.ok)) { console.error('모든 출처에서 모으지 못했습니다.'); process.exit(2); }
  if (!pushUrl) return console.log(`완료: ${snap.jobs.length}건.`);
  if (!snap.jobs.length) { console.error('올릴 공고가 없습니다.'); process.exit(1); }
  const res = await fetch(pushUrl.replace(/\/+$/, '') + '/api/admin/jobs', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
    body: JSON.stringify({ updatedAt: snap.updatedAt, jobs: snap.jobs, sources: snap.sources })
  }).catch(e => ({ ok: false, status: 0, json: async () => ({ message: e.message }) }));
  const out = await res.json().catch(() => ({}));
  if (!res.ok) { console.error(`서버로 올리지 못했습니다 (HTTP ${res.status}): ${out.message || out.error || ''}`); process.exit(1); }
  console.log(`서버에 올렸습니다: ${out.count}건 (${out.updatedAt} 기준)`);
})();
