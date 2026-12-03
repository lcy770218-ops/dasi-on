'use strict';
/*
 * 말로 입력한 경력 문장 "자동 다듬기"
 *  - ANTHROPIC_API_KEY 가 있으면 Claude 로 이력서 문체로 다듬는다 (method: 'ai')
 *  - 없거나 실패하면 규칙 기반으로 군말·말끝을 정리한다 (method: 'rule')
 * 어느 쪽이든 없는 사실을 지어내지 않는 것이 원칙이다.
 */

const { correct } = require('./korean');

const SYSTEM = `당신은 시니어 구직자의 경력 소개를 다듬는 한국어 편집자입니다.
입력은 어르신이 휴대폰 음성 인식이나 자판으로 입력한 글이라 오타, 잘못 알아들은 말, 띄어쓰기 오류, 군말, 반복이 많습니다.
이를 구인자가 한눈에 읽을 수 있는 짧은 경력 소개로 고쳐 주세요.

해야 할 일:
1. 오타와 맞춤법, 띄어쓰기를 바로잡으세요. (예: 시내뻐스 → 시내버스, 자격쯩 → 자격증, 햇어요 → 했어요)
2. 음성 인식이 비슷한 소리로 잘못 적은 낱말은, 일 이야기라는 맥락에 맞는 낱말로 고치세요. (예: 표장 → 표창, 운정 → 운전)
3. "어", "음", "그러니까", "저기" 같은 군말과 같은 말 반복을 지우세요.
4. 숫자는 아라비아 숫자로 쓰세요. (삼십 년, 서른 해 → 30년)
5. 이력서 문체의 짧은 구절로 쓰고 여러 내용은 " · " 로 이으세요. 가장 중요한 일(직업·기간)을 맨 앞에 두세요.
6. 2줄, 150자 이내로 쓰세요.

가장 중요한 규칙 — 내용을 더하지 마세요:
- 잘못 적힌 낱말을 바로잡는 것만 하고, 말하지 않은 정보는 한 글자도 덧붙이지 마세요.
- 종류·분야·회사·직함을 말하지 않았으면 채우지 마세요. "정비 자격증"은 "정비 자격증"으로 두고 "자동차정비 자격증"처럼 바꾸지 마세요.
- "조금", "잠깐" 같은 정도 표현은 살리세요. ("조금 했다" → "일부 경험")
- 다른 직무 이름을 끌어오지 마세요. 한 가지 일만 말했으면 한 가지만 쓰세요.
- 어떤 낱말인지 맥락으로도 알 수 없으면 지우지 말고 들은 대로 두세요.
- 설명, 따옴표, 머리말 없이 다듬은 결과만 출력하세요.

예시
입력: 어 저는 그 시내뻐스 운전을 삼십년 했구요 음 무사고로 표장도 바닷어요
출력: 시내버스 운전 30년 · 무사고 운전 표창 수상

입력: 초등 학교 선생님으로 서른 다섯해 있었고 퇴직하고 도서관에서 독서지도 봉사 하고있어요
출력: 초등학교 교사 35년 · 퇴직 후 도서관 독서 지도 봉사 중

입력: 식당 주방에서 이십년 일했고 조리사 자격쯩 잇습니다 김치 담그는거 잘해요
출력: 식당 주방 조리 20년 · 조리사 자격증 보유 · 김치 담그기 능숙`;

