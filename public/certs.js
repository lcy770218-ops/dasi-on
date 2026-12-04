/* 자격증·면허 찾기 (브라우저: window.DasiCerts, 노드 테스트: require)
 *
 * 말이나 글에서 자격증을 찾아 '후보'를 가까운 순서로 돌려준다.
 *  - 이름·급수까지 정확히 하나로 정해지면 바로 넣는다 ("사회복지사 2급", "1종 보통 면허", "피복아크용접기능사")
 *  - 아니면 후보를 보여 주고 눌러 고르게 한다 ("한식 자격증" → 한식조리기능사 / 한식조리산업기사)
 *  - 잘못 알아들은 이름도 글자가 비슷한 자격증을 찾는다 ("한숙조리사" → 한식조리기능사)
 *  - 급수가 없는 자격증에 급수를 말하면 알려 준다 (한식 조리 "2급" → 기능사·산업기사로 나뉨)
 *
 * 자료: 한국산업인력공단 「2024년도 국가기술자격 검정 시행계획」의 기능사 전 종목과 기사·산업기사·서비스 분야 일부,
 *       보건복지·교육·노동 등 부처 자격, 운전면허, 흔한 민간 자격(바리스타·전산회계 등).
 *
 * 직접 적은 항목(HAND) — k: 찾는 낱말('|' 여럿, '+' 모두 포함), weak: 다른 것을 못 찾았을 때만,
 *   g: 급수·종류, gn: 없는 급수를 말했을 때 안내, also: 함께 보여 줄 비슷한 자격증, over: 같이 찾혀도 이것이 이기는 자격증
 */
