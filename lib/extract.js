'use strict';
/*
 * 공고 본문(글자)에서 앱이 보여 줄 항목을 찾는다: 접수 마감일, 모집 인원, 급여, 연령 자격, 근무 기간·시간, 문의 전화.
 * PPT 14쪽 문제 3 "급여·모집기간 누락": 목록에는 없어도 본문·첨부에는 적혀 있는 경우가 많아 여기서 찾아낸다.
 * 못 찾은 항목은 비워 두고(지어내지 않음) 화면에서 "공고에서 확인"과 원문 링크로 안내한다.
 */

// 라벨 뒤의 값 한 줄: "□ 접수기간 : 2026. 7. 10.(목) ~ 7. 16.(수)" / "3. 모집인원: 18명" / "○ 임금 - 시급 10,320원"
function labeled(text, labels) {
  const re = new RegExp(`(?:^|\\n)\\s*(?:[□■○●◎◇◆▶▷※\\-·*]|\\d+[.)]|[가-하][.)])?\\s*(?:${labels})\\s*(?:\\([^)]{0,20}\\))?\\s*[:：\\-]?\\s*([^\\n]{1,160})`, 'g');
  let m;
  while ((m = re.exec(text))) {
    let v = m[1].trim();
    // "4. 접수기간 및 방법" 같은 묶음 제목은 값이 아니다 → 아래 줄("○ 기 간 : …")에서 찾는다
    // "3. 보수 및 근무시간 : 시급 10,700원" 처럼 같은 줄에 값이 있으면 ':' 뒤만 쓴다 (2026-12-03 양산시니어클럽 공고 PDF)
    if (/^및\s/.test(v)) { const k = v.search(/[:：]/); if (k < 0) continue; v = v.slice(k + 1).trim(); if (!v) continue; }
    return v;
  }
  return '';
}

// "2026. 7. 10.(목)", "2026-07-10", "7. 16.(수)", "11월 20일" → {y,m,d}
function datesIn(s, fallbackYear) {
  const out = [];
  const re = /(?:(20\d{2})\s*[.\-년/]\s*)?(\d{1,2})\s*[.\-월/]\s*(\d{1,2})\s*(?:일|\.)?/g;
  let m, lastY = fallbackYear;
  while ((m = re.exec(s))) {
    const y = m[1] ? +m[1] : lastY, mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
    lastY = y; out.push({ y, m: mo, d });
  }
  return out;
}
const ymd = x => `${x.y}${String(x.m).padStart(2, '0')}${String(x.d).padStart(2, '0')}`;
const dot = x => `${x.y}.${String(x.m).padStart(2, '0')}.${String(x.d).padStart(2, '0')}`;

/** 접수·면접·발표처럼 근무와 상관없는 일정 줄을 뺀 글 (근무 요일·시간을 읽을 때 쓴다) */
const NOT_WORK = /접수|신청|제출|원서|발표|면접|시험|설명회|교육|등록일|게시/;
function workLines(text) { return String(text || '').split('\n').filter(l => !NOT_WORK.test(l)).join('\n'); }

