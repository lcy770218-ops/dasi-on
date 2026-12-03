/* 자격증·면허 찾기 (브라우저: window.DasiCerts, 노드 테스트: require)
 * 말이나 글에서 자격증 이름과 급수를 찾아 '후보'를 돌려준다. 정확히 하나로 정해지면 바로 넣고,
 * 여러 개면 화면에서 눌러 고르게 한다. 급수가 없는 자격증에 급수를 말하면 그렇게 알려 준다.
 * 이름은 큐넷(국가기술자격)·각 부처 자격 이름을 따랐다. 민간 자격(바리스타·전산회계 등)은 흔히 부르는 이름.
 *
 * k: 찾는 낱말 ('|' 로 여럿, '+' 는 모두 들어 있어야 함). weak: 다른 자격증을 못 찾았을 때만 씀 (예: '운전', '조리')
 * g: 급수·종류, gn: 급수를 말했지만 없는 경우의 안내, also: 함께 보여 줄 비슷한 자격증, over: 같이 찾혀도 이것이 이기는 자격증
 */
(function (root) {
  const LIST = [
    { n: '운전면허', k: '운전면허|면허증|1종보통|2종보통|일종보통|이종보통', g: ['1종 대형', '1종 보통', '1종 특수', '2종 보통', '2종 소형', '원동기'], lic: true },
    { n: '운전면허', k: '운전|면허', weak: true, g: ['1종 대형', '1종 보통', '1종 특수', '2종 보통', '2종 소형', '원동기'], lic: true },
    { n: '요양보호사', k: '요양보호|요양', gn: '요양보호사는 지금은 급수 구분이 없어요.' },
    { n: '사회복지사', k: '사회복지|복지사', g: ['1급', '2급', '3급'] },
    { n: '간호조무사', k: '간호조무|조무사' },
    { n: '간호사', k: '간호사' },
    { n: '영양사', k: '영양사' },
    { n: '보육교사', k: '보육교사|보육', g: ['1급', '2급', '3급'] },
    { n: '아이돌보미', k: '아이돌보미|돌보미' },
    { n: '장애인활동지원사', k: '활동지원|장애인활동' },
    { n: '산모·신생아 건강관리사', k: '산후|산모|신생아' },
    // 조리 — 급수가 아니라 기능사·산업기사·기능장으로 나뉜다
    { n: '한식조리기능사', k: '한식', also: ['한식조리산업기사'], gn: "한식 조리는 '급수'가 없고 기능사·산업기사·기능장으로 나뉘어요. 대부분 '한식조리기능사'예요." },
    { n: '한식조리산업기사', k: '한식+산업기사', over: ['한식조리기능사'] },
    { n: '양식조리기능사', k: '양식', gn: "조리 자격증은 '급수'가 없고 기능사·산업기사·기능장으로 나뉘어요." },
    { n: '중식조리기능사', k: '중식', gn: "조리 자격증은 '급수'가 없고 기능사·산업기사·기능장으로 나뉘어요." },
    { n: '일식조리기능사', k: '일식', gn: "조리 자격증은 '급수'가 없고 기능사·산업기사·기능장으로 나뉘어요." },
    { n: '복어조리기능사', k: '복어' },
    { n: '조리기능장', k: '조리기능장', over: ['한식조리기능사', '양식조리기능사', '중식조리기능사', '일식조리기능사'] },
    { n: '조리사 면허', k: '조리사면허' },
    { n: '한식조리기능사', k: '조리|요리', weak: true, also: ['양식조리기능사', '중식조리기능사', '일식조리기능사', '조리사 면허'], gn: "조리 자격증은 '급수'가 없고 기능사·산업기사·기능장으로 나뉘어요." },
    { n: '제과기능사', k: '제과|과자' },
    { n: '제빵기능사', k: '제빵|빵' },
    { n: '바리스타', k: '바리스타|커피', g: ['1급', '2급'] },
    // 컴퓨터·사무
    { n: '컴퓨터활용능력', k: '컴퓨터활용|컴활|엑셀', g: ['1급', '2급'] },
    { n: '워드프로세서', k: '워드', gn: '워드프로세서는 지금은 급수 없이 하나예요.' },
    { n: 'ITQ', k: 'itq|아이티큐' },
    { n: '정보처리기능사', k: '정보처리' },
    { n: '컴퓨터활용능력', k: '컴퓨터', weak: true, g: ['1급', '2급'], also: ['워드프로세서', 'ITQ'] },
    { n: '전산회계', k: '전산회계|회계', g: ['1급', '2급'] },
    // 장비·시설
    { n: '지게차운전기능사', k: '지게차' },
    { n: '굴착기운전기능사', k: '굴착기|굴삭기|포크레인|포클레인' },
    { n: '전기기능사', k: '전기기능사' },
    { n: '전기산업기사', k: '전기산업기사', over: ['전기기능사'] },
    { n: '전기기사', k: '전기기사' },
    { n: '전기기능사', k: '전기', weak: true, also: ['전기산업기사', '전기기사'] },
    { n: '가스기능사', k: '가스' },
    { n: '에너지관리기능사', k: '에너지관리|보일러' },
    { n: '공조냉동기계기능사', k: '공조냉동|냉동|냉난방' },
    { n: '위험물기능사', k: '위험물' },
    { n: '소방안전관리자', k: '소방안전|소방', g: ['특급', '1급', '2급', '3급'] },
    { n: '경비원 신임교육 이수', k: '경비원|신임교육|경비교육' },
    { n: '경비지도사', k: '경비지도' },
    { n: '경비원 신임교육 이수', k: '경비', weak: true, also: ['경비지도사'] },
    { n: '주택관리사', k: '주택관리' },
    { n: '공인중개사', k: '공인중개|중개사' },
    { n: '도배기능사', k: '도배' },
    { n: '타일기능사', k: '타일' },
    { n: '용접기능사', k: '용접' },
    { n: '자동차정비기능사', k: '자동차정비|정비' },
    // 운전 일
    { n: '버스운전자격', k: '버스', over: ['운전면허'] },
    { n: '택시운전자격', k: '택시', over: ['운전면허'] },
    { n: '화물운송종사자격', k: '화물', over: ['운전면허'] },
    // 농업·환경
    { n: '조경기능사', k: '조경' },
    { n: '유기농업기능사', k: '유기농' },
    { n: '산림기능사', k: '산림' },
    // 미용·생활
    { n: '미용사(일반)', k: '미용|헤어', also: ['미용사(피부)', '미용사(네일)', '미용사(메이크업)'] },
    { n: '미용사(피부)', k: '피부', over: ['미용사(일반)'] },
    { n: '미용사(네일)', k: '네일', over: ['미용사(일반)'] },
    { n: '미용사(메이크업)', k: '메이크업', over: ['미용사(일반)'] },
    { n: '이용사', k: '이용사|이발' },
    { n: '양장기능사', k: '양장' },
    { n: '한복기능사', k: '한복' },
    { n: '세탁기능사', k: '세탁' },
    // 교육·상담·해설
    { n: '정교사', k: '정교사|교원자격|교사자격', g: ['1급', '2급'] },
    { n: '평생교육사', k: '평생교육', g: ['1급', '2급', '3급'] },
    { n: '직업상담사', k: '직업상담', g: ['1급', '2급'] },
    { n: '청소년지도사', k: '청소년지도', g: ['1급', '2급', '3급'] },
    { n: '청소년상담사', k: '청소년상담', g: ['1급', '2급', '3급'] },
    { n: '숲해설가', k: '숲해설' },
    { n: '문화관광해설사', k: '관광해설|문화해설|문화관광' }
  ];
  /* 화면에 늘 보이는 자주 있는 자격증 (누르면 급수를 고르게 하거나 바로 넣는다) */
  const COMMON = ['운전면허', '요양보호사', '한식조리기능사', '사회복지사', '간호조무사', '컴퓨터활용능력', '지게차운전기능사', '바리스타'];

  const norm = t => String(t || '').toLowerCase().replace(/[\s.,!?~·()]/g, '');
  const hit = (s, k) => k.split('|').some(alt => alt.split('+').every(w => s.includes(w)));
  const KNUM = { 일: '1', 이: '2', 삼: '3', 한: '1', 두: '2', 세: '3' };
  function gradesOf(s) {
    const out = new Set();
    for (const m of s.matchAll(/(특|[123]|일|이|삼)급/g)) out.add(m[1] === '특' ? '특급' : (KNUM[m[1]] || m[1]) + '급');
    return [...out];
  }
  function licOf(s) { // 운전면허 종류
    const one = /(1|일|한)종/.test(s), two = /(2|이|두)종/.test(s), out = [];
    if (/원동기|오토바이|스쿠터/.test(s)) out.push('원동기');
    if (one) { if (/대형/.test(s)) out.push('1종 대형'); if (/보통/.test(s)) out.push('1종 보통'); if (/특수|트레일러|레커/.test(s)) out.push('1종 특수'); if (!/대형|보통|특수/.test(s)) out.push('1종 대형', '1종 보통', '1종 특수'); }
    if (two) { if (/보통/.test(s)) out.push('2종 보통'); if (/소형/.test(s)) out.push('2종 소형'); if (!/보통|소형/.test(s)) out.push('2종 보통', '2종 소형'); }
    if (!one && !two && /보통/.test(s)) out.push('1종 보통', '2종 보통');
    return out;
  }
  const label = (n, g) => g ? `${n} ${g}` : n;

  /* 반환: { none, add: [바로 넣을 것], cands: [{v, sub}], notes: [] } */
  function searchCerts(text) {
    const s = norm(text);
    const res = { none: false, add: [], cands: [], notes: [] };
    if (!s) return res;
    if (/없(어|습|음|다|는|고)/.test(s) && !/있/.test(s)) { res.none = true; return res; }
    let found = LIST.filter(it => !it.weak && hit(s, it.k));
    if (!found.length) found = LIST.filter(it => it.weak && hit(s, it.k));
    const beaten = new Set(found.flatMap(it => it.over || []));
    found = found.filter(it => !beaten.has(it.n));
    const seen = new Set();
    found = found.filter(it => !seen.has(it.n) && seen.add(it.n));
    const said = gradesOf(s);
    for (const it of found) {
      let opts;
      if (it.lic) {
        const lic = licOf(s);
        opts = lic.length ? lic.map(g => label(it.n, g)) : [...it.g.map(g => label(it.n, g)), it.n];
      } else if (it.g) {
        const ok = said.filter(g => it.g.includes(g));
        if (said.length && !ok.length) res.notes.push(`${it.n}는 ${it.g.join('·')}이 있어요. 맞는 것을 골라 주세요.`);
        opts = ok.length ? ok.map(g => label(it.n, g)) : [...it.g.map(g => label(it.n, g)), it.n];
      } else {
        if (said.length) res.notes.push(it.gn || `${it.n}는 급수 구분이 없어요.`);
        opts = [it.n];
      }
      const extra = (it.also || []).filter(x => !opts.includes(x));
      // 정확히 하나로 정해지고 비슷한 다른 자격증도 없으면 바로 넣는다
      if (opts.length === 1 && !extra.length && !(said.length && !it.g && !it.lic && it.gn)) res.add.push(opts[0]);
      else res.cands.push(...opts.map(v => ({ v, sub: v === it.n && (it.g) ? (it.lic ? '종류 모름' : '급수 모름') : '' })), ...extra.map(v => ({ v, sub: '비슷한 자격증' })));
    }
    if (!found.length) {
      const raw = String(text).replace(/자격증|면허증|(이|가|을|를|도)?\s*(있어요|있어|있습니다|있고|있음|있구요|있네요)|[.,!?]/g, ' ').replace(/\s+/g, ' ').trim();
      if (raw.length >= 2) res.cands.push({ v: raw.slice(0, 20), sub: '목록에 없어요 · 말씀하신 그대로 넣기' });
    }
    const uniq = new Set(res.add);
    res.cands = res.cands.filter(c => !uniq.has(c.v) && !uniq.has(c.v + '') && (uniq.add(c.v), true));
    return res;
  }
  const api = { LIST, COMMON, searchCerts, gradesOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DasiCerts = api;
})(typeof window !== 'undefined' ? window : this);
