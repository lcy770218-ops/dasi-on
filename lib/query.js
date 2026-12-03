'use strict';
/*
 * 말로 인재 찾기: "20년 정도 운전한 경력 있는 40세 이상 남자 찾아줘"
 *   → { keywords: ['운전'], minYears: 20, minAge: 40, maxAge: null, genderAsked: true }
 * AI(설정된 엔진)가 있으면 JSON 으로 정리하게 하고, 없거나 실패하면 규칙으로 정리한다.
 * 성별은 검색 조건으로 쓰지 않는다 (채용에서 성별 차별 금지). 말에 있으면 안내만 한다.
 */
const { LEX } = require('./korean');
const { CATEGORIES } = require('./categories');

const QUERY_PROMPT = `시니어 구인자가 말로 한 "사람 찾기" 요청을 검색 조건 JSON 으로 바꾸세요.
입력은 음성 인식 결과라 오타와 군말이 있을 수 있습니다.

출력 형식 (JSON 하나만, 설명 없이):
{"keywords": ["경력에 나올 핵심 낱말 1~3개"], "minYears": 숫자 또는 null, "minAge": 숫자 또는 null, "maxAge": 숫자 또는 null, "genderAsked": true 또는 false}

규칙:
- keywords: 직업·기술·일 이름만 (예: 운전, 버스, 교사, 조리, 경비, 전기). "경력", "경험", "사람", "분", "찾아줘" 같은 말은 넣지 마세요. 오타는 바로잡으세요 (운정 → 운전).
- minYears: 경력 기간 조건. "20년 정도", "20년 넘게", "20년 이상" → 20. 기간 말이 없으면 null.
- minAge / maxAge: 나이 조건. "40세 이상"·"마흔 넘은" → minAge 40. "60대" → minAge 60, maxAge 69. "65세 이하" → maxAge 65. 없으면 null.
- genderAsked: 남자/여자/남성/여성/할아버지/할머니 같은 성별 조건을 말했으면 true. (성별은 검색에 쓰지 않으니 값은 넣지 마세요.)
- 말하지 않은 조건은 만들지 마세요.

예시
입력: 이십년 정도 운전한 경력있는 사십세 이상의 남자를 찾아줘
출력: {"keywords":["운전"],"minYears":20,"minAge":40,"maxAge":null,"genderAsked":true}
입력: 60대 요양보호사 경험 있는 분
출력: {"keywords":["요양보호사"],"minYears":null,"minAge":60,"maxAge":69,"genderAsked":false}`;

