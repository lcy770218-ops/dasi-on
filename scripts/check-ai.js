'use strict';
/* AI 자동 다듬기 연결 확인:  npm run check-ai
   .env 의 ANTHROPIC_API_KEY 로 예시 문장 하나를 다듬어 보고 결과를 보여 준다. (요청 1번 비용 발생) */
const fs = require('node:fs');
const path = require('node:path');
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
const { createPolisher } = require('../lib/polish');

(async () => {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log('✗ .env 에 ANTHROPIC_API_KEY 가 없습니다. 지금은 규칙 기반(오타 못 고침)으로 동작합니다.');
    process.exit(1);
  }
  const reasons = [];
  const p = createPolisher({ apiKey: process.env.ANTHROPIC_API_KEY, model: process.env.POLISH_MODEL, effort: process.env.POLISH_EFFORT, log: m => reasons.push(m) });
  if (p.mode !== 'ai') { console.log('✗ Anthropic SDK 가 없습니다. 먼저 npm install 을 실행하세요.'); process.exit(1); }
  const sample = '어 저는 그 시내뻐스 운전을 삼십년 했구요 음 무사고로 표장도 바닷어요 그리고 정비 자격쯩도 있어요';
  console.log(`모델 ${p.model}, effort ${p.effort} 로 시험합니다…\n입력: ${sample}`);
  const t = Date.now();
  const r = await p.polish(sample);
  console.log(`출력: ${r.text}\n방식: ${r.method === 'ai' ? 'AI' : '규칙 기반'} (${((Date.now() - t) / 1000).toFixed(1)}초)`);
  if (r.method !== 'ai') { console.log('✗ AI 호출에 실패했습니다:\n  ' + reasons.join('\n  ')); process.exit(1); }
  console.log('✓ AI 다듬기가 연결되었습니다. npm start 로 다시 켜면 앱에서 "AI가 다듬었어요"로 보입니다.');
})();
