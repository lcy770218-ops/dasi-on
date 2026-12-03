'use strict';
/*
 * 말로 입력한 경력 문장 "자동 다듬기"
 *  - ANTHROPIC_API_KEY 가 있으면 Claude 로 이력서 문체로 다듬는다 (method: 'ai')
 *  - 없거나 실패하면 규칙 기반으로 군말·말끝을 정리한다 (method: 'rule')
 * 어느 쪽이든 없는 사실을 지어내지 않는 것이 원칙이다.
 */

const SYSTEM = `당신은 시니어 구직자의 경력 소개를 다듬는 도우미입니다.
사용자가 말로 입력한 문장(음성 인식 결과라 군말, 반복, 띄어쓰기 오류가 있을 수 있음)을 받아,
구인자가 한눈에 읽을 수 있는 짧은 경력 소개로 고쳐 주세요.

지킬 것:
- 말한 내용에 없는 사실(기간, 직함, 자격, 수상 등)을 절대 추가하지 마세요. 확실하지 않으면 빼지 말고 그대로 두세요.
- 숫자는 아라비아 숫자로 (예: 삼십 년 → 30년).
- "어", "음", "그러니까" 같은 군말과 같은 말 반복은 지우세요.
- 이력서 문체의 짧은 구절로 쓰고, 여러 내용은 " · " 로 이어 주세요. 예: 시내버스 운전 30년 · 무사고 운전 표창 수상
- 첫 구절에 가장 중요한 일(직업·기간)을 두세요.
- 2줄 이내, 150자 이내.
- 다듬은 결과 문장만 출력하세요. 설명, 따옴표, 머리말은 쓰지 마세요.`;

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
  // "무사고로 표창" → "무사고 표창"
  t = t.replace(/(\S+?)(으로|로)\s+(표창|상)/g, '$1 $3');
  // 말끝 → 이력서 문체
  const endings = [
    [/받았(어요|습니다|지요|죠|고)/g, '받음'], [/했(어요|습니다|지요|죠|고)/g, '함'], [/있었(어요|습니다|지요|죠|고)/g, '있음'],
    [/있(어요|습니다)/g, '있음'], [/했었(어요|습니다)/g, '함'], [/(이에요|예요|입니다|이었어요|였어요|였습니다|이었습니다)/g, ''],
    [/(해요|합니다)/g, '함'], [/(돼요|됩니다)/g, '됨'], [/(이고요|고요)/g, '']
  ];
  for (const [re, to] of endings) t = t.replace(re, to);
  t = t.replace(/(표창|상|자격증|면허)(을|를)?\s*받음/g, '$1 수상').replace(/자격증 수상/g, '자격증 취득').replace(/면허 수상/g, '면허 취득');
  t = t.replace(/(자격증|면허)(이|가)?\s*있음/g, '$1 보유');
  // 문장 나누기 → " · " 로 잇기
  const parts = t.split(/[.!?。\n]+|,\s*|\s+(?:그리고|또|그래서|그다음에)\s+/)
    .map(s => s.replace(/\s+/g, ' ').trim().replace(/(\S)도 함$/, '$1').replace(/(을|를)?\s*함$/, '').trim())
    .filter(s => s.length > 1);
  const seen = new Set();
  const out = parts.filter(p => (seen.has(p) ? false : seen.add(p)));
  return out.join(' · ').slice(0, 200);
}

/* ---------- Claude ---------- */
function createPolisher({ apiKey, model, client, log = () => {} } = {}) {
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

  async function polish(text) {
    const input = String(text || '').trim().slice(0, 1000);
    if (input.length < 2) return { text: '', method: 'rule' };
    if (ai) {
      try {
        const res = await ai.beta.messages.create({
          model: useModel,
          max_tokens: 4000,
          output_config: { effort: 'low' }, // 짧은 문장 고치기라 낮은 노력으로 충분
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',              // 안전 분류기가 거절하면 서버가 다른 모델로 다시 시도
          system: SYSTEM,
          messages: [{ role: 'user', content: input }]
        });
        if (res.stop_reason !== 'refusal') {
          const out = res.content.filter(b => b.type === 'text').map(b => b.text).join('').trim().replace(/^["“'「]|["”'」]$/g, '');
          if (out) return { text: out.slice(0, 300), method: 'ai' };
        }
        log('자동 다듬기: 모델이 결과를 주지 않아 규칙 기반으로 대신합니다 (stop_reason=' + res.stop_reason + ')');
      } catch (e) {
        const mod = (() => { try { const m = require('@anthropic-ai/sdk'); return m.default || m; } catch { return null; } })();
        const kind = mod && e instanceof mod.RateLimitError ? '요청이 많음(429)' : mod && e instanceof mod.AuthenticationError ? 'API 키 오류' : mod && e instanceof mod.APIError ? `API 오류 ${e.status}` : '연결 오류';
        log(`자동 다듬기 실패 (${kind}): 규칙 기반으로 대신합니다. ${e.message}`);
      }
    }
    return { text: ruleBased(input), method: 'rule' };
  }
  return { polish, mode: ai ? 'ai' : 'rule', model: ai ? useModel : null };
}

module.exports = { createPolisher, ruleBased, SYSTEM };
