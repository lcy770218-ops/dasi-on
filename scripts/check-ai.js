'use strict';
/* AI 자동 다듬기 연결 확인:  npm run check-ai
   .env 에 설정된 AI(Claude 또는 Gemini)로 예시 문장 하나를 다듬어 보고 결과를 보여 준다. */
const fs = require('node:fs');
const path = require('node:path');
const envInfo = require('../lib/env').loadEnv(path.join(__dirname, '..'));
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
    console.log('✗ AI 키를 찾지 못했습니다. 지금은 무료 자동 교정으로 동작합니다.\n');
    console.log('찾아본 파일: ' + envInfo.file);
    if (!envInfo.exists) {
      console.log('→ 이 위치에 .env 파일이 없습니다.');
      const txt = envInfo.nearby.find(f => /^\.env\.txt$/i.test(f));
      if (txt) console.log(`→ 대신 "${txt}" 파일이 있습니다. 메모장이 .txt 를 붙인 것입니다. 이름을 .env 로 바꿔 주세요:\n     ren ${txt} .env`);
      else if (envInfo.nearby.length) console.log('→ 이 폴더에 있는 비슷한 파일: ' + envInfo.nearby.join(', ') + '\n   .env.example 을 복사해 이름을 .env 로 만들어 주세요:\n     copy .env.example .env');
      else console.log('→ .env.example 을 복사해 .env 를 만들어 주세요:  copy .env.example .env');
      const parent = path.join(__dirname, '..', '..', '.env');
      if (fs.existsSync(parent)) console.log('→ 한 단계 위 폴더에 .env 가 있습니다 (' + parent + '). 그 파일을 이 폴더로 옮겨 주세요.');
    } else {
      const n = envInfo.counts.GEMINI_API_KEY || 0;
      if (!n) console.log('→ .env 안에 GEMINI_API_KEY= 줄이 없습니다. 아래처럼 한 줄 추가해 주세요:\n     GEMINI_API_KEY=복사한키');
      else console.log(`→ GEMINI_API_KEY= 줄이 ${n}개 있지만 값이 비어 있습니다. = 바로 뒤에 키를 붙여 넣고 저장했는지 확인해 주세요.`);
    }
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
