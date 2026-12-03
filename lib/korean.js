'use strict';
/*
 * 무료·오프라인 한국어 교정 (외부 서비스 없음)
 *  1) 자주 틀리는 말끝 바로잡기 (바닷어요 → 받았어요, 했슴니다 → 했습니다 …)
 *  2) 경력 낱말 사전 + 자모 거리: 소리가 비슷한 자음·모음이 틀린 낱말을 사전 낱말로 고친다
 *     (시내뻐스 → 시내버스, 표장 → 표창, 자격쯩 → 자격증, 운정 → 운전)
 *  3) 띄어쓰기: 사전 낱말이 둘로 쪼개진 경우 붙인다 (초등 학교 → 초등학교)
 * 사전에 없는 낱말은 건드리지 않는다. 고친 내역(fixes)을 함께 돌려줘 사용자가 확인할 수 있게 한다.
 */

/* ---------- 경력 낱말 사전 ---------- */
const LEXICON = `
운전 운전사 운전기사 기사 버스 시내버스 시외버스 고속버스 마을버스 관광버스 택시 개인택시 법인택시 화물차 트럭 덤프트럭 지게차 굴착기 포크레인 크레인 대형면허 운수 운송 배송 배달 택배 퀵서비스 무사고 표창 감사장 공로상 우수상 상장 훈장 포상 수상
교사 교수 강사 선생님 교감 교장 초등학교 중학교 고등학교 대학교 유치원 어린이집 학원 과외 방과후 독서 지도 학습 한글 수학 영어 국어 과학 음악 미술 체육 서예 한자 역사 상담 멘토 교육 강의 연수 담임 교직
공무원 군인 경찰 소방관 소방 직업군인 부사관 장교 행정 사무 경리 회계 총무 인사 비서 영업 판매 관리 관리자 부장 과장 차장 대리 주임 계장 팀장 실장 이사 대표 사장 상무 전무 감사 은행 은행원 보험 증권 세무 세무사 법무 등기 서류 문서 전산 컴퓨터 엑셀 타자 민원 접수 안내 창구
요리 요리사 조리 조리사 한식 양식 중식 일식 제과 제빵 제과제빵 바리스타 커피 식당 음식점 주방 급식 배식 반찬 김치 떡 도시락 영양사 위생 식품 식자재
간호 간호사 간호조무사 요양 요양보호사 사회복지사 사회복지 복지관 돌봄 보육 보육교사 간병 간병인 활동지원사 물리치료 상담사 말벗 노인 경로당
전기 전기기사 전기기능사 전공 배관 용접 용접공 목수 목공 미장 도배 타일 페인트 도장 건축 건설 토목 현장 현장소장 기계 정비 정비사 자동차 수리 설비 보일러 냉동 공조 승강기 엘리베이터 시설 시설관리 경비 경비원 보안 청원경찰 주차 미화 환경미화 청소 방역 소독 조경 원예 농사 농업 과수 축산 어업 양봉 화훼 텃밭 산림 숲
공장 생산 제조 포장 검수 품질 물류 창고 납품 재고 유통 마트 편의점 매장 가게 시장 판매원 계산 캐셔 진열
자격증 면허 운전면허 기능사 기사자격 산업기사 기술사 기능장 수료 졸업 학위 퇴직 정년 은퇴 근무 경력 경험 봉사 자원봉사 재능기부 일 년 개월 동안
관광 해설 해설사 문화해설사 통역 번역 안내원 가이드 사진 촬영 공연 노래 악기 연주 그림 공예 수선 재봉 미용 이용 미용사 세탁 수공예
`.trim().split(/\s+/);
const LEX = new Set(LEXICON);

/* ---------- 자모 ---------- */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const isHangul = ch => { const c = ch.charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3; };
function jamo(ch) {
  const c = ch.charCodeAt(0) - 0xAC00;
  return [CHO[Math.floor(c / 588)], JUNG[Math.floor((c % 588) / 28)], JONG[c % 28]];
}
// 소리가 비슷해서 자주 헷갈리는 짝 (음성 인식·자판 오타): 바꾸는 비용을 낮춘다
const SIMILAR = [
  'ㄱㄲㅋ', 'ㄷㄸㅌ', 'ㅂㅃㅍ', 'ㅅㅆ', 'ㅈㅉㅊ', 'ㄴㄹ', 'ㅇㅎ',
  'ㅐㅔ', 'ㅒㅖ', 'ㅚㅙㅞ', 'ㅓㅗ', 'ㅕㅛ', 'ㅢㅣ', 'ㅡㅜ',
  ' ㅇㄴㅁ', 'ㄷㅅㅆㅈㅊㅌㅎ', 'ㄱㄲㅋ', 'ㅂㅍ', 'ㄹㄺㄼ'
];
function subCost(a, b) {
  if (a === b) return 0;
  for (const g of SIMILAR) if (g.includes(a) && g.includes(b)) return 0.5;
  return 1;
}
function wordDistance(a, b) {
  // 같은 글자 수만 비교 (자모 단위 치환 비용 합)
  if (a.length !== b.length) return Infinity;
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    if (!isHangul(a[i]) || !isHangul(b[i])) return Infinity;
    const x = jamo(a[i]), y = jamo(b[i]);
    let s = 0; for (let k = 0; k < 3; k++) s += subCost(x[k], y[k]);
    if (s > 1) return Infinity; // 한 글자에서 많이 다르면 다른 낱말
    d += s;
  }
  return d;
}
const BY_LEN = new Map();
for (const w of LEX) { if (!BY_LEN.has(w.length)) BY_LEN.set(w.length, []); BY_LEN.get(w.length).push(w); }