(function (root) {
  const LIC = ['1종 대형', '1종 보통', '1종 특수', '2종 보통', '2종 소형', '원동기'];
  const HAND = [
    { n: '운전면허', k: '운전면허|면허증|1종보통|2종보통|일종보통|이종보통|1종대형|2종소형', g: LIC, lic: true },
    { n: '운전면허', k: '운전|면허', weak: true, g: LIC, lic: true },
    // 돌봄·보건·복지
    { n: '요양보호사', k: '요양보호|요양', gn: '요양보호사는 지금은 급수 구분이 없어요.' },
    { n: '사회복지사', k: '사회복지|복지사', g: ['1급', '2급', '3급'] },
    { n: '간호조무사', k: '간호조무|조무사' },
    { n: '간호사', k: '간호사' },
    { n: '영양사', k: '영양사' },
    { n: '위생사', k: '위생사' },
    { n: '응급구조사', k: '응급구조', g: ['1급', '2급'] },
    { n: '물리치료사', k: '물리치료' },
    { n: '작업치료사', k: '작업치료' },
    { n: '보육교사', k: '보육교사|보육', g: ['1급', '2급', '3급'] },
    { n: '아이돌보미', k: '아이돌보미|돌보미' },
    { n: '장애인활동지원사', k: '활동지원|장애인활동' },
    { n: '산모·신생아 건강관리사', k: '산후|산모|신생아' },
    { n: '장례지도사', k: '장례' },
    { n: '수어통역사', k: '수어|수화' },
    // 조리 — 급수가 아니라 기능사·산업기사·기능장으로 나뉜다
    { n: '한식조리기능사', k: '한식', also: ['한식조리산업기사'] },
    { n: '한식조리산업기사', k: '한식+산업기사', over: ['한식조리기능사'] },
    { n: '양식조리기능사', k: '양식' },
    { n: '중식조리기능사', k: '중식' },
    { n: '일식조리기능사', k: '일식' },
    { n: '복어조리기능사', k: '복어' },
    { n: '조리기능장', k: '조리기능장', over: ['한식조리기능사', '양식조리기능사', '중식조리기능사', '일식조리기능사'] },
    { n: '조리사 면허', k: '조리사면허' },
    { n: '한식조리기능사', k: '조리|요리', weak: true, also: ['양식조리기능사', '중식조리기능사', '일식조리기능사', '조리사 면허'] },
    { n: '제과기능사', k: '제과|과자' },
    { n: '제빵기능사', k: '제빵|빵' },
    { n: '떡제조기능사', k: '떡' },
    { n: '조주기능사', k: '조주|칵테일|바텐더' },
    { n: '바리스타', k: '바리스타|커피', g: ['1급', '2급'] },
    // 컴퓨터·사무
    { n: '컴퓨터활용능력', k: '컴퓨터활용|컴활|엑셀', g: ['1급', '2급'] },
    { n: '워드프로세서', k: '워드', gn: '워드프로세서는 지금은 급수 없이 하나예요.' },
    { n: 'ITQ', k: 'itq|아이티큐' },
    { n: '컴퓨터활용능력', k: '컴퓨터', weak: true, g: ['1급', '2급'], also: ['워드프로세서', 'ITQ', '정보처리기능사'] },
    { n: '전산회계', k: '전산회계', g: ['1급', '2급'] },
    { n: '전산회계운용사', k: '회계운용', g: ['1급', '2급', '3급'] },
    { n: '전산회계', k: '회계', weak: true, g: ['1급', '2급'], also: ['전산회계운용사'] },
    // 장비·시설·안전 (기능사 이름은 아래 목록에서 자동으로 찾는다; 여기는 다르게 부르는 말만)
    { n: '굴착기운전기능사', k: '굴삭기|포크레인|포클레인' },
    { n: '에너지관리기능사', k: '보일러' },
    { n: '피복아크용접기능사', k: '용접', also: ['이산화탄소가스아크용접기능사', '가스텅스텐아크용접기능사', '용접산업기사'] },
    { n: '공조냉동기계기능사', k: '냉동|냉난방|에어컨' },
    { n: '소방안전관리자', k: '소방안전', g: ['특급', '1급', '2급', '3급'] },
    { n: '소방안전관리자', k: '소방', weak: true, g: ['특급', '1급', '2급', '3급'], also: ['소방설비기사(기계분야)', '소방설비산업기사(전기분야)'] },
    { n: '경비원 신임교육 이수', k: '경비원|신임교육|경비교육' },
    { n: '경비지도사', k: '경비지도' },
    { n: '경비원 신임교육 이수', k: '경비', weak: true, also: ['경비지도사'] },
    { n: '주택관리사', k: '주택관리' },
    { n: '공인중개사', k: '공인중개|중개사' },
    { n: '전기기능사', k: '전기', weak: true, also: ['전기산업기사', '전기기사', '전기공사산업기사'] },
    // 운전 일
    { n: '버스운전자격', k: '버스', over: ['운전면허'] },
    { n: '택시운전자격', k: '택시', over: ['운전면허'] },
    { n: '화물운송종사자격', k: '화물', over: ['운전면허'] },
    // 미용·생활
    { n: '미용사(일반)', k: '미용|헤어', also: ['미용사(피부)', '미용사(네일)', '미용사(메이크업)'] },
    { n: '미용사(피부)', k: '피부', over: ['미용사(일반)'] },
    { n: '미용사(네일)', k: '네일', over: ['미용사(일반)'] },
    { n: '미용사(메이크업)', k: '메이크업', over: ['미용사(일반)'] },
    { n: '이용사', k: '이용사|이발' },
    { n: '양장기능사', k: '양장|미싱|재봉', also: ['한복기능사', '양복기능사'] },
    // 교육·상담·해설·체육
    { n: '정교사', k: '정교사|교원자격|교사자격', g: ['1급', '2급'] },
    { n: '평생교육사', k: '평생교육', g: ['1급', '2급', '3급'] },
    { n: '청소년지도사', k: '청소년지도', g: ['1급', '2급', '3급'] },
    { n: '청소년상담사', k: '청소년상담', g: ['1급', '2급', '3급'] },
    { n: '한국어교원', k: '한국어교원|한국어교사', g: ['1급', '2급', '3급'] },
    { n: '숲해설가', k: '숲해설' },
    { n: '유아숲지도사', k: '유아숲' },
    { n: '문화관광해설사', k: '관광해설|문화해설|문화관광' },
    { n: '관광통역안내사', k: '관광통역|통역안내' },
    { n: '국내여행안내사', k: '여행안내' },
    { n: '생활스포츠지도사', k: '생활스포츠', g: ['1급', '2급'] },
    { n: '노인스포츠지도사', k: '노인스포츠' },
    { n: '레크리에이션지도자', k: '레크리에이션|레크레이션' }
  ];

  /* 국가기술자격 (한국산업인력공단 2024 시행계획 표에서 옮김) */
  const GINEUNGSA = ('3D프린터운용 가구제작 가스 가스텅스텐아크용접 거푸집 건설기계정비 건설재료시험 건축도장 건축목공 공간정보융합 공유압 공조냉동기계 '
    + '광고도장 광학 굴착기운전 궤도장비정비 귀금속가공 금속도장 금속재료시험 금속재창호 금형 기계가공조립 기계정비 기중기운전 농기계운전 농기계정비 '
    + '도배 도자공예 도화 동력기계정비 떡제조 로더운전 롤러운전 목공예 목재가공 미장 반도체설비보전 방사선비파괴검사 방수 배관 버섯종균 보석가공 보석감정 '
    + '복어조리 불도저운전 비계 사진 산림 석공 석공예 선체건조 설비보전 세탁 수산양식 승강기 식육처리 식품가공 신발제조 신재생에너지발전설비(태양광) '
    + '실내건축 압연 양복 양식조리 양장 양화장치운전 에너지관리 열처리 염색(날염) 염색(침염) 온수온돌 원예 원형 웹디자인 위험물 유기농업 유리시공 의료전자 '
    + '이산화탄소가스아크용접 인쇄 일식조리 임업종묘 자기비파괴검사 자동차보수도장 자동차정비 자동차차체수리 자동화설비 잠수 전기 전산응용건축제도 '
    + '전산응용기계제도 전산응용조선제도 전산응용토목제도 전자 전자계산기 전자부품장착 전자출판 전자캐드 정밀측정 정보기기운용 정보처리 제강 제과 제빵 제선 '
    + '제품응용모델링 조경 조적 조주 종자 주조 중식조리 지게차운전 지도제작 지적 천공기운전 천장크레인운전 철근 철도전기신호 철도차량정비 철도토목 '
    + '초음파비파괴검사 축로 축산 측량 침투비파괴검사 컨테이너크레인운전 컴퓨터그래픽스운용 컴퓨터응용밀링 컴퓨터응용선반 콘크리트 타워크레인운전 타일 '
    + '판금제관 펄프종이제조 표면처리 플라스틱창호 피복아크용접 피아노조율 한복 한식조리 항공기정비 항공사진 항공전기전자정비 항로표지 화약취급 화학분석 '
    + '화훼장식 환경').split(' ');
  // 기사·산업기사 둘 다 있는 종목 (생활 가까운 것 위주), 한쪽만 있는 종목
  const BOTH = '가스 건설안전 건축 건축설비 공조냉동기계 대기환경 산림 산업안전 산업위생관리 소방설비(기계분야) 소방설비(전기분야) 수질환경 승강기 식물보호 식품 신재생에너지발전설비(태양광) 실내건축 에너지관리 용접 유기농업 자동차정비 전기 전기공사 전자 정보처리 조경 축산 컬러리스트 토목 폐기물처리 품질경영'.split(' ');
  const SANUP_ONLY = '위험물 한식조리 사무자동화 배관'.split(' ');
  const KISA_ONLY = '설비보전 시설원예 일반기계'.split(' ');
  const GINEUNGJANG = '조리 전기 위험물 용접 배관 제과 자동차정비 에너지관리'.split(' ');
  const SERVICE = [['직업상담사', ['1급', '2급']], ['사회조사분석사', ['1급', '2급']], ['소비자전문상담사', ['1급', '2급']], ['임상심리사', ['1급', '2급']], ['컨벤션기획사', ['1급', '2급']], ['텔레마케팅관리사'], ['스포츠경영관리사'], ['국제의료관광코디네이터'], ['이러닝운영관리사']];

  const withLevel = (core, lv) => { const m = core.match(/^(.*?)(\(.+\))$/); return m ? m[1] + lv + m[2] : core + lv; };
  const GEN = [];
  for (const c of GINEUNGSA) GEN.push({ n: withLevel(c, '기능사'), core: c, lv: '기능사' });
  for (const c of BOTH) { GEN.push({ n: withLevel(c, '산업기사'), core: c, lv: '산업기사' }); GEN.push({ n: withLevel(c, '기사'), core: c, lv: '기사' }); }
  for (const c of SANUP_ONLY) GEN.push({ n: withLevel(c, '산업기사'), core: c, lv: '산업기사' });
  for (const c of KISA_ONLY) GEN.push({ n: withLevel(c, '기사'), core: c, lv: '기사' });
  for (const c of GINEUNGJANG) GEN.push({ n: c + '기능장', core: c, lv: '기능장' });
  for (const [n, g] of SERVICE) GEN.push({ n, core: n.replace(/사$/, ''), g });
  for (const x of ['일반', '피부', '네일', '메이크업']) GEN.push({ n: `미용사(${x})`, core: '미용' });
  GEN.push({ n: '이용사', core: '이용사' });

  /* 화면에 늘 보이는 자주 있는 자격증 */
  const COMMON = ['운전면허', '요양보호사', '한식조리기능사', '사회복지사', '간호조무사', '컴퓨터활용능력', '지게차운전기능사', '바리스타'];
  const LV_ORDER = { 기능사: 0, 산업기사: 1, 기사: 2, 기능장: 3 };

  const norm = t => String(t || '').toLowerCase().replace(/[\s.,!?~·()'"]/g, '');
  // sm: 등급·'자격' 같은 말을 가린 글 ('운전기능사' 안의 '전기', '운전자격' 안의 '전자'를 잘못 읽지 않게)
  const hit = (s, k, sm = s) => k.split('|').some(alt => alt.split('+').every(w => (/기능사|산업기사|기능장|기사|면허|자격/.test(w) ? s : sm).includes(w)));
  const KNUM = { 일: '1', 이: '2', 삼: '3' };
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
  const levelOf = s => /산업기사/.test(s) ? '산업기사' : /기능장/.test(s) ? '기능장' : /기능사/.test(s) ? '기능사' : /기사/.test(s.replace(/기능사|산업기사/g, '')) ? '기사' : '';
  const label = (n, g) => g ? `${n} ${g}` : n;
  const ro = w => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c % 28 !== 0 && c % 28 !== 8 ? '으로' : '로'; };
  function lvNote(core) { // 급수가 없는 국가기술자격: 실제로 있는 등급만 알려 준다
    const lvs = [...new Set(GEN.filter(g => g.core === core && g.lv).sort((a, b) => LV_ORDER[a.lv] - LV_ORDER[b.lv]).map(g => g.lv))];
    const t = lvs.join('·'); return `${core} 자격은 '급수'가 없고 ${t}${ro(t)} 나뉘어요.` + (lvs[0] === '기능사' ? ` 대부분 '${withLevel(core, '기능사')}'예요.` : '');
  }
  const genByName = n => GEN.find(x => x.n === n);
  /* 글자가 얼마나 비슷한지: 같은 순서로 겹치는 글자 수(LCS) / √(두 길이의 곱) */
  function lcs(a, b) {
    const m = a.length, n = b.length; let prev = new Array(n + 1).fill(0);
    for (let i = 1; i <= m; i++) { const cur = [0]; for (let j = 1; j <= n; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); prev = cur; }
    return prev[n];
  }
  const simil = (a, b) => { const l = lcs(a, b); return l < 2 ? 0 : l / Math.sqrt(a.length * b.length); };
  /* 말 속의 낱말 (자격증·급수·조사·'있어요' 같은 말은 뺀다) */
  const FILL = /자격증|자격|면허증|있어요|있어|있습니다|있고|있음|있구요|있네요|있는데|땄어요|땄고|땄어|취득|했어요|이에요|예요|이야|이고|이요|그리고|저는|제가|하나|두개|갖고|가지고|따놓|따놨/g;
  function tokensOf(text) {
    return String(text).toLowerCase()
      .replace(/(특|[123]|일|이|삼)\s*급/g, ' ').replace(/(1|2|일|이|한|두)\s*종/g, ' ')
      .replace(FILL, ' ').replace(/[.,!?~'"]/g, ' ')
      .split(/\s+/).map(w => w.replace(/(이랑|하고|이나|랑|과|와|을|를|은|는|이|가|도|요|에|의)+$/, '')).filter(w => w.length >= 2 && !/^(기능사|산업기사|기사|기능장|국가|민간|면허)$/.test(w));
  }

  /* 반환: { none, add: [바로 넣을 것], cands: [{v, sub}], notes: [] } — cands 는 가까운 순서 */
  function searchCerts(text, opt = {}) {
    const s = norm(text);
    const res = { none: false, add: [], cands: [], notes: [] };
    if (!s) return res;
    if (/없(어|습|음|다|는|고)/.test(s) && !/있/.test(s)) { res.none = true; return res; }
    const said = gradesOf(s), lv = levelOf(s), explained = [];
    const pushCand = (v, sub) => { if (!res.cands.some(c => c.v === v) && !res.add.includes(v)) res.cands.push({ v, sub }); };
    const levelOk = n => !lv || !genByName(n) || !genByName(n).lv || genByName(n).lv === lv;

    // 1) 직접 적은 이름·다르게 부르는 말
    const sm = s.replace(/산업기사|기능사|기능장|기사|자격증|자격|면허증|면허/g, '|');
    let found = HAND.filter(it => !it.weak && hit(s, it.k, sm));
    // 2) 국가기술자격 종목 이름이 들어 있으면 (가장 긴 것만: '가스텅스텐아크용접' 안의 '가스'는 빼고)
    let cores = [...new Set(GEN.map(g => norm(g.core)))].filter(c => c.length >= 2 && c !== '이용사' && c !== '미용' && sm.includes(c));
    cores = cores.filter(c => !cores.some(o => o !== c && o.includes(c)));
    // 기능장만 있는 이름('조리' → 조리기능장)은 '기능장'이라고 말했을 때만
    cores = cores.filter(c => lv === '기능장' || GEN.some(g => norm(g.core) === c && g.lv !== '기능장'));
    // 종목 이름을 더 길게 말했으면 짧은 별명 쪽은 뺀다 ('한식조리기능사' → '한식' 별명 대신 종목으로)
    found = found.filter(it => !it.k.split('|').some(alt => s.includes(alt) && cores.some(c => c.length > alt.length && c.includes(alt))) || it.g || it.lic);
    if (!found.length && !cores.length) found = HAND.filter(it => it.weak && hit(s, it.k, sm));
    const beaten = new Set(found.flatMap(it => it.over || []));
    found = found.filter(it => !beaten.has(it.n));
    const seen = new Set(); found = found.filter(it => !seen.has(it.n) && seen.add(it.n));
    for (const it of found) {
      it.k.split('|').forEach(a => a.split('+').forEach(w => explained.push(w)));
      let opts;
      if (it.lic) { const l = licOf(s); opts = l.length ? l.map(g => label(it.n, g)) : [...it.g.map(g => label(it.n, g)), it.n]; }
      else if (it.g) {
        const ok = said.filter(g => it.g.includes(g));
        if (said.length && !ok.length) res.notes.push(`${it.n}는 ${it.g.join('·')}이 있어요. 맞는 것을 골라 주세요.`);
        opts = ok.length ? ok.map(g => label(it.n, g)) : [...it.g.map(g => label(it.n, g)), it.n];
      } else {
        if (said.length) res.notes.push(it.gn || (genByName(it.n) && genByName(it.n).lv ? lvNote(genByName(it.n).core) : `${it.n}는 급수 구분이 없어요.`));
        opts = [it.n];
      }
      opts = opts.filter(levelOk).length ? opts.filter(levelOk) : opts;
      const extra = (it.also || []).filter(x => !opts.includes(x) && levelOk(x));
      if (opts.length === 1 && !extra.length && !(said.length && !it.g && !it.lic)) res.add.push(opts[0]);
      else { opts.forEach(v => pushCand(v, v === it.n && it.g ? (it.lic ? '종류 모름' : '급수 모름') : '')); extra.forEach(v => pushCand(v, '비슷한 자격증')); }
    }
    for (const c of cores) {
      explained.push(c);
      let fam = GEN.filter(g => norm(g.core) === c).sort((a, b) => (LV_ORDER[a.lv] || 0) - (LV_ORDER[b.lv] || 0));
      if (fam.every(g => res.add.includes(g.n) || res.cands.some(x => x.v === g.n))) continue; // 위에서 이미 다룸
      const byLv = fam.filter(g => levelOk(g.n));
      if (byLv.length) fam = byLv;
      if (said.length && fam.some(g => g.lv)) res.notes.push(lvNote(fam[0].core));
      const okG = fam.length === 1 && fam[0].g ? said.filter(x => fam[0].g.includes(x)) : [];
      if (fam.length === 1 && !fam[0].g && !said.length) { if (!res.add.includes(fam[0].n)) res.add.push(fam[0].n); }
      else if (okG.length === 1) { const v = label(fam[0].n, okG[0]); if (!res.add.includes(v)) res.add.push(v); }
      else for (const g of fam) { if (g.g) { const ok = said.filter(x => g.g.includes(x)); (ok.length ? ok : g.g).forEach(x => pushCand(label(g.n, x), '')); } else pushCand(g.n, ''); }
    }
    // 3) 잘못 알아들었거나 이름 일부만 말한 낱말 → 글자가 비슷한 자격증 (가까운 순서로 몇 개)
    const anyHit = found.length || cores.length;
    const loose = tokensOf(text).filter(w => !explained.some(e => e && (w.includes(e) || e.includes(w))) && (!anyHit || w.length >= 3));
    const NAMES = [...new Set([...HAND.filter(h => !h.weak).map(h => h.n), ...GEN.map(g => g.n)])];
    const fuzzy = [];
    for (const w of loose) {
      const ali = n => HAND.filter(h => h.n === n && !h.weak).flatMap(h => h.k.split('|').map(x => x.replace(/\+/g, '')));
      // 이름·별명 안에 그대로 들어 있으면 (적는 중인 '굴삭' → 굴삭기 → 굴착기운전기능사) 아주 가깝게
      const sc = NAMES.map(n => { const nn = norm(n), core = nn.replace(/(기능사|산업기사|기사|기능장|사)$/, ''); const inc = nn.includes(w) || ali(n).some(x => x.includes(w)) ? 0.9 + w.length / (nn.length * 20) : 0; return { n, sc: Math.max(inc, simil(w, nn), simil(w, core) * 0.97) }; })
        .filter(x => x.sc >= 0.5).sort((a, b) => b.sc - a.sc).slice(0, opt.fuzzyMax || 5);
      fuzzy.push(...sc);
    }
    fuzzy.sort((a, b) => b.sc - a.sc).forEach(x => pushCand(x.n, res.add.length || res.cands.length ? '비슷한 이름' : ''));
    // 4) 목록에서 못 찾은 말은 그대로 넣을 수도 있게
    if (loose.length && !found.length && !cores.length) {
      const raw = loose.join(' ').slice(0, 20);
      if (raw.length >= 2) res.cands.push({ v: raw, sub: '목록에 없어요 · 말씀하신 그대로 넣기' });
    }
    res.cands = res.cands.filter(c => !res.add.includes(c.v)).slice(0, opt.max || 9);
    return res;
  }
  const ALL = [...new Set([...HAND.map(h => h.n), ...GEN.map(g => g.n)])];
  const api = { HAND, GEN, ALL, COMMON, searchCerts, gradesOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DasiCerts = api;
})(typeof window !== 'undefined' ? window : this);
