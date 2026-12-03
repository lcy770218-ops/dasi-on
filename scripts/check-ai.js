'use strict';
/* AI 자동 다듬기 연결 확인:  npm run check-ai
   .env 에 설정된 AI(Claude 또는 Gemini)로 예시 문장 하나를 다듬어 보고 결과를 보여 준다. */
const fs = require('node:fs');
const path = require('node:path');
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
const { createPolisher } = require('../lib/polish');
const env = process.env;
const sample = '어 저는 그 시내뻐스 운전을 삼십년 했구요 음 무사고로 표장도 바닷어요 그리고 정비 자격쯩도 있어요 회개 일도 조금 했고요';

async function listGeminiModels(key) {
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
    const data = await res.json();
    if (!res.ok) return console.log('  모델 목록도 받지 못했습니다: ' + ((data.error && data.error.message) || res.status));
    const names = (data.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /flash/i.test(m.name)).map(m => m.name.replace('models/', ''));
    console.log('  이 키로 쓸 수 있는 Flash 계열 모델:\n   ' + (names.join('\n   ') || '(없음)'));
    console.log('  위 이름 중 하나를 .env 의 GEMINI_MODEL= 에 넣어 보세요. 쉼표로 여러 개 적으면 차례로 시도합니다.');
  } catch (e) { console.log('  모델 목록 요청 실패: ' + e.message); }
}

(async () => {
  if (!env.ANTHROPIC_API_KEY && !env.GEMINI_API_KEY) {
    console.log('✗ .env 에 GEMINI_API_KEY (무료) 또는 ANTHROPIC_API_KEY (유료) 가 없습니다. 지금은 무료 자동 교정으로 동작합니다.');
    process.exit(1);
  }
  const reasons = [];
  const p = createPolisher({
    apiKey: env.ANTHROPIC_API_KEY, model: env.POLISH_MODEL, effort: env.POLISH_EFFORT,
    geminiKey: env.GEMINI_API_KEY, geminiModels: (env.GEMINI_MODEL || '').split(',').map(x => x.trim()).filter(Boolean),
    log: m => reasons.push(m)
  });
  const name = p.mode === 'ai' ? 'Claude' : p.mode === 'gemini' ? 'Gemini' : p.mode;
  console.log(`${name} (${p.model}) 로 시험합니다…\n입력: ${sample}`);
  const t = Date.now();
  const r = await p.polish(sample);
  console.log(`출력: ${r.text}\n방식: ${r.method === 'rule' ? '무료 자동 교정 (AI 실패)' : name + (r.engine ? ' / ' + r.engine : '')} (${((Date.now() - t) / 1000).toFixed(1)}초)`);
  if (r.method === 'rule') {
    console.log('✗ AI 호출에 실패했습니다:\n  ' + reasons.join('\n  '));
    if (p.mode === 'gemini') await listGeminiModels(env.GEMINI_API_KEY);
    process.exit(1);
  }
  console.log(`✓ ${name} 다듬기가 연결되었습니다. npm start 로 다시 켜면 앱에서 "AI가 다듬었어요"로 보입니다.`);
})();