/* ---------- 한국어 숫자 → 아라비아 숫자 ---------- */
const SINO = { '일': 1, '이': 2, '삼': 3, '사': 4, '오': 5, '육': 6, '칠': 7, '팔': 8, '구': 9 };
const NATIVE_TENS = { '열': 10, '스물': 20, '스무': 20, '서른': 30, '마흔': 40, '쉰': 50, '예순': 60, '일흔': 70, '여든': 80, '아흔': 90 };
const NATIVE_ONES = { '한': 1, '하나': 1, '두': 2, '둘': 2, '세': 3, '셋': 3, '네': 4, '넷': 4, '다섯': 5, '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9 };
function sinoToNum(w) {
  let total = 0, cur = 0;
  for (const c of w) {
    if (c in SINO) cur = SINO[c];
    else if (c === '백') { total += (cur || 1) * 100; cur = 0; }
    else if (c === '십') { total += (cur || 1) * 10; cur = 0; }
    else return null;
  }
  return total + cur;
}
function normalizeNumbers(t) {
  return String(t)
    // 고유어: 마흔 다섯 살, 서른 해
    .replace(/(열|스물|스무|서른|마흔|쉰|예순|일흔|여든|아흔)\s*(하나|한|둘|두|셋|세|넷|네|다섯|여섯|일곱|여덟|아홉)?\s*(?=살|해|년|세)/g, (m, a, b) => String(NATIVE_TENS[a] + (b ? NATIVE_ONES[b] : 0)))
    // 한자어: 이십 년, 사십세, 육십대
    .replace(/([일이삼사오육칠팔구]?십[일이삼사오육칠팔구]?|[일이삼사오육칠팔구]?백[일이삼사오육칠팔구십]*)\s*(?=년|세|살|대)/g, m => { const v = sinoToNum(m.trim()); return v ? String(v) : m; })
    .replace(/(\d+)\s*해/g, '$1년');
}

/* ---------- 규칙 정리 ---------- */
const STOP = new Set(['경력', '경험', '일', '년', '동안', '근무', '사람', '분', '이상', '정도', '졸업', '수료', '퇴직', '정년', '은퇴', '자격증', '면허']);
function ruleParse(text) {
  const t = normalizeNumbers(text);
  const f = { keywords: [], minYears: null, minAge: null, maxAge: null, genderAsked: /남자|남성|여자|여성|할아버지|할머니|아저씨|아주머니/.test(t) };
  let m;
  if ((m = t.match(/(\d{1,2})\s*년\s*(?:이상|넘게|넘는|넘은|정도|가까이|쯤|넘|동안|간|된|경력|의|은|도|을|을\s*한|한|했|일한|근무한)?/)) && !/(19|20)\d{2}\s*년/.test(m[0])) f.minYears = +m[1];
  if ((m = t.match(/(\d)0\s*대\s*(이상|부터|넘은)?/))) { f.minAge = +m[1] * 10; if (!m[2]) f.maxAge = +m[1] * 10 + 9; }
  if ((m = t.match(/(\d{2})\s*(?:세|살)\s*(이상|넘은|넘는|넘|부터|위|초과)/))) f.minAge = +m[1];
  if ((m = t.match(/(\d{2})\s*(?:세|살)\s*(이하|미만|아래|까지|안\s*넘)/))) f.maxAge = +m[1];
  if (f.minAge == null && f.maxAge == null && (m = t.match(/(\d{2})\s*(?:세|살)/))) f.minAge = +m[1];
  // 낱말: 경력 낱말 사전에 있는 것 (긴 낱말 먼저, 겹치는 짧은 낱말은 빼기)
  const words = [...LEX].filter(w => w.length >= 2 && !STOP.has(w) && t.includes(w)).sort((a, b) => b.length - a.length);
  for (const w of words) if (!f.keywords.some(k => k.includes(w)) && f.keywords.length < 3) f.keywords.push(w);
  return f;
}

function clean(f) {
  const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n) : null; };
  const out = {
    keywords: (Array.isArray(f.keywords) ? f.keywords : []).map(k => String(k).replace(/[^가-힣a-zA-Z0-9]/g, '').slice(0, 15)).filter(k => k.length >= 1 && !STOP.has(k)).slice(0, 3),
    minYears: num(f.minYears, 1, 70), minAge: num(f.minAge, 18, 100), maxAge: num(f.maxAge, 18, 100),
    genderAsked: !!f.genderAsked
  };
  if (out.minAge && out.maxAge && out.minAge > out.maxAge) out.maxAge = null;
  return out;
}

/** 화면에 보여 줄 조건 글자 */
function describe(f) {
  const chips = [];
  for (const k of f.keywords) chips.push({ key: 'kw:' + k, label: k });
  if (f.minYears) chips.push({ key: 'minYears', label: `경력 ${f.minYears}년 이상` });
  if (f.minAge && f.maxAge) chips.push({ key: 'age', label: `${f.minAge}~${f.maxAge}세` });
  else if (f.minAge) chips.push({ key: 'minAge', label: `${f.minAge}세 이상` });
  else if (f.maxAge) chips.push({ key: 'maxAge', label: `${f.maxAge}세 이하` });
  const notes = f.genderAsked ? ['성별로는 찾지 않아요. 채용에서 성별로 사람을 가리는 것은 법으로 금지되어 있어요.'] : [];
  return { chips, notes };
}

function createQueryParser(polisher, log = () => {}) {
  return async function parse(text) {
    const input = String(text || '').trim().slice(0, 300);
    if (!input) return Object.assign({ filters: clean({}), method: 'rule' }, describe(clean({})));
    let filters = null, method = 'rule';
    if (polisher && polisher.ask && polisher.mode !== 'rule') {
      const r = await polisher.ask(QUERY_PROMPT, input, { label: '말로 인재 찾기', json: true });
      if (r) {
        try {
          const j = JSON.parse(r.text.replace(/^```(?:json)?|```$/g, '').trim());
          filters = clean(j); method = r.method;
          // AI 가 낱말을 못 뽑았으면 규칙으로 보충
          if (!filters.keywords.length) filters.keywords = clean(ruleParse(input)).keywords;
        } catch (e) { log('말로 인재 찾기: AI 답을 읽지 못해 규칙으로 정리합니다. ' + e.message); }
      }
    }
    if (!filters) filters = clean(ruleParse(input));
    return Object.assign({ filters, method }, describe(filters));
  };
}

/** 경력 글에서 햇수 (가장 큰 값, 4자리 연도는 제외) */
function talentYears(t) {
  const src = `${t.note || ''} ${t.text || ''}`;
  let best = null;
  for (const m of normalizeNumbers(src).matchAll(/(?<!\d)(\d{1,2})\s*년/g)) best = Math.max(best || 0, +m[1]);
  return best;
}

module.exports = { createQueryParser, ruleParse, normalizeNumbers, clean, describe, talentYears, QUERY_PROMPT, CATEGORY_NAMES: CATEGORIES.map(c => c.name) };