function extractFields(text, { year = new Date().getFullYear() } = {}) {
  const t = String(text || '');
  const f = {};
  // 접수(신청·모집) 기간 → 마감일
  const period = labeled(t, '접수\\s*기간|신청\\s*기간|모집\\s*기간|원서\\s*접수|접수\\s*일시|신청\\s*접수|공고\\s*기간|기\\s+간');
  if (period) {
    const ds = datesIn(period, year);
    if (ds.length) { f.period = ds.length > 1 ? `${dot(ds[0])} ~ ${dot(ds[ds.length - 1])}` : `~ ${dot(ds[0])}`; f.deadline = ymd(ds[ds.length - 1]); }
    else f.period = period.slice(0, 60);
  }
  // 모집 인원
  const people = labeled(t, '모집\\s*인원|선발\\s*인원|채용\\s*인원|인\\s*원|모집\\s*대상') || (t.match(/(?:총|모집)\s*(\d{1,4})\s*명/) || [])[0] || '';
  const pm = people.match(/총\s*(\d{1,3}(?:,\d{3})+|\d{1,5})\s*명/) || people.match(/(\d{1,3}(?:,\d{3})+|\d{1,5})\s*명/); if (pm) f.people = +pm[1].replace(/,/g, ''); // "4,075명" 처럼 쉼표 있는 수도 // '각 1명(총 18명)' → 18
  // 급여
  const pay = labeled(t, '임\\s*금|급\\s*여|보\\s*수|인\\s*건\\s*비|활동비|수당|시\\s*급|일\\s*급|월\\s*급');
  const payM = (pay + '\n' + t).match(/(시급|일급|일당|월급|월|시간당|일)\s*(?:[:：]?\s*)?(?:약\s*)?([\d,]{3,}(?:\.\d+)?)\s*(만\s*)?원/);
  if (payM) f.pay = `${payM[1] === '월급' ? '월' : payM[1] === '일당' ? '일급' : payM[1] === '시간당' ? '시급' : payM[1]} ${payM[2]}${payM[3] ? '만' : ''}원`;
  else if (pay && /최저\s*임금|생활\s*임금/.test(pay)) f.pay = pay.match(/(최저\s*임금|생활\s*임금)[^,.\n]{0,20}/)[0];
  // 연령 자격
  const age = (t.match(/(?:만\s*)?(\d{2})\s*세\s*(?:이상|부터)\s*[~∼\-]?\s*(?:(?:만\s*)?(\d{2})\s*세\s*(?:이하|미만|까지))?/) || null);
  if (age) f.who = age[2] ? `만 ${age[1]}~${age[2]}세` : `만 ${age[1]}세 이상`;
  else if (/나이\s*무관|연령\s*무관|연령\s*제한\s*없/.test(t)) f.who = '나이 무관';
  // 근무(사업) 기간
  const okWork = v => v && /\d|개월|연중/.test(v) ? v : '';
  const work = okWork(labeled(t, '근무\\s*기간|사업\\s*기간|활동\\s*기간|계약\\s*기간|채용\\s*기간|참여\\s*기간')) || okWork((t.match(/(?:참여|근무|활동|사업)\s*기간\s*[:：]\s*([^\n]{1,60})/) || [])[1]);
  if (work && /\d|개월|연중/.test(work)) f.workPeriod = ((work.match(/\((\d{1,2}\s*개월)\)/) || [])[1] || work).slice(0, 60); // "별첨 참조(12개월)" → 12개월
  // 근무 시간
  // 시각만 있는 줄은 접수·면접 시간일 수 있다 ("5. 접수기간 : 12. 01. ~ 12. 10. 09:00~18:00") → 그런 줄은 근무시간으로 쓰지 않는다
  const clock = workLines(t).match(/\d{1,2}\s*:\s*\d{2}\s*[~∼\-]\s*\d{1,2}\s*:\s*\d{2}/);
  const hours = labeled(t, '근무\\s*시간|활동\\s*시간|근로\\s*시간') || (clock || [])[0]
    // 노인일자리 공고는 시각 대신 "월 30시간", "월 21~30시간 정도(1일 3시간, 월 7~10일)" 처럼 적는다
    || (t.match(/(?:월|주|1일|하루)\s*\d{1,3}\s*(?:[~∼\-]\s*\d{1,3})?\s*시간(?:\s*(?:근무|활동|정도))?(?:\s*\([^)\n]{0,30}\))?/) || [])[0] || '';
  if (hours) f.timeText = hours.slice(0, 60);
  // 문의 전화 (문의·담당 줄 우선, 없으면 본문 첫 번호)
  const contact = labeled(t, '문\\s*의(?:\\s*처)?|담당자?(?:\\s*연락처)?|연락처|접수\\s*처');
  const phoneRe = /(?<!\d)(0\d{1,2})[-.)\s]?(\d{3,4})[-.\s]?(\d{4})(?!\d)/;
  const ph = phoneRe.exec(contact) || phoneRe.exec(t);
  if (ph) f.phone = `${ph[1]}-${ph[2]}-${ph[3]}`;
  else { const local = (contact + '\n' + t).match(/☎\s*(\d{3,4})\s*-\s*(\d{4})/); if (local) f.phone = `055-${local[1]}-${local[2]}`; } // 지역번호 없이 "☎ 372-1321~3" → 양산(055)
  // 접수 방법
  const apply = labeled(t, '접수\\s*방법|신청\\s*방법|제출\\s*방법|접수\\s*장소|신청\\s*장소|방\\s+법');
  if (apply) f.apply = apply.slice(0, 80);
  return f;
}

module.exports = { extractFields, labeled, datesIn, workLines };