/* ---------- 규칙 기반 (API 키가 없을 때) ---------- */
const KNUM = { '일': 1, '이': 2, '삼': 3, '사': 4, '오': 5, '육': 6, '칠': 7, '팔': 8, '구': 9 };
function sino(t) {
  let total = 0, cur = 0;
  for (const c of t) {
    if (c in KNUM) cur = KNUM[c];
    else if (c === '백') { total += (cur || 1) * 100; cur = 0; }
    else if (c === '십') { total += (cur || 1) * 10; cur = 0; }
    else return null;
  }
  return total + cur;
}
const NATIVE_TENS = { '열': 10, '스물': 20, '서른': 30, '마흔': 40, '쉰': 50, '예순': 60 };
const NATIVE_ONES = { '한': 1, '두': 2, '세': 3, '네': 4, '다섯': 5, '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9 };

function ruleBased(input) {
  let t = String(input || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  // 군말
  t = t.replace(/(^|\s)(어+|음+|에+|아+|그+|저기|뭐냐|뭐지|있잖아요?|그러니까|그니까|막|좀|이제|인제)(?=[\s,.]|$)/g, ' ');
  // 주어 ("저는", "제가")
  t = t.replace(/(^|\s)(저는|제가|나는|내가)(?=\s)/g, ' ');
  // 같은 낱말 반복 ("운전 운전을")
  t = t.replace(/(\S+)\s+\1(?=\s|$)/g, '$1');
  // 한자어 숫자 + 년/개월/살 → 아라비아 숫자 ("삼십 년" → "30년")
  t = t.replace(/([일이삼사오육칠팔구십백]+)\s*(년|개월|살|명|대)/g, (m, n, u) => { const v = sino(n); return v ? `${v}${u}` : m; });
  // 고유어 숫자 + 해/년 ("서른 해" → "30년")
  t = t.replace(/(열|스물|서른|마흔|쉰|예순)\s*(한|두|세|네|다섯|여섯|일곱|여덟|아홉)?\s*(해|년)/g, (m, a, b) => `${NATIVE_TENS[a] + (b ? NATIVE_ONES[b] : 0)}년`);
  t = t.replace(/(\d+)\s+(년|개월)/g, '$1$2');
  // "OO을 30년 했어요" → "OO 30년"
  t = t.replace(/(\S+?)(을|를)\s*(\d+년)\s*(동안|정도|가까이|넘게)?\s*(했|일했|근무했|다녔)\S*/g, '$1 $3.');
  // "OO로 30년 일했어요" → "OO 30년"
  t = t.replace(/(\S+?)(으로|로)\s*(\d+년)\s*(동안|정도|가까이|넘게)?\s*(일했|근무했|있었)\S*/g, '$1 $3.');
  // "식당에서 20년 일했고" → "식당 20년"
  t = t.replace(/(\S+?)에서\s*(\d+년)\s*(동안|정도|가까이|넘게)?\s*(일했|근무했|일하|근무하)\S*/g, '$1 $2.');
  // 자주 쓰는 말 → 이력서 표현
  t = t.replace(/(학교|초등학교|중학교|고등학교)\s*선생님/g, '$1 교사')
    .replace(/퇴직하고|은퇴하고|정년퇴직하고/g, '퇴직 후')
    .replace(/(\S+?)\s*하고\s*있(어요|습니다|음|고요)/g, '$1 중')
    .replace(/([가-힣]+)는\s*(거|것)(을|를|도)?\s*잘\s*(해요|합니다|하고요|함|해)/g, '$1기 능숙')
    .replace(/(\S+)(을|를)?\s*잘\s*(해요|합니다|함)/g, '$1 능숙');
  // "무사고로 표창" → "무사고 표창"
  t = t.replace(/(\S+?)(으로|로)\s+(표창|상)/g, '$1 $3');
  // 말끝 → 이력서 문체
  const endings = [
    [/받았(어요|습니다|지요|죠|고요|고)/g, '받음'], [/했(어요|습니다|지요|죠|고요|고)/g, '함'], [/있었(어요|습니다|지요|죠|고요|고)/g, '있음'],
    [/있(어요|습니다)/g, '있음'], [/했었(어요|습니다)/g, '함'], [/(이에요|예요|입니다|이었어요|였어요|였습니다|이었습니다)/g, ''],
    [/(해요|합니다)/g, '함'], [/(돼요|됩니다)/g, '됨'], [/(이고요|고요)/g, '']
  ];
  for (const [re, to] of endings) t = t.replace(re, to);
  t = t.replace(/(표창|상|감사장|공로상)(을|를|도)?\s*받음/g, '$1 수상').replace(/(자격증|면허)(을|를|도)?\s*(받음|땀|취득함)/g, '$1 취득').replace(/자격증 수상/g, '자격증 취득').replace(/면허 수상/g, '면허 취득');
  t = t.replace(/(자격증|면허)(이|가|도)?\s*있음/g, '$1 보유');
  t = t.replace(/(보유|수상|취득|능숙)\s+(?=[가-힣])/g, '$1. '); // 한 항목이 끝나면 나눈다
  // 문장 나누기 → " · " 로 잇기
  const parts = t.split(/[.!?。\n]+|,\s*|\s+(?:그리고|또|그래서|그다음에)\s+/)
    .map(s => s.replace(/\s+/g, ' ').trim().replace(/(\S)도 함$/, '$1').replace(/(을|를)?\s*함$/, '').trim())
    .filter(s => s.length > 1);
  const seen = new Set();
  const out = parts.filter(p => (seen.has(p) ? false : seen.add(p)));
  return out.join(' · ').slice(0, 200);
}

/* ---------- Claude ---------- */
/** 무료 교정 + 정리: 오타(사전·자모 비교) → 군말·숫자·말끝 정리 */
function freePolish(input) {
  const c = correct(input);
  return { text: ruleBased(c.text), method: 'rule', fixes: c.fixes };
}

/*
 * 구글 Gemini (무료 사용량). REST 로 직접 호출: POST /v1beta/models/{model}:generateContent
 * 무료 사용분은 구글이 입력·출력을 제품 개선에 쓰고 사람이 검토할 수 있으므로 경력 문장만 보낸다 (이름·번호 없음).
 * 하루 한도가 작아 429 가 나면 다음 모델(Flash-Lite)로, 그래도 안 되면 무료 자동 교정으로 넘어간다.
 */
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
async function callGemini({ key, model, text, fetchImpl, system = SYSTEM, json = false }) {
  const res = await fetchImpl(GEMINI_BASE + encodeURIComponent(model) + ':generateContent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    signal: AbortSignal.timeout(12000), // 혼잡할 때 오래 붙잡혀 있지 않고 다음 모델로
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: Object.assign({ temperature: 0.2, maxOutputTokens: 2048 }, json ? { responseMimeType: 'application/json' } : {})
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error((data.error && data.error.message) || 'HTTP ' + res.status); e.status = res.status; throw e; }
  const cand = (data.candidates || [])[0];
  if (!cand || !cand.content) { const e = new Error('응답 없음 (' + ((data.promptFeedback && data.promptFeedback.blockReason) || (cand && cand.finishReason) || '알 수 없음') + ')'); e.status = 200; throw e; }
  return (cand.content.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
}

function createPolisher({ apiKey, model, effort, client, geminiKey, geminiModels, ollamaUrl, ollamaModel, fetchImpl = fetch, log = () => {} } = {}) {
  const gModels = (geminiModels && geminiModels.length ? geminiModels : ['gemini-flash-lite-latest', 'gemini-flash-latest']);
  let ai = client || null;
  if (!ai && apiKey) {
    try {
      const mod = require('@anthropic-ai/sdk');
      const Anthropic = mod.default || mod;
      ai = new Anthropic({ apiKey, timeout: 30000, maxRetries: 2 });
    } catch (e) {
      log('자동 다듬기: @anthropic-ai/sdk 를 불러오지 못해 규칙 기반으로 동작합니다 (npm install 필요). ' + e.message);
    }
  }
  const useModel = model || 'claude-opus-5-5';
  // 오타·잘못 알아들은 말을 맥락으로 고치려면 low 는 부족해서 medium (Claude Opus 5.5 의 기본값)
  const useEffort = ['low', 'medium', 'high', 'xhigh', 'max'].includes(effort) ? effort : 'medium';

  /**
   * 설정된 AI 에 묻기: Claude → Gemini(모델 차례로) → 내 컴퓨터 AI. 모두 안 되면 null.
   * 다듬기와 인재 검색 조건 정리가 같이 쓴다.
   */
  async function ask(system, input, { label = '자동 다듬기', json = false } = {}) {
    if (ai) {
      try {
        const res = await ai.beta.messages.create({
          model: useModel,
          max_tokens: 4000,
          output_config: { effort: useEffort },
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',              // 안전 분류기가 거절하면 서버가 다른 모델로 다시 시도
          system,
          messages: [{ role: 'user', content: input }]
        });
        if (res.stop_reason !== 'refusal') {
          const out = res.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
          if (out) return { text: out, method: 'ai' };
        }
        log(`${label}: 모델이 결과를 주지 않아 다음 방법으로 대신합니다 (stop_reason=${res.stop_reason})`);
      } catch (e) {
        const mod = (() => { try { const m = require('@anthropic-ai/sdk'); return m.default || m; } catch { return null; } })();
        const kind = mod && e instanceof mod.RateLimitError ? '요청이 많음(429)' : mod && e instanceof mod.AuthenticationError ? 'API 키 오류' : mod && e instanceof mod.APIError ? `API 오류 ${e.status}` : '연결 오류';
        log(`${label} 실패 (${kind}): 다음 방법으로 대신합니다. ${e.message}`);
      }
    }
    if (geminiKey) {
      for (const gm of gModels) {
        try {
          const out = await callGemini({ key: geminiKey, model: gm, text: input, fetchImpl, system, json });
          if (out) return { text: out, method: 'gemini', engine: gm };
        } catch (e) {
          const keyProblem = e.status === 400 || e.status === 401 || e.status === 403;
          const why = e.status === 429 ? '무료 한도 초과' : keyProblem ? 'API 키 또는 요청 오류' : e.status === 404 ? '모델 이름을 찾을 수 없음' : e.status >= 500 ? '구글 쪽 혼잡' : '응답 없음/연결 오류';
          log(`${label}: Gemini(${gm}) 실패 - ${why}. ${e.message}`);
          if (keyProblem) break; // 키 문제는 다른 모델로 바꿔도 같음. 나머지(혼잡·한도·시간 초과)는 다음 모델로
        }
      }
    }
    if (ollamaUrl) {
      try {
        const res = await fetchImpl(ollamaUrl.replace(/\/+$/, '') + '/api/chat', {
          method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(90000),
          body: JSON.stringify(Object.assign({ model: ollamaModel || 'exaone3.5:7.8b', stream: false, options: { temperature: 0.2 },
            messages: [{ role: 'system', content: system }, { role: 'user', content: input }] }, json ? { format: 'json' } : {}))
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        const out = String((data.message && data.message.content) || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
        if (out) return { text: out, method: 'local-ai' };
      } catch (e) {
        log(`${label}: 내 컴퓨터 AI(Ollama)에 연결하지 못해 다음 방법으로 대신합니다. ${e.message}`);
      }
    }
    return null;
  }

  async function polish(text) {
    const input = String(text || '').trim().slice(0, 1000);
    if (input.length < 2) return { text: '', method: 'rule' };
    // 내 컴퓨터 AI 는 작은 모델이라 사전 교정을 먼저 거친 문장을 보낸다
    const pre = !ai && !geminiKey && ollamaUrl ? correct(input) : null;
    const r = await ask(SYSTEM, pre ? pre.text : input);
    if (r) {
      const out = r.text.split(/\n/).filter(Boolean).slice(0, 2).join(' ').replace(/^["“'「]|["”'」]$/g, '').slice(0, 300);
      if (out) return Object.assign({ text: out, method: r.method, fixes: pre ? pre.fixes : [] }, r.engine ? { engine: r.engine } : {});
    }
    return freePolish(input);
  }
  const mode = ai ? 'ai' : geminiKey ? 'gemini' : ollamaUrl ? 'local-ai' : 'rule';
  return { polish, ask, mode, model: ai ? useModel : geminiKey ? gModels.join(' → ') : ollamaUrl ? (ollamaModel || 'exaone3.5:7.8b') : null, effort: useEffort };
}

module.exports = { createPolisher, ruleBased, freePolish, callGemini, SYSTEM };