function bestMatch(stem) {
  if (stem.length < 2 || LEX.has(stem) || ![...stem].every(isHangul)) return null;
  const limit = stem.length >= 3 ? 1 : 0.5; // 두 글자 낱말은 비슷한 소리 한 군데만 허용
  let best = null, bestD = Infinity, tie = false;
  for (const w of BY_LEN.get(stem.length) || []) {
    const d = wordDistance(stem, w);
    if (d < bestD) { best = w; bestD = d; tie = false; } else if (d === bestD) tie = true;
  }
  return best && bestD <= limit && !tie ? best : null;
}

/* ---------- 조사 떼기 ---------- */
const PARTICLES = ['으로부터', '에서부터', '이라도', '까지도', '에서는', '으로는', '에서', '으로', '부터', '까지', '이랑', '하고', '처럼', '보다', '에게', '한테', '은', '는', '이', '가', '을', '를', '도', '로', '에', '와', '과', '의', '만', '랑'];
function splitParticle(tok) {
  for (const p of PARTICLES) if (tok.length > p.length + 1 && tok.endsWith(p)) return [tok.slice(0, -p.length), p];
  return [tok, ''];
}

/* ---------- 말끝 오타 ---------- */
const ENDING_FIXES = [
  [/바닷|바닸|받앗/g, '받았'], [/햇(?=어|습|고|다|는|지|으)/g, '했'], [/잇(?=어|습|고|다|는|지|으)/g, '있'],
  [/엇(?=어요|습니다|고요|다)/g, '었'], [/앗(?=어요|습니다|고요|다)/g, '았'],
  [/슴니다/g, '습니다'], [/읍니다/g, '습니다'], [/(했|있|없|었|았)구요/g, '$1고요'], [/됬/g, '됐'], [/되요/g, '돼요'],
  [/할께요/g, '할게요'], [/(했|있)엇/g, '$1었'], [/했엇/g, '했었'], [/몇일/g, '며칠'], [/어떻해/g, '어떡해'],
  [/금새/g, '금세'], [/일일히/g, '일일이'], [/깨끗히/g, '깨끗이']
];

/** 문장 전체 교정 → { text, fixes: [{from,to}] } */
function correct(input) {
  let t = String(input || '');
  const fixes = [];
  for (const [re, to] of ENDING_FIXES) {
    t = t.replace(re, (m, ...g) => {
      const out = typeof to === 'string' ? to.replace(/\$(\d)/g, (_, i) => g[i - 1]) : to;
      if (out !== m) fixes.push({ from: m, to: out });
      return out;
    });
  }
  // 띄어쓰기: 사전 낱말이 둘로 쪼개진 경우 (초등 학교 → 초등학교)
  let toks = t.split(/(\s+)/);
  for (let i = 0; i + 2 < toks.length; i += 2) {
    const a = toks[i], b = toks[i + 2];
    if (!a || !b || LEX.has(a)) continue;
    const [bs, bp] = splitParticle(b);
    if (LEX.has(a + bs) || LEX.has(a + b)) {
      const merged = LEX.has(a + b) ? a + b : a + bs + bp;
      fixes.push({ from: `${a} ${b}`, to: merged });
      toks.splice(i, 3, merged); i -= 2;
    }
  }
  // 낱말 오타 (조사는 떼고 줄기만 비교, 붙여 쓴 두 낱말도 앞/뒤를 나눠 비교)
  toks = toks.map(tok => {
    if (!tok.trim()) return tok;
    const lead = tok.match(/^[^가-힣]*/)[0], tail = tok.match(/[^가-힣]*$/)[0];
    const core = tok.slice(lead.length, tok.length - tail.length);
    if (!core) return tok;
    const [stem, part] = splitParticle(core);
    let fixed = bestMatch(stem);
    if (!fixed && stem.length >= 4) {
      for (let k = 2; k <= stem.length - 2 && !fixed; k++) {
        const L = stem.slice(0, k), R = stem.slice(k);
        const fl = LEX.has(L) ? L : bestMatch(L), fr = LEX.has(R) ? R : bestMatch(R);
        if (fl && fr && (fl !== L || fr !== R)) fixed = fl + fr;
      }
    }
    if (fixed && fixed !== stem) { fixes.push({ from: stem, to: fixed }); return lead + fixed + part + tail; }
    return tok;
  });
  return { text: toks.join(''), fixes };
}

module.exports = { correct, wordDistance, bestMatch, LEX };
