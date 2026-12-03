'use strict';
/*
 * 노인일자리 공고를 이 컴퓨터에서 모은다. (서버에서 공공데이터 호출이 막힐 때 쓰는 예비 방법)
 *
 *   node scripts/collect.js                          → 모으기만 (data/ 에 저장)
 *   node scripts/collect.js --push https://내앱주소   → 모은 뒤 서버로 올리기 (.env 의 ADMIN_TOKEN 사용)
 *
 * .env 에 DATA_GO_KR_KEY 가 있어야 한다. 서버에 올릴 때는 서버와 같은 ADMIN_TOKEN 이 필요하다.
 */
const fs = require('node:fs');
const path = require('node:path');
const { buildCollector } = require('../lib/sources');
const { fileStorage } = require('../lib/storage');

const root = path.join(__dirname, '..');
require('../lib/env').loadEnv(root);
const args = process.argv.slice(2);
const pushIdx = args.indexOf('--push');
const pushUrl = pushIdx >= 0 ? args[pushIdx + 1] : null;
const token = (args.includes('--token') ? args[args.indexOf('--token') + 1] : null) || process.env.ADMIN_TOKEN;

(async () => {
  if (pushUrl && !token) { console.error('서버로 올리려면 .env 에 서버와 같은 ADMIN_TOKEN 을 넣거나 --token 을 붙여 주세요.'); process.exit(1); }
  const storage = fileStorage(path.resolve(root, process.env.DATA_DIR || 'data'));
  const env = process.env;
  const col = buildCollector({ storage, log: console.log, apiKey: env.DATA_GO_KR_KEY, regionKeyword: env.REGION_KEYWORD, yangsan: env.YANGSAN_DISABLE !== '1',
    work24Key: env.WORK24_API_KEY, work24Region: env.WORK24_REGION, work24AnyAge: env.WORK24_INCLUDE_ANY_AGE === '1' });
  await col.init();
  console.log('수집 출처: ' + col.status().all.map(x => `${x.name}${x.hasKey ? '' : '(키 없음)'}`).join(', ') + '\n공고를 모으는 중… (처음에는 몇 분 걸릴 수 있어요)');
  let snap;
  snap = await col.refresh();
  for (const [id, x] of Object.entries(snap.sources)) console.log(`  ${x.ok ? '✓' : '✗'} ${x.name}: ${x.ok ? x.count + '건' : x.error}`);
  if (!snap.jobs.length) { console.error('모은 공고가 없습니다.'); process.exit(1); }
  if (!pushUrl) return console.log(`완료: ${snap.jobs.length}건. 서버로 올리려면 --push 주소 를 붙여 다시 실행하세요.`);
  const res = await fetch(pushUrl.replace(/\/+$/, '') + '/api/admin/jobs', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
    body: JSON.stringify({ updatedAt: snap.updatedAt, jobs: snap.jobs, sources: snap.sources })
  }).catch(e => ({ ok: false, status: 0, json: async () => ({ message: e.message }) }));
  const out = await res.json().catch(() => ({}));
  if (!res.ok) { console.error(`서버로 올리지 못했습니다 (HTTP ${res.status}): ${out.message || out.error || ''}`); process.exit(1); }
  console.log(`서버에 올렸습니다: ${out.count}건 (${out.updatedAt} 기준)`);
})();
