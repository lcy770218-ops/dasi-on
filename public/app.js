/* 다시 ON — 신중년 일자리 앱 (PWA)
 * 일자리 검색: 가입 없이 (/api/jobs, 연결 전에는 예시 데이터)
 * 재능연결은행: 쓰고 싶을 때만 휴대폰 인증으로 가입 (/api/auth, /api/talents, /api/offers)
 */
(function () {
'use strict';
const APP_VERSION = '2.13.0'; // package.json 의 version 과 같아야 함 (테스트로 확인)

/* ---------- icons ---------- */
const P = {
  back:'<path d="m15 18-6-6 6-6"/>', next:'<path d="m9 18 6-6-6-6"/>', down:'<path d="m6 9 6 6 6-6"/>',
  pin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  user:'<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  mic:'<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
  lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  volume:'<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  volumeOff:'<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/>',
  leaf:'<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  building:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  file:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>',
  heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  shield:'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  dots:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  award:'<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  trash:'<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  close:'<path d="M18 6 6 18M6 6l12 12"/>',
  cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  utensils:'<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  cap:'<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  landmark:'<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l8 5H4Z"/>',
  sprout:'<path d="M7 20h10M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>',
  truck:'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  coffee:'<path d="M10 2v2M14 2v2M6 2v2M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>',
  sparkle:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>',
  arrowDown:'<path d="M12 4v15M6 13l6 6 6-6"/>',
  info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  book:'<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M8 7h8M8 11h6"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'
};
const ic = (n, cls) => `<svg class="i ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const LOGO = `<span class="logo" aria-label="다시 ON">다시<span class="on"><svg class="pw" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v8"/><path d="M18 6.6a8.4 8.4 0 1 1-12 .04"/></svg>N</span></span>`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const telHref = p => 'tel:' + String(p).replace(/[^\d+]/g, '');

/* ---------- storage (this device only) ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('dasion.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('dasion.' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('dasion.' + k); } catch (e) {} },
  clearLocal() { try { Object.keys(localStorage).filter(k => k.startsWith('dasion.') && k !== 'dasion.token').forEach(k => localStorage.removeItem(k)); } catch (e) {} }
};

/* ---------- server API ---------- */
async function api(method, path, body) {
  const headers = { 'content-type': 'application/json' };
  if (S.token) headers.authorization = 'Bearer ' + S.token;
  let res;
  try { res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
  catch (e) { throw Object.assign(new Error('인터넷 연결을 확인해 주세요.'), { code: 'OFFLINE' }); }
  let data = {}; try { data = await res.json(); } catch (e) {}
  if (res.status === 401 && S.token) { S.token = null; S.me = null; store.del('token'); }
  if (!res.ok) throw Object.assign(new Error(data.message || '잠시 뒤 다시 해 주세요.'), { code: data.error, status: res.status });
  return data;
}

const EMPTY_RESUME = () => ({ name: '', age: '', birthYear: '', gender: '', region: '', phone: '', wants: [], days: [], slot: '', certs: [], career: '' });
const filled = v => Array.isArray(v) ? v.length > 0 : !!v;

/* ---------- reference data ---------- */
const REGIONS = ['강서동', '덕계동', '동면', '물금읍', '삼성동', '상북면', '서창동', '소주동', '양주동', '원동면', '중앙동', '평산동', '하북면'].sort((a, b) => a.localeCompare(b, 'ko'));
const CATS = [
  { id: 'env', name: '환경·청소', icon: 'leaf', desc: '공원·하천·거리', titles: ['공원 환경정비', '하천 정화활동', '거리 환경미화', '재활용 분리배출 도우미'] },
  { id: 'safe', name: '안전·교통', icon: 'shield', desc: '등하교·교통 안내', titles: ['어린이 등하교 안전지킴이', '교통안전 안내', '산불 감시', '공원 순찰'] },
  { id: 'care', name: '돌봄·복지', icon: 'heart', desc: '안부·말벗·보육', titles: ['홀몸어르신 안부 확인', '노노케어 활동', '어린이집 보조교사', '경로당 운영 도우미'] },
  { id: 'food', name: '조리·급식', icon: 'utensils', desc: '급식·반찬 나눔', titles: ['경로당 급식 도우미', '학교 배식 보조', '반찬 나눔 조리', '도시락 배달 준비'] },
  { id: 'fac', name: '시설·경비', icon: 'building', desc: '시설관리·경비·수리', titles: ['공공시설 관리', '공영주차장 관리', '체육시설 관리 보조', '아파트 경비 보조'] },
  { id: 'adm', name: '행정·사무', icon: 'file', desc: '민원 안내·자료 정리', titles: ['행정업무 보조', '주민센터 민원 안내', '작은도서관 정리 보조', '공공 자료 정리'] },
  { id: 'edu', name: '교육·강사', icon: 'cap', desc: '학습·독서 지도', titles: ['방과후 학습 지도', '어린이 독서 지도', '한글 교실 강사', '아동센터 학습 멘토'] },
  { id: 'culture', name: '문화·관광', icon: 'landmark', desc: '문화해설·행사', titles: ['문화관광해설 보조', '박물관 전시 안내', '마을 축제 진행 보조', '역사 탐방 안내'] },
  { id: 'farm', name: '농업·원예', icon: 'sprout', desc: '텃밭·화단 가꾸기', titles: ['공동텃밭 가꾸기', '학교 텃밭 지도', '공원 화단 가꾸기', '도시농업 보조'] },
  { id: 'drive', name: '운전·배달', icon: 'truck', desc: '택배·차량 운행', titles: ['실버택배 배송', '복지관 차량 운행 보조', '우편물 분류·배달', '도서 배달 봉사'] },
  { id: 'shop', name: '판매·카페', icon: 'coffee', desc: '시니어 카페·매장', titles: ['시니어 카페 바리스타', '공공매점 판매', '로컬푸드 매장 정리', '마을 가게 판매 보조'] },
  { id: 'etc', name: '기타', icon: 'dots', desc: '그 밖의 일', titles: ['마을 소식지 배부', '공공 설문 조사 보조', '재능 나눔 활동', '지역 모니터링 활동'] }
];
const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
const SLOT_TIME = { '오전': '09:00 ~ 12:00', '오후': '13:00 ~ 16:00', '종일': '09:00 ~ 17:00', '시간 협의': '담당자와 협의' };
const DAY_SETS = [['월', '수', '금'], ['화', '목'], ['월', '화', '수', '목', '금'], ['월', '화', '수'], ['목', '금'], ['토', '일'], ['월', '수'], ['화', '금'], ['수', '토'], ['월', '금']];

/* 예시 데이터: 공공데이터 키가 연결되기 전, 또는 서버 없이 열었을 때만 쓴다 */
function sampleJobs() {
  let seed = 20261127;
  const r = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(r() * a.length)];
  const out = [];
  for (let i = 0; i < 96; i++) {
    const cat = CATS[i % CATS.length], region = REGIONS[Math.floor(r() * REGIONS.length)];
    const slot = pick(['오전', '오전', '오후', '오후', '종일', '시간 협의']);
    const senior = r() < .5, sr = r();
    out.push({
      id: 'ex-' + (i + 1), source: 'sample', cat: cat.id, region, slot, timeText: SLOT_TIME[slot],
      title: pick(cat.titles) + ' 참여자 모집', days: pick(DAY_SETS).slice(),
      kind: senior ? '노인일자리' : '공공근로',
      pay: senior ? '월 29만원 (예시)' : '시급 10,320원 (예시)',
      who: senior ? '만 65세 이상 (예시)' : '만 60세 이상 우대 (예시)',
      people: 1 + Math.floor(r() * 8),
      status: sr < .62 ? '모집중' : sr < .84 ? '모집예정' : '모집마감',
      org: `${region} ${senior ? '노인일자리' : '공공근로'} 담당 (예시)`,
      period: '기능 확인용 예시 일정 · 실제 모집 아님', apply: '전화 문의 후 방문 접수 (예시)'
    });
  }
  return out;
}
const STATUS_ORDER = { '모집중': 0, '모집예정': 1, '모집마감': 2 };
const sortJobs = list => list.slice().sort((a, b) => (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3) || String(a.id).localeCompare(String(b.id)));


/* ---------- state ---------- */
const S = {
  stack: [{ v: store.get('seenSplash', false) ? 'home' : 'splash' }], // 시작 화면은 처음 한 번만
  jobs: sortJobs(sampleJobs()), source: 'sample', reason: 'NO_SERVER', updatedAt: null,
  scale: store.get('scale', 1),
  resume: Object.assign(EMPTY_RESUME(), store.get('resume', {})),
  token: store.get('token', null), me: null, talents: null, offers: null, authMode: 'pin',
  hire: { q: '', field: '', list: null }, sent: null, offerErr: '', login: null,
  days: new Set(), slot: '전체', allRegions: false,
  confirm: null, join: null,
  saved: store.get('saved', []),
  installEvt: null, installHidden: store.get('installHidden', false)
};
document.documentElement.style.setProperty('--scale', S.scale);

const appEl = document.getElementById('app');
const layer = document.getElementById('layer');
const cur = () => S.stack[S.stack.length - 1];
const catOf = id => CATS.find(c => c.id === id) || CATS[CATS.length - 1];
const jobById = id => S.jobs.find(j => String(j.id) === String(id));

/* 뒤로 가기: 안드로이드 뒤로 버튼은 "가드" 기록 한 칸으로 받아서 앱 안 화면을 한 단계씩 되돌린다 */
let guarded = false;
function ensureGuard() {
  if (!guarded && (S.stack.length > 1 || layer.querySelector('.call, .sheet'))) { try { history.pushState({ guard: 1 }, ''); guarded = true; } catch (e) {} }
}
function freshen(v) {
  // 다른 사람이 바꿨을 수 있는 정보는 화면을 열 때마다 새로 받는다
  if (v === 'talent') S.talents = null;
  if (v === 'hire') S.hire.list = null;
  if (['contact', 'received', 'sent', 'talentHub'].includes(v)) { S.offers = null; S.sent = null; }
}
function go(v, p) {
  stopListening();
  // 가입이 필요한 기능: 먼저 가입/로그인 화면, 끝나면 하려던 화면으로
  if (NEEDS_LOGIN.includes(v) && !S.me) { S.authNext = Object.assign({ v }, p || {}); v = 'auth'; p = {}; }
  freshen(v); S.stack.push(Object.assign({ v }, p || {})); render(true); ensureGuard();
}
function popView() { stopListening(); if (S.stack.length > 1) S.stack.pop(); freshen(cur().v); render(true); }
const back = popView;
function tab(v) { stopListening(); S.stack = [{ v: 'home' }]; if (v !== 'home') S.stack.push({ v }); render(true); ensureGuard(); }
window.addEventListener('popstate', () => {
  guarded = false;
  if (layer.querySelector('.call, .sheet')) closeLayer();
  else if (S.stack.length > 1) popView();
  ensureGuard();
});

/* ---------- shared pieces ---------- */
function header(isHome) {
  if (isHome) return `<header class="top home">${LOGO}</header>`;
  return `<header class="top"><button class="back" data-act="back" aria-label="뒤로 가기">${ic('back')}</button>${LOGO}<span></span></header>`;
}
function tabs(active) {
  return `<nav class="tabs" aria-label="메뉴">
    <button data-act="tab" data-v="home" ${active === 'home' ? 'aria-current="page"' : ''}>${ic('home')}홈</button>
    <button data-act="tab" data-v="my" ${active === 'my' ? 'aria-current="page"' : ''}>${ic('book')}내 수첩</button>
  </nav>`;
}
function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function notice() {
  if (S.source === 'live') {
    const names = [...new Set(S.jobs.filter(j => j.source !== 'demo').map(j => SOURCE_SHORT[j.source] || j.sourceName).filter(Boolean))];
    return `<div class="notice live" role="note"><b>실제 공고</b> · ${esc(names.join(' · ') || '공공 일자리 정보')}에서 모았어요<small>${fmtTime(S.updatedAt)} 기준 · 지원 전 담당 기관에 꼭 확인해 주세요.</small></div>`;
  }
  const why = S.reason === 'LOADING' ? '실제 공고를 불러오는 중이에요. 잠시 뒤 다시 확인해 주세요.' : '실제 모집 공고가 아닙니다.';
  return `<div class="notice" role="note">현재 표시되는 일자리는 기능 확인을 위한 예시입니다. ${why}</div>`;
}
function pill(s) { const c = s === '모집중' ? 'open' : s === '모집예정' ? 'soon' : 'closed'; return `<span class="pill ${c}">${esc(s)}</span>`; }
const daysText = d => !d ? '공고에서 확인' : d.length === 5 && !d.includes('토') ? '월~금 (주 5일)' : d.join('·') + ` (주 ${d.length}일)`;
const slotText = j => j.slot ? (j.slot === '종일' ? '종일' : j.slot) : '공고에서 확인';
const placeText = j => j.region || (j.addr ? j.addr.replace(/^\d{5}\s*/, '').replace(/^(경상남도|경남)\s*/, '').slice(0, 24) : '양산시');
const exPrefix = j => j.source === 'sample' ? '<span class="ex">예시 ·</span> ' : '';

/* 찜: 가입 없이 이 휴대폰에 저장. 공고가 목록에서 사라져도 보여 줄 수 있게 요약을 같이 저장 */
const isSaved = id => S.saved.some(x => String(x.id) === String(id));
/* 찜 버튼: 그림만으로는 뜻을 모르기 쉬워 글자를 함께 보여 준다 */
const saveBtn = id => `<button class="save-btn" data-act="save" data-id="${esc(id)}" aria-pressed="${isSaved(id)}">${ic('heart')}<span>${isSaved(id) ? '찜했어요' : '찜하기'}</span></button>`;
function toggleSave(id) {
  if (isSaved(id)) { S.saved = S.saved.filter(x => String(x.id) !== String(id)); store.set('saved', S.saved); return false; }
  const j = jobById(id); if (!j) return false;
  S.saved.unshift({ id: j.id, title: j.title, org: j.org || '', region: j.region || null, addr: j.addr || '', cat: j.cat, phone: j.phone || '', source: j.source, savedAt: new Date().toISOString() });
  S.saved = S.saved.slice(0, 100); store.set('saved', S.saved); return true;
}
const SOURCE_SHORT = { yangsan: '양산시청', senuri: '노인일자리', work24: '고용24', yangsansj: '노인일자리창출지원센터', ysjob: '양산시 구인정보', yscsc: '양산시니어클럽', yscswc: '양산시노인복지관', uswelfare: '웅상종합사회복지관', yscwf: '양산시복지재단' };
const sourceTag = j => SOURCE_SHORT[j.source] ? `<span class="tag plain">${SOURCE_SHORT[j.source]}</span>` : '';
function jobCard(j) {
  const closed = j.status === '모집마감';
  return `<article class="job">
    ${sourceTag(j) ? `<div>${sourceTag(j)}</div>` : ''}
    <h3>${exPrefix(j)}${esc(j.title)}</h3>
    <dl class="kv">
      <dt>지역</dt><dd>${esc(placeText(j))}</dd>
      <dt>업종</dt><dd>${catOf(j.cat).name}</dd>
      <dt>근무요일</dt><dd>${daysText(j.days)}</dd>
      <dt>시간대</dt><dd>${slotText(j)}</dd>
      <dt>모집상태</dt><dd>${pill(j.status)}</dd>
      ${j.people ? `<dt>모집인원</dt><dd>${j.people}명</dd>` : j.org ? `<dt>기관</dt><dd>${esc(j.org)}</dd>` : ''}
    </dl>
    <div class="job-actions">
      <button class="btn primary" data-act="call" data-id="${esc(j.id)}" ${closed ? 'disabled aria-disabled="true"' : ''}>${ic('phone')}${closed ? '모집 마감' : '전화문의하기'}</button>
      <div class="two">${saveBtn(j.id)}<button class="btn ghost" data-act="job" data-id="${esc(j.id)}">자세히 보기</button></div>
    </div>
  </article>`;
}
function jobList(list, title, extraNote) {
  const s = sortJobs(list);
  return `<div class="page-h"><h1>${title}</h1><p class="count-line" aria-live="polite"><b>${s.length}</b>개의 ${S.source === 'sample' ? '예시 ' : ''}일자리가 있습니다.</p></div>
    ${notice()}
    ${extraNote ? `<p class="hint">${extraNote}</p>` : ''}
    ${s.length ? s.map(jobCard).join('') : `<div class="empty">${S.source === 'live' ? '지금 접수 중인 공고가 없어요. 다른 조건으로 찾아보세요.' : '조건에 맞는 일자리가 없어요. 조건을 바꿔 보세요.'}</div>`}`;
}

/* ---------- views ---------- */
const V = {};

V.splash = () => `
  <section class="splash">
    ${LOGO}
    <p class="tagline">다시 시작하는<br><em>새로운 일</em></p>
    <p class="sub">당신의 경험은<br>여전히 가치가 있습니다.</p>
    <div class="scene" aria-hidden="true">
      <svg viewBox="0 0 320 200">
        <rect width="320" height="200" fill="var(--sunk)"/>
        <circle cx="236" cy="70" r="34" fill="#FFB347"/><circle cx="236" cy="70" r="48" fill="#FFB347" opacity=".18"/>
        <path d="M0 150 Q80 104 170 140 T320 128 V200 H0Z" fill="#9CCB86"/>
        <path d="M0 172 Q110 136 210 166 T320 160 V200 H0Z" fill="#6FAE63"/>
        <rect x="70" y="96" width="44" height="44" rx="4" fill="#F4E1C6"/>
        <path d="M64 100 L92 76 L120 100Z" fill="#E4621B"/><rect x="86" y="116" width="12" height="24" fill="#B4460C"/>
        <path d="M168 150 v-22" stroke="#3E7D3A" stroke-width="4" stroke-linecap="round"/>
        <path d="M168 134 q-14 -4 -16 -18 q14 2 16 18Z M168 130 q12 -6 16 -20 q-14 4 -16 20Z" fill="#3E7D3A"/>
      </svg>
    </div>
    <button class="btn primary big" data-act="start">시작하기 →</button>
    <p class="foot">회원가입 없이 바로 시작해요 · 신중년을 위한 일자리 연결 서비스</p>
  </section>`;


/* 큰 카드: 메인과 각 묶음 화면에서 같은 모양으로 쓴다 (한 화면, 한 가지 선택) */
const bigCard = (attrs, icon, title, sub, cls, badge) => `<button class="big-card ${cls || ''}" ${attrs}>
  ${icon ? `<span class="gi">${ic(icon)}</span>` : ''}<span class="tx"><h2>${title}${badge ? `<span class="num">${badge}</span>` : ''}</h2>${sub ? `<p>${sub}</p>` : ''}</span><span class="go">${ic('next')}</span></button>`;
const hasResume = () => RQ.some(q => q.keys.some(k => filled(S.resume[k])));

V.home = () => `${header(true)}
  <main class="screen">
    <div class="hello"><h1>환영합니다!</h1><p>${S.me ? esc(S.me.name) + '님, ' : ''}무엇을 하시겠어요?</p></div>
    ${bigCard('data-act="nav" data-v="find"', 'search', '<em>일자리</em> 찾기', '양산시 일자리를 찾아요')}
    ${bigCard('data-act="nav" data-v="talentHub"', 'award', '<em>재능연결</em>은행', '경력 등록 · 인재 찾기 · 받은/보낸 제안', 'feature')}
    ${bigCard('data-act="tab" data-v="my"', 'book', '<em>내</em> 수첩', '찜한 일자리 · 내 이력서', '', S.saved.length || '')}
  </main>${tabs('home')}`;

/* 일자리 찾기: 찾는 방법 3가지 */
V.find = () => `${header()}
  <main class="screen">
    <div class="page-h"><h1><em>일자리</em> 찾기</h1><p>어떻게 찾을까요? 하나를 골라 주세요.</p></div>
    ${bigCard('data-act="nav" data-v="near"', 'pin', '<em>내 근처</em> 일자리', '가까운 지역에서 찾아요')}
    ${bigCard('data-act="nav" data-v="cats"', 'building', '<em>업종별</em> 일자리', '원하는 분야에서 찾아요')}
    ${bigCard('data-act="nav" data-v="time"', 'cal', '<em>요일·시간별</em><br>일자리', '원하는 요일과 시간으로 찾아요')}
  </main>${tabs('home')}`;

/* 재능연결은행: 내 경력 등록 · 인재 찾기 · 받은 제안 · 보낸 제안 (가입은 필요할 때만 묻는다) */
V.talentHub = () => {
  if (S.me && (S.offers === null || S.sent === null)) loadContact().then(() => { if (cur().v === 'talentHub') rerenderKeepScroll(); });
  const unread = S.me && S.offers ? S.offers.filter(o => !o.readAt).length : 0;
  const answers = S.me && S.sent ? S.sent.filter(o => o.newAnswer).length : 0;
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1><em>재능연결</em>은행</h1><p>봉사를 넘어, 경력이 소득이 되는 재취업 연결</p></div>
    ${bigCard('data-act="nav" data-v="talent"', 'award', '내 <em>경력</em> 등록', '일을 찾는 분 · 경력을 남기면 제안이 와요')}
    ${bigCard('data-act="nav" data-v="hire"', 'search', '<em>인재</em> 찾기', '사람을 구하는 분 · 경력을 보고 제안해요')}
    ${bigCard('data-act="nav" data-v="received"', 'phone', '받은 <em>제안</em>', unread ? `새 제안 ${unread}건이 있어요` : '나에게 온 일자리 제안', '', unread || '')}
    ${bigCard('data-act="nav" data-v="sent"', 'file', '보낸 <em>제안</em>', answers ? `새 답 ${answers}건이 있어요` : '내가 보낸 제안의 답', '', answers || '')}
    <p class="small" style="text-align:center">${S.me ? esc(S.me.name) + '님으로 이용 중이에요.' : '인재 찾기는 가입 없이 둘러볼 수 있어요.'}</p>
  </main>${tabs('home')}`;
};

V.near = () => {
  const counts = {}; let unknown = 0;
  S.jobs.forEach(j => { if (j.region) counts[j.region] = (counts[j.region] || 0) + 1; else unknown++; });
  const shown = S.allRegions ? REGIONS : REGIONS.slice(0, 6);
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1><em>내 근처</em> 일자리</h1><p>어디에서 일하고 싶으세요?</p></div>
    <button class="wide-pick" data-act="region" data-r="all">${ic('pin', 'pin')}
      <div style="flex:1;min-width:0"><strong>양산시 전체</strong><span>양산시의 모든 지역 일자리 ${S.jobs.length}개 보기</span></div><span class="go">${ic('next')}</span></button>
    <h2 class="sec-h">지역을 선택해 보세요</h2>
    <p class="sec-sub">가나다순으로 정렬되어 있어요.</p>
    <div class="grid2">${shown.map(r => `<button class="region" data-act="region" data-r="${r}"><span>${r}<small>${counts[r] || 0}개</small></span>${ic('next')}</button>`).join('')}</div>
    ${S.allRegions ? '' : `<button class="more" data-act="allRegions">다른 지역 전체보기 (${REGIONS.length - 6}개) ${ic('down')}</button>`}
    ${unknown ? `<p class="hint">주소에 읍·면·동이 없는 공고 ${unknown}개는 '양산시 전체'에서 볼 수 있어요.</p>` : ''}
  </main>${tabs('home')}`;
};

V.region = p => `${header()}<main class="screen">${jobList(p.r === 'all' ? S.jobs : S.jobs.filter(j => j.region === p.r), p.r === 'all' ? '양산시 전체 일자리' : `${esc(p.r)} 일자리`)}</main>${tabs('home')}`;

V.cats = () => {
  const counts = {}; S.jobs.forEach(j => counts[j.cat] = (counts[j.cat] || 0) + 1);
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1><em>업종별</em> 일자리</h1><p>어떤 일을 찾고 계세요?</p></div>
    <div class="grid2">${CATS.map(c => `<button class="cat" data-act="cat" data-c="${c.id}"><span class="ic">${ic(c.icon)}</span><strong>${c.name}</strong><span>${c.desc} · ${counts[c.id] || 0}개</span></button>`).join('')}</div>
    ${S.source === 'live' ? '<p class="hint">업종은 공고 제목을 보고 자동으로 나눴어요. 딱 맞지 않을 수 있어요.</p>' : ''}
  </main>${tabs('home')}`;
};

V.cat = p => { const c = catOf(p.c); return `${header()}<main class="screen">${jobList(S.jobs.filter(j => j.cat === c.id), `${c.name} 일자리`)}</main>${tabs('home')}`; };

V.time = () => {
  const dayOn = S.days.size > 0, slotOn = S.slot !== '전체';
  const list = S.jobs.filter(j => (!dayOn || (j.days && j.days.some(d => S.days.has(d)))) && (!slotOn || j.slot === S.slot));
  const dropped = S.jobs.filter(j => (dayOn && !j.days) || (slotOn && !j.slot)).length;
  const dayLabel = dayOn ? DAYS.filter(d => S.days.has(d)).join('·') : '전체 요일';
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1><em>요일 및 시간별</em> 일자리</h1><p>일하고 싶은 요일을 여러 개 고를 수 있어요.</p></div>
    <section aria-labelledby="h-day"><h2 class="sec-h" id="h-day">근무 요일</h2>
      <div class="chips" style="margin-top:.6rem">
        <button class="chip" data-act="day" data-d="전체" aria-pressed="${!dayOn}">전체</button>
        ${DAYS.map(d => `<button class="chip ${d === '일' ? 'sun' : ''}" data-act="day" data-d="${d}" aria-pressed="${S.days.has(d)}">${d}</button>`).join('')}
      </div></section>
    <section aria-labelledby="h-slot"><h2 class="sec-h" id="h-slot">근무 시간</h2>
      <div class="chips" style="margin-top:.6rem">
        ${['전체', '오전', '오후', '종일', '시간 협의'].map(s => `<button class="chip" data-act="slot" data-s="${s}" aria-pressed="${S.slot === s}">${s}</button>`).join('')}
      </div></section>
    <p class="summary">${dayLabel} / ${slotOn ? S.slot : '전체 시간'}</p>
    ${jobList(list, '조건에 맞는 일자리', dropped ? `공고에 요일·시간이 적혀 있지 않은 ${dropped}개는 빠졌어요. '전체'로 보면 모두 보여요.` : '')}
  </main>${tabs('home')}`;
};

V.job = p => {
  const j = jobById(p.id);
  if (!j) return `${header()}<main class="screen"><div class="empty">이 공고는 더 이상 없어요. 마감되었을 수 있어요.</div></main>${tabs('home')}`;
  const closed = j.status === '모집마감';
  const row = (k, v) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : '';
  return `${header()}
  <main class="screen" style="padding-bottom:calc(12rem + env(safe-area-inset-bottom,0px))">
    <div class="detail-h">
      <div>${pill(j.status)} ${j.kind ? `<span class="tag plain">${esc(j.kind)}</span>` : ''}</div>
      <h1>${j.source === 'sample' ? '예시 · ' : ''}${esc(j.title)}</h1>
      <p class="meta-line">${ic('pin')}${esc(placeText(j))} · ${catOf(j.cat).name}</p>
    </div>
    ${notice()}
    <section class="box"><h2>근무 조건</h2>
      <dl class="kv">
        <dt>근무 요일</dt><dd>${daysText(j.days)}</dd>
        <dt>근무 시간</dt><dd>${esc(j.timeText || (j.slot ? SLOT_TIME[j.slot] : '공고에서 확인'))}</dd>
        <dt>급여</dt><dd>${esc(j.pay || '공고에서 확인')}</dd>
        ${row('근무지', j.addr)}
      </dl></section>
    <section class="box"><h2>모집 및 지원</h2>
      <dl class="kv">
        ${row('지원 자격', j.who)}
        ${j.people ? `<dt>모집 인원</dt><dd>${j.people}명</dd>` : ''}
        <dt>모집 상태</dt><dd>${pill(j.status)}</dd>
        ${row('접수 기간', j.period)}
        ${row('접수 방법', j.apply)}
        ${row('기관', j.org)}
        ${row('담당', j.clerk)}
      </dl></section>
    ${j.statusGuessed ? '<p class="hint">공고에서 마감일을 찾지 못해, 올라온 날로부터 3주까지를 모집중으로 보여 드려요. 원문에서 꼭 확인해 주세요.</p>' : ''}
    ${j.ageUncertain ? '<p class="hint">이 공고는 \'나이 무관\'으로만 적혀 있어요. 실제로 어르신을 뽑는지 전화로 먼저 확인해 보세요.</p>' : ''}
    ${j.url || (j.attachments && j.attachments.length) ? `<section class="box"><h2>원문과 첨부</h2>
      <p class="small">출처: ${esc(j.sourceName || SOURCE_SHORT[j.source] || '')}${j.postedAt ? ' · 올라온 날 ' + esc(j.postedAt.slice(0, 4) + '.' + j.postedAt.slice(4, 6) + '.' + j.postedAt.slice(6)) : ''}</p>
      <div style="display:flex;flex-direction:column;gap:.5rem;margin-top:.6rem">
        ${j.url ? `<a class="btn line" href="${esc(j.url)}" target="_blank" rel="noopener">${ic('file')}공고 원문 보기</a>` : ''}
        ${(j.attachments || []).map(a => `<a class="btn ghost" href="${esc(a.url)}" target="_blank" rel="noopener">${ic('download')}${esc(a.name)}</a>`).join('')}
      </div></section>` : ''}
  </main>
  <div class="sticky-cta"><div class="cta-row">${saveBtn(j.id)}<button class="btn primary big" data-act="call" data-id="${esc(j.id)}" ${closed ? 'disabled' : ''}>${ic('phone')}${closed ? '모집이 마감되었어요' : '전화문의하기'}</button></div></div>
  ${tabs('home')}`;
};

/* ---- 재능연결은행 ---- */
const FIELD_NAMES = CATS.map(c => c.name); // 경력 분야 = 일자리 업종 (같은 12개)
const STATUS_TEXT = { sent: ['답을 기다리는 중', 'soon'], accepted: ['관심 있어요 · 번호 공개', 'open'], declined: ['사양했어요', 'closed'] };
const statusPill = st => { const [t, c] = STATUS_TEXT[st] || STATUS_TEXT.sent; return `<span class="pill ${c}">${t}</span>`; };
const loadingView = title => `${header()}<main class="screen"><div class="page-h"><h1>${title}</h1><p>불러오는 중이에요…</p></div></main>${tabs('home')}`;
const NEEDS_LOGIN = ['talent', 'contact', 'received', 'sent', 'offerNew'];

/* 1. 경력 등록 (가입 후) */
V.talent = () => {
  if (S.talents === null) { loadMine(); return loadingView('<em>경력</em> 등록'); }
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1><em>경력</em> 등록</h1><p>해 오신 일을 남기면 다른 분이 보고 일자리를 제안해요.</p></div>
    <button class="btn primary big" data-act="rqTalent">${ic('mic')}말로 경력 등록</button>
    <p class="small" style="margin-top:-.3rem">간편 이력서와 같은 질문 팝업이에요. 질문에 답하면 마지막에 경력을 다듬어 등록해요.</p>
    <h2 class="sec-h">내 경력 ${S.talents.length}개</h2>
    ${S.talents.length ? S.talents.map(t => `<div class="talent">
      <span class="tag">${esc(t.field)}</span><strong>${esc(t.title)}</strong>${t.note ? `<p>${esc(t.note)}</p>` : ''}
      ${S.confirm === 'talent:' + t.id
        ? `<div class="row-btns" style="flex-direction:row"><button class="btn ghost" data-act="confirmNo">취소</button><button class="btn primary" data-act="delTalent" data-id="${esc(t.id)}">지우기</button></div>`
        : `<button class="btn ghost" style="min-height:2.8rem;font-size:.9rem;margin-top:.3rem" data-act="confirmAsk" data-k="talent:${esc(t.id)}">${ic('trash')}이 경력 지우기</button>`}
    </div>`).join('') : '<div class="empty">아직 등록한 경력이 없어요.<br>위의 버튼을 눌러 말로 등록해 보세요.</div>'}
    <button class="switch-row" role="switch" aria-checked="${S.me.share}" data-act="share">
      <div class="tx"><b>다른 분들에게 내 경력 보여주기</b><span>${S.me.share ? '켜짐 · 이름 일부와 나이대, 경력만 보여요.' : '꺼짐 · 새 제안을 받지 않아요.'}</span></div><span class="tog" aria-hidden="true"></span></button>
  </main>${tabs('home')}`;
};

/* 2. 인재 찾기 (둘러보기는 가입 없이, 제안은 가입 후) */
V.hire = () => {
  const H = S.hire;
  if (H.list === null) { loadHire(); return loadingView('<em>인재</em> 찾기'); }
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1><em>인재</em> 찾기</h1><p>찾는 분을 말로 하시거나 적어 주세요.</p></div>
    <div class="mic-wrap" style="padding-top:0">
      <button class="mic" id="mic" data-act="micHire" aria-label="말로 찾기">${ic('mic')}</button>
      <p class="mic-msg" id="mic-msg" aria-live="polite">${H.parsing ? '말씀을 조건으로 정리하고 있어요…' : '마이크를 누르고 찾는 분을 말씀해 주세요'}</p>
      <p class="interim" id="interim"></p>
      <p class="small" style="text-align:center">예: "20년 넘게 운전한 60대 분 찾아줘"</p>
    </div>
    <div class="field"><label for="h-q">또는 글자로 <span class="small">(예: 조리 경력 10년 이상)</span></label>
      <div class="with-mic"><input id="h-q" value="${esc(H.q)}" maxlength="100" enterkeyhint="search"><button class="btn primary" style="width:auto;flex:none;white-space:nowrap" data-act="hireSearch" ${H.parsing ? 'disabled' : ''}>찾기</button></div></div>
    ${H.chips && H.chips.length ? `<section class="query-box" aria-label="검색 조건">
      <b>${ic('sparkle')}${H.method && H.method !== 'rule' ? 'AI가 정리한 조건으로 찾았어요' : '이 조건으로 찾았어요'}</b>
      <div class="qchips">${H.chips.map(c => `<button class="qchip" data-act="dropFilter" data-k="${esc(c.key)}" aria-label="${esc(c.label)} 조건 빼기">${esc(c.label)} <span aria-hidden="true">✕</span></button>`).join('')}</div>
      ${(H.notes || []).map(n => `<p class="small">${ic('info')} ${esc(n)}</p>`).join('')}
      <button class="btn ghost" style="min-height:2.6rem;font-size:.9rem" data-act="clearQuery">조건 모두 지우기</button>
    </section>` : (H.notes || []).map(n => `<p class="hint">${esc(n)}</p>`).join('')}
    ${H.showFields || H.field ? `<div class="chips">
      <button class="chip" data-act="hireField" data-f="" aria-pressed="${!H.field}">전체</button>
      ${FIELD_NAMES.map(f => `<button class="chip" data-act="hireField" data-f="${f}" aria-pressed="${H.field === f}">${f}</button>`).join('')}
    </div>` : `<button class="more" data-act="showFields">분야로 고르기 (${FIELD_NAMES.length}개) ${ic('down')}</button>`}
    <p class="count" id="hire-count" aria-live="polite"><b>${H.list.length}</b>명의 경력</p>
    ${H.excluded && (H.excluded.noAge || H.excluded.noYears) ? `<p class="hint">${H.excluded.noAge ? `태어난 해를 적지 않은 ${H.excluded.noAge}명은 나이 조건에서 빠졌어요. ` : ''}${H.excluded.noYears ? `경력에 햇수가 없는 ${H.excluded.noYears}명은 경력 기간 조건에서 빠졌어요.` : ''}</p>` : ''}
    ${H.list.length ? H.list.map(t => `<div class="talent">
      <div style="display:flex;justify-content:space-between;gap:.5rem;align-items:center"><span class="tag">${esc(t.field)}</span><span class="small">${esc(t.who)}</span></div>
      <strong>${esc(t.title)}</strong>${t.note ? `<p>${esc(t.note)}</p>` : ''}
      ${t.text !== t.title ? `<p class="note-text small">${esc(t.text)}</p>` : ''}
      ${t.myOffer ? `<p>${statusPill(t.myOffer)}</p>` : ''}
      ${t.myOffer === 'sent'
        ? `<button class="btn line" data-act="nav" data-v="sent">${ic('file')}보낸 제안에서 답 확인하기</button>`
        : `<button class="btn primary" data-act="offerNew" data-id="${esc(t.talentId)}">${ic('phone')}${t.myOffer ? '다시 일자리 제안하기' : '일자리 제안하기'}</button>`}
    </div>`).join('') : '<div class="empty">조건에 맞는 경력이 없어요.<br>다른 분이 경력을 등록하면 여기에 보여요.</div>'}
  </main>${tabs('home')}`;
};

V.offerNew = p => {
  if (S.hire.list === null) { loadHire(); return loadingView('일자리 <em>제안</em>'); }
  const t = (S.hire.list || []).find(x => x.talentId === p.id);
  if (t && t.mine) return `${header()}<main class="screen"><div class="page-h"><h1>일자리 <em>제안</em></h1></div>
    <div class="empty">본인 경력에는 일자리 제안을 할 수 없어요.<br>다른 분의 경력에 제안해 주세요.</div>
    <button class="btn primary big" data-act="back">인재 찾기로 돌아가기</button></main>${tabs('home')}`;
  if (!t) return `${header()}<main class="screen"><div class="empty">경력을 찾을 수 없어요.</div></main>${tabs('home')}`;
  const err = S.offerErr ? `<p class="err" role="alert">${esc(S.offerErr)}</p>` : '';
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1>일자리 <em>제안</em></h1><p>${esc(t.who)}님께 일자리를 제안해요.</p></div>
    <div class="talent"><span class="tag">${esc(t.field)}</span><strong>${esc(t.title)}</strong></div>
    <div class="field"><label for="o-org">기관·가게 이름 (필수)</label><div class="with-mic"><input id="o-org" maxlength="40" placeholder="예: 양산 OO복지관" value="${esc(S.me.org || '')}">${micFor('o-org', 'text')}</div></div>
    <div class="field"><label for="o-title">어떤 일인가요? (필수)</label><div class="with-mic"><input id="o-title" maxlength="80" placeholder="예: 복지관 차량 운행">${micFor('o-title', 'text')}</div></div>
    <div class="field"><label for="o-schedule">근무 일정</label><div class="with-mic"><input id="o-schedule" maxlength="60" placeholder="예: 주 3회 · 오전">${micFor('o-schedule', 'text')}</div></div>
    <div class="field"><label for="o-pay">급여</label><div class="with-mic"><input id="o-pay" maxlength="60" placeholder="예: 시급 12,000원">${micFor('o-pay', 'text')}</div></div>
    <div class="field"><label for="o-msg">하고 싶은 말</label><div class="with-mic"><textarea id="o-msg" maxlength="300" placeholder="예: 경력을 보고 연락드립니다. 편하실 때 전화 주세요."></textarea>${micFor('o-msg', 'append')}</div></div>
    <p class="hint">받는 분에게 기관·가게 이름과 내 번호가 보여요. 그분이 '관심 있어요'를 누르면 그분 번호가 나에게 보여요.</p>
    ${err}
    <button class="btn primary big" data-act="offerSend" data-id="${esc(t.talentId)}">일자리 제안 보내기</button>
  </main>${tabs('home')}`;
};

/* 받은 제안 / 보낸 제안 */
function receivedCard(o) {
  return `<div class="offer">
      <div style="display:flex;justify-content:space-between;gap:.5rem;align-items:center"><span class="from">${esc(o.org)}</span>${o.readAt ? statusPill(o.status) : '<span class="pill new">새 제안</span>'}</div>
      <strong>${esc(o.title)}</strong>
      <div class="tags">${o.paid ? '<span class="tag pay">유급</span>' : ''}${o.schedule ? `<span class="tag">${esc(o.schedule)}</span>` : ''}${o.pay ? `<span class="tag plain">${esc(o.pay)}</span>` : ''}</div>
      ${o.message ? `<p class="small">“${esc(o.message)}”</p>` : ''}
      ${o.talentTitle ? `<p class="small">내 경력: ${esc(o.talentTitle)}</p>` : ''}
      ${o.status === 'sent' ? `<div class="row-btns" style="flex-direction:row"><button class="btn ghost" data-act="respond" data-id="${esc(o.id)}" data-a="declined">사양할게요</button><button class="btn primary" data-act="respond" data-id="${esc(o.id)}" data-a="accepted">관심 있어요</button></div>` : ''}
      ${o.status === 'declined'
        ? (S.confirm === 'hide:' + o.id
          ? `<div class="row-btns" style="flex-direction:row"><button class="btn ghost" data-act="confirmNo">취소</button><button class="btn primary" data-act="hideOffer" data-id="${esc(o.id)}">지우기</button></div>`
          : `<button class="btn ghost" data-act="confirmAsk" data-k="hide:${esc(o.id)}">${ic('trash')}목록에서 지우기</button>`)
        : `<button class="btn ${o.status === 'sent' ? 'line' : 'primary'}" data-act="callOffer" data-id="${esc(o.id)}">${ic('phone')}제안한 분에게 전화하기</button>`}</div>`;
}
function sentCard(o) {
  return `<div class="offer">
      <div style="display:flex;justify-content:space-between;gap:.5rem;align-items:center"><span class="from">${esc(o.who)} · ${esc(o.field)}</span>${o.newAnswer ? '<span class="pill new">새 답</span>' : statusPill(o.status)}</div>
      <strong>${esc(o.title)}</strong>
      <p class="small">상대 경력: ${esc(o.talentTitle)}</p>
      ${o.readAt ? `<p class="seen yes">${ic('check')}상대가 읽었어요 · ${fmtTime(o.readAt)}</p>` : '<p class="seen no">아직 읽지 않았어요</p>'}
      ${o.status === 'accepted' && o.seekerPhone ? `<p><b>${esc(o.seekerName)}</b>님 <span class="phone-big" style="font-size:1.3rem;display:block">${esc(o.seekerPhone)}</span></p>
        <a class="btn primary" href="${telHref(o.seekerPhone)}">${ic('phone')}전화하기</a>` : ''}
      ${o.status === 'sent' && o.readAt ? '<p class="small">읽었지만 아직 답이 없어요. 상대가 내 번호로 먼저 전화할 수도 있어요.</p>' : ''}
      ${o.status === 'declined' ? '<p class="small">상대가 사양했어요.</p>' : ''}
    </div>`;
}
V.received = () => {
  if (S.offers === null || S.sent === null) { loadContact(); return loadingView('받은 <em>제안</em>'); }
  const waiting = S.offers.filter(o => o.status === 'sent').length;
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1>받은 <em>제안</em> ${S.offers.length}건</h1><p>제안을 보고 답해 주세요. 열어 보면 보낸 분에게 '읽음'으로 보여요.</p></div>
    ${waiting ? `<p class="hint">'관심 있어요'를 누르면 제안한 분에게만 내 번호가 보여요.</p>` : ''}
    ${S.offers.length ? S.offers.map(receivedCard).join('') : '<div class="empty">받은 제안이 없어요.<br>경력을 등록하면 일자리 제안을 받을 수 있어요.</div>'}
    <button class="btn ghost" data-act="refreshContact">새로 확인하기</button>
  </main>${tabs('home')}`;
};
V.sent = () => {
  if (S.offers === null || S.sent === null) { loadContact(); return loadingView('보낸 <em>제안</em>'); }
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1>보낸 <em>제안</em> ${S.sent.length}건</h1><p>상대가 읽었는지, '관심 있어요'를 눌렀는지 볼 수 있어요.</p></div>
    ${S.sent.length ? S.sent.map(sentCard).join('') : '<div class="empty">보낸 제안이 없어요.<br>인재 찾기에서 제안해 보세요.</div>'}
    <button class="btn ghost" data-act="refreshContact">새로 확인하기</button>
  </main>${tabs('home')}`;
};
V.contact = () => V.received(); // 예전 이름 호환

/* 가입이 필요할 때만 나오는 화면 */
V.auth = () => `${header()}
  <main class="screen">
    <div class="page-h"><h1>가입이 <em>필요해요</em></h1><p>경력 등록과 제안 보내기·받기는 가입한 분만 쓸 수 있어요.</p></div>
    ${bigCard('data-act="joinStart"', 'user', '처음이에요<br><em>가입하기</em>', '휴대폰 번호와 비밀번호 4자리면 돼요')}
    ${S.authMode === 'pin' ? bigCard('data-act="nav" data-v="login"', 'lock', '가입했어요<br><em>로그인</em>', '번호와 비밀번호로 들어가요') : ''}
  </main>${tabs('home')}`;

/* ---- 가입 ---- */
const JFIELDS = [{ k: 'name', id: 'j-name', ask: '이름을 말씀해 주세요' }, { k: 'birthYear', id: 'j-birth', ask: '태어난 해를 말씀해 주세요 (예: 천구백오십팔년)' }, { k: 'phone', id: 'j-phone', ask: '휴대폰 번호를 말씀해 주세요' }];
V.join = () => {
  const J = S.join, pin = S.authMode === 'pin', total = pin ? 2 : 3, a = J.active || 0;
  const bar = `<div class="join-steps" aria-label="${total}단계 중 ${J.step}단계">${Array.from({ length: total }, (_, i) => `<i class="${i < J.step ? 'on' : ''}"></i>`).join('')}</div>`;
  const err = J.err ? `<p class="err" role="alert">${esc(J.err)}</p>` : '';
  if (J.step === 1) return `${header()}
  <main class="screen">${bar}
    <div class="page-h"><h1>개인정보 <em>동의</em></h1><p>재능연결은행에 쓰는 정보와 쓰임새예요.</p></div>
    <div class="consent">
      <dl>
        <dt>모으는 정보</dt><dd>이름, 휴대폰 번호, 태어난 해(선택), 등록한 경력, 주고받은 제안</dd>
        <dt>쓰는 곳</dt><dd>경력을 보고 일자리를 제안하고, 제안에 답하고 연락하는 데만 써요.</dd>
        <dt>남에게 보이는 것</dt><dd>경력에는 이름 일부(김*수)와 나이대만 보여요. 내 번호는 내가 제안을 보낸 상대, 또는 내가 '관심 있어요'를 누른 상대에게만 보여요.</dd>
        <dt>보관 기간</dt><dd>탈퇴할 때까지. 탈퇴하면 바로 모두 지워요.</dd>
      </dl>
    </div>
    <button class="check" role="checkbox" aria-checked="${!!J.consent}" data-act="consent"><span class="box2">${J.consent ? ic('check') : ''}</span>위 내용을 읽었고 동의합니다 (필수)</button>
    ${err}
    <button class="btn primary big" data-act="joinNext1" ${J.consent ? '' : 'disabled'}>다음</button>
  </main>${tabs('home')}`;
  const ok = k => J[k] ? `<span class="ok">${ic('check')}</span>` : '';
  if (J.step === 2) return `${header()}
  <main class="screen">${bar}
    <div class="page-h"><h1>가입 <em>정보</em></h1><p>마이크를 누르고 말씀하시거나, 글자로 적어 주세요.</p></div>
    <div class="field ${a === 0 ? 'active' : ''}"><label for="j-name">이름 ${ok('name')}</label><input id="j-name" data-jk="name" autocomplete="name" value="${esc(J.name)}" maxlength="20"></div>
    <div class="field ${a === 1 ? 'active' : ''}"><label for="j-birth">태어난 해 <span class="small">(선택)</span> ${ok('birthYear')}</label><input id="j-birth" data-jk="birthYear" inputmode="numeric" placeholder="예: 1958" value="${esc(J.birthYear || '')}" maxlength="4"></div>
    <div class="field ${a === 2 ? 'active' : ''}"><label for="j-phone">휴대폰 번호 ${ok('phone')}</label><input id="j-phone" data-jk="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-1234-5678" value="${esc(J.phone)}" maxlength="13"></div>
    <div class="mic-wrap">
      <button class="mic" id="mic" data-act="micJoin" aria-label="말로 입력하기">${ic('mic')}</button>
      <p class="mic-msg" id="mic-msg" aria-live="polite">마이크를 누르고 ${JFIELDS[a].ask}</p>
      <p class="interim" id="interim"></p>
    </div>
    ${pin ? `<div class="field"><label for="j-pin">비밀번호 (숫자 4자리)</label><input id="j-pin" class="code" type="password" inputmode="numeric" autocomplete="new-password" maxlength="4" value="${esc(J.pin || '')}"></div>
    <div class="field"><label for="j-pin2">비밀번호 한 번 더</label><input id="j-pin2" class="code" type="password" inputmode="numeric" autocomplete="new-password" maxlength="4" value="${esc(J.pin2 || '')}"></div>
    <p class="small">${ic('lock')} 비밀번호는 옆 사람이 들을 수 있어 말 대신 숫자로 눌러 주세요.</p>` : ''}
    ${err}
    ${J.exists ? `<button class="btn line" data-act="nav" data-v="login">로그인하러 가기</button>` : ''}
    <button class="btn primary big" data-act="${pin ? 'signup' : 'sendCode'}" ${J.busy ? 'disabled' : ''}>${J.busy ? '잠시만요…' : pin ? '가입 완료' : '인증번호 받기'}</button>
  </main>${tabs('home')}`;
  return `${header()}
  <main class="screen">${bar}
    <div class="page-h"><h1>인증번호 <em>입력</em></h1><p>${esc(J.phone)} 로 보낸 6자리 숫자를 넣어 주세요.</p></div>
    ${J.devCode ? `<p class="dev">개발 모드라 문자가 실제로 가지 않았어요. 인증번호: <b>${esc(J.devCode)}</b></p>` : ''}
    <div class="field"><label for="j-code">인증번호</label><input id="j-code" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" value="${esc(J.code || '')}"></div>
    ${err}
    <button class="btn primary big" data-act="verify" ${J.busy ? 'disabled' : ''}>${J.busy ? '확인 중…' : '가입 완료'}</button>
    <button class="btn ghost" data-act="resend">인증번호 다시 받기</button>
  </main>${tabs('home')}`;
};

V.login = () => {
  const L = S.login || (S.login = { phone: '', err: '' });
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1><em>로그인</em></h1><p>가입할 때 쓴 휴대폰 번호와 비밀번호 4자리를 넣어 주세요.</p></div>
    <div class="field"><label for="l-phone">휴대폰 번호</label><div class="with-mic"><input id="l-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-1234-5678" value="${esc(L.phone)}" maxlength="13">${micFor('l-phone', 'phone')}</div></div>
    <div class="field"><label for="l-pin">비밀번호 (숫자 4자리)</label><input id="l-pin" class="code" type="password" inputmode="numeric" autocomplete="current-password" maxlength="4"></div>
    ${L.err ? `<p class="err" role="alert">${esc(L.err)}</p>` : ''}
    <button class="btn primary big" data-act="login" ${L.busy ? 'disabled' : ''}>${L.busy ? '잠시만요…' : '로그인'}</button>
    <p class="small">비밀번호를 잊으셨다면 다른 휴대폰 번호로 새로 가입해 주세요. (비밀번호를 대신 바꿔 주는 관리자 기능은 없어요)</p>
  </main>${tabs('home')}`;
};

/* ---- 간편 이력서 (이 기기에만 저장) ----
 * 한 번에 질문 하나씩 큰 팝업으로 묻는다: (질문 읽어 주기) → 바로 듣기 → [맞아요]/[다시 말하기] → 다음 질문.
 * 고르는 항목은 큰 버튼만 눌러도 되고, 모든 질문에 [건너뛰기]·[글자로 쓰기]가 있다. 답할 때마다 이 휴대폰에 저장한다. */
const SLOTS = ['오전', '오후', '종일', '시간 협의'];
const RQ = [
  { k: 'name', keys: ['name'], label: '이름', ask: '성함이 어떻게 되세요?', ph: '예: 김순자', type: 'text', parse: t => { const v = parseName(t); return v ? { name: v } : null; } },
  { k: 'age', keys: ['age', 'birthYear'], label: '나이', ask: '나이가 어떻게 되세요?', sub: '"일흔둘" 또는 "오십팔년생"처럼 말씀하셔도 돼요', ph: '예: 72', mode: 'numeric', type: 'text', parse: parseAgeAnswer },
  { k: 'gender', tph: '예: 여자', keys: ['gender'], label: '성별', ask: '남자분이세요, 여자분이세요?', type: 'one', opts: ['남성', '여성'], parse: t => { const v = parseGender(t); return v ? { gender: v } : null; } },
  { k: 'region', tph: '예: 물금', keys: ['region'], label: '사는 동네', ask: '사시는 동네가 어디세요?', sub: '가까운 일자리를 찾을 때 써요', type: 'one', opts: [...REGIONS, '양산 밖'], parse: t => { const v = parseRegion(t); return v ? { region: v } : null; } },
  { k: 'phone', keys: ['phone'], label: '연락처', ask: '휴대폰 번호를 말씀해 주세요', sub: '이 휴대폰에만 저장돼요', ph: '예: 010-1234-5678', mode: 'tel', type: 'text', parse: t => { const v = parsePhone(t); return /^\d{2,3}-\d{3,4}-\d{4}$/.test(v) ? { phone: v } : null; } },
  { k: 'wants', tph: '예: 청소, 경비', keys: ['wants'], label: '하고 싶은 일', ask: '어떤 일을 하고 싶으세요?', sub: '여러 개 골라도 돼요', type: 'many', opts: CATS.map(c => c.name), parse: t => { const v = parseWants(t); return v.length ? { wants: v } : null; } },
  { k: 'when', tph: '예: 평일 오전', keys: ['days', 'slot'], label: '일할 수 있는 때', ask: '언제 일할 수 있으세요?', sub: '요일과 시간을 골라 주세요', type: 'when', parse: parseWhen },
  { k: 'certs', tph: '예: 한식 조리, 사회복지사 2급', keys: ['certs'], label: '자격증·면허', ask: '가지고 계신 자격증이나 면허가 있으세요?', sub: '이름과 급수를 말씀하시면 찾아 드려요. 없으면 "없음"을 눌러 주세요', type: 'cert' },
  { k: 'career', keys: ['career'], label: '경력', ask: '지금까지 해 오신 일을 말씀해 주세요', sub: '예: "아파트 경비를 5년 했어요"', ph: '해 오신 일을 적어 주세요', type: 'long', parse: t => t.trim() ? { career: t.trim() } : null }
];
function resumeValue(q, r = S.resume) {
  if (q.k === 'age') return r.age ? r.age + (r.birthYear ? ` (${r.birthYear}년생)` : '') : '';
  if (q.k === 'when') return [r.days && r.days.length ? (r.days.length === 7 ? '매일' : r.days.join('·')) : '', r.slot || ''].filter(Boolean).join(' · ');
  const v = r[q.k]; return Array.isArray(v) ? v.join(', ') : (v || '');
}

V.resume = () => {
  const r = S.resume, done = RQ.filter(q => resumeValue(q)).length, ok = `<span class="ok">${ic('check')}</span>`;
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1>간편 <em>이력서</em></h1><p>질문에 하나씩 답하면 이력서가 만들어져요. 말로 해도, 버튼을 눌러도 돼요.</p></div>
    <button class="btn primary big" data-act="rqStart" data-i="${done && done < RQ.length ? RQ.findIndex(q => !resumeValue(q)) : 0}">${ic('mic')}${done === 0 ? '말로 이력서 만들기' : done < RQ.length ? `이어서 답하기 (${done}/${RQ.length})` : '처음부터 다시 답하기'}</button>
    <section class="box" aria-labelledby="r-sum"><h2 id="r-sum">내 이력서 <span style="color:var(--accent)">${done}/${RQ.length}</span></h2>
      <div class="rq-list">${RQ.map((q, i) => { const v = resumeValue(q); return `
        <button class="rq-row" data-act="rqOne" data-i="${i}" aria-label="${q.label} 고치기">
          <span class="lb">${q.label} ${v ? ok : ''}</span><span class="vl${v ? '' : ' none'}">${esc(v || '아직 없음')}</span><span class="fix">${v ? '고치기' : '답하기'}</span></button>`; }).join('')}</div>
    </section>
    ${done ? `<button class="btn line" data-act="back">${ic('check')}다 됐어요</button>` : ''}
    <p class="small">간편 이력서는 이 휴대폰에만 저장돼요. 답할 때마다 바로 저장돼요.</p>
  </main>${tabs('my')}`;
};

/* 질문 팝업 */
let W = null, wrec = null;
const canSpeak = () => 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
function wSpeak(text, then) {
  let fired = false; const once = () => { if (!fired) { fired = true; then && then(); } };
  if (!W || !W.tts || !canSpeak()) { once(); return; }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.92;
    const v = speechSynthesis.getVoices().find(x => /^ko/i.test(x.lang)); if (v) u.voice = v;
    u.onend = once; u.onerror = once;
    speechSynthesis.speak(u);
    setTimeout(once, 1500 + text.length * 280); // 일부 기기는 onend 를 주지 않는다
  } catch (e) { once(); }
}
function wStopAll() { if (wrec) { try { wrec.abort(); } catch (e) {} wrec = null; } if (canSpeak()) try { speechSynthesis.cancel(); } catch (e) {} if (W) W.listening = false; }
function openResumeWizard(start, single, mode) {
  stopListening(); closeLayer();
  // 팝업이 열리면 바로 듣는다. 질문 읽어 주기는 기본 꺼짐 (켜면 다 읽은 뒤 듣기 — 읽는 소리를 마이크가 받아 적지 않게)
  let tts = false; try { tts = localStorage.getItem('tts') === '1'; } catch (e) {}
  const el = document.createElement('div'); el.className = 'ask'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '간편 이력서 질문');
  W = { el, mode: mode || 'resume', phase: 'q', fromSum: false, idx: start || 0, single: !!single, tts, draft: null, orig: '', fresh: true, typing: false, listening: false, msg: '', pol: null };
  el.addEventListener('click', wClick);
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'w-txt') { e.preventDefault(); const b = el.querySelector('[data-w="typed"]'); if (b) b.click(); } });
  el.addEventListener('input', e => {
    if (W && e.target.id === 'w-txt' && RQ[W.idx].type === 'cert') { // 자격증은 적는 동안 바로 비슷한 자격증을 보여 준다
      const t = e.target.value.trim(), r = t.length >= 2 ? window.DasiCerts.searchCerts(t) : null;
      W.cand = r && (r.add.length || r.cands.length) ? { list: [...r.add.map(v => ({ v, sub: '' })), ...r.cands], notes: r.notes, title: '이 중에 있나요? 눌러서 넣어 주세요', best: true } : null;
      const slot = W.el.querySelector('#w-cand-slot'); if (slot) slot.innerHTML = wCandHtml(W.draft);
      return;
    }
    if (!W || e.target.id !== 'w-in') return;
    const q = RQ[W.idx], v = e.target.value;
    if (q.k === 'age') Object.assign(W.draft, parseAgeAnswer(v) || { age: v.trim(), birthYear: '' }); else W.draft[q.k] = v;
    W.fresh = false; W.msg = ''; W.msgWarn = false; if (q.k === 'career') W.pol = null;
    wDock(); // 글자를 칠 때마다 전체를 다시 그리면 입력칸이 깜빡이므로 아래 버튼만 바꾼다
  });
  layer.appendChild(el);
  if (start === 'sum') { W.idx = 0; wSummary(); } else wShow(); // 다 답한 이력서는 요약 카드부터
}
const wVals = (q, d) => JSON.stringify(q.keys.map(k => d[k] || ''));
function wShow() {
  const q = RQ[W.idx], r = S.resume;
  W.draft = {}; q.keys.forEach(k => { W.draft[k] = Array.isArray(r[k]) ? r[k].slice() : (r[k] || ''); });
  W.orig = wVals(q, W.draft); // '원래 답으로 되돌리기'와 '바뀌었는지' 판단에 쓴다
  W.fresh = true;             // 이 질문에서 아직 아무것도 바꾸지 않았다 → 처음 말한 답이 예전 답을 '대신'한다
  W.phase = 'q'; W.typing = false; W.msg = ''; W.msgWarn = false; W.pol = null; W.cand = null;
  wDraw();
  const h = W.el.querySelector('.q'); if (h) h.focus({ preventScroll: true });
  const myIdx = W.idx;
  wSpeak(q.ask, () => { if (W && W.phase === 'q' && W.idx === myIdx && !W.typing) wListen(); });
}
const wHasVal = (q, d) => q.keys.some(k => filled(d[k]));
const wChanged = () => wVals(RQ[W.idx], W.draft) !== W.orig;
const isTextQ = q => q.type === 'text' || q.type === 'long';
/* 답 카드: 지금 답(또는 새로 들은 답)을 크게. 말하는 중인 글은 카드 안에 회색으로 보인다 */
function wAnswer(q, d) {
  const v = q.k === 'age' ? (d.age ? d.age + (d.birthYear ? ` (${d.birthYear}년생)` : '') : '') : d[q.k];
  const head = !v ? '' : W.pol && !W.pol.busy ? '다듬은 글' : wChanged() ? '새로 들은 답' : '지금 저장된 답';
  if (W.typing) {
    const field = q.type === 'long'
      ? `<textarea id="w-in" class="w-in" placeholder="${esc(q.ph || '')}">${esc(d.career)}</textarea>`
      : `<input id="w-in" class="w-in" ${q.mode ? `inputmode="${q.mode}"` : ''} placeholder="${esc(q.ph || '')}" value="${esc(q.k === 'age' ? d.age : d[q.k])}">`;
    return `<div class="w-ans typing"><div class="w-ans-h"><span>글자로 쓰기</span>${v ? `<button class="w-clear" data-w="clear">${ic('close')}모두 지우기</button>` : ''}</div>${field}</div>`;
  }
  return `<div class="w-ans${v ? '' : ' none'}">
    ${v ? `<div class="w-ans-h"><span data-t="${head}">${head}</span><button class="w-clear" data-w="clear" aria-label="답 지우기">${ic('close')}지우기</button></div>` : ''}
    <p class="w-ans-v" aria-live="polite"><span class="w-ans-t">${v ? esc(v) : ''}</span><span class="w-live"></span>${v ? '' : `<span class="w-ph">${W.listening ? '말씀하시면 여기에 적혀요' : '아직 답이 없어요'}</span>`}</p>
  </div>`;
}
/* 경력 다듬기 — 경력 질문 안에서 바로 (재능연결은행에 올릴 글과 이력서의 경력이 같은 글이 되게) */
function wPolBox(q, d) {
  if (q.k !== 'career' || !S.me || W.typing || W.listening || !d.career.trim()) return '';
  const P = W.pol;
  if (P && P.busy) return `<button class="btn line" disabled>${ic('sparkle')}다듬는 중이에요…</button>`;
  if (P) return `<div class="w-pol"><span class="lbl">${ic('check')}${esc(P.label)}</span>
    ${P.fixes.length ? `<div class="fixes" aria-label="고친 낱말">${P.fixes.slice(0, 8).map(f => `<span class="fix"><s>${esc(f.from)}</s> → <b>${esc(f.to)}</b></span>`).join('')}</div>` : ''}
    <button class="btn ghost" data-w="unpolish">다듬기 전 글로 되돌리기</button></div>`;
  return `<button class="btn line" data-w="polish">${ic('sparkle')}문장 다듬기 (맞춤법·띄어쓰기)</button>`;
}
function wDockHtml() {
  const q = RQ[W.idx], d = W.draft, n = RQ.length, has = wHasVal(q, d), changed = wChanged();
  const okLabel = !changed ? (W.single ? '그대로 두기' : '그대로 두고 다음') : W.single ? '맞아요, 저장' : W.idx === n - 1 ? '맞아요, 끝내기' : '맞아요, 다음';
  const msg = W.msg || (W.listening ? (has ? '듣고 있어요… 새로 말씀하시면 바뀌어요' : isTextQ(q) ? '듣고 있어요… 말씀하시면 위 칸에 적혀요' : '듣고 있어요… 말씀하시면 알아듣고 골라 드려요') : W.typing ? '다 쓰셨으면 아래 버튼을 눌러 주세요' : has ? (changed ? '맞으면 아래 버튼을 눌러 주세요' : '고치려면 마이크를 누르고 새로 말씀해 주세요') : isTextQ(q) ? '마이크를 누르고 말씀해 주세요' : '버튼을 누르거나, 마이크를 누르고 말씀해 주세요');
  const micLbl = W.listening ? '멈추기' : q.type === 'cert' ? '말로 찾기' : (q.type === 'long' || q.type === 'many') && !W.fresh ? '이어 말하기' : '새로 말하기';
  const act = has
    ? `<button class="mic sm${W.listening ? ' on' : ''}" data-w="mic">${ic('mic')}<span>${micLbl}</span></button><button class="btn primary" data-w="next">${ic('check')}${okLabel}</button>`
    : `<button class="btn mic-wide${W.listening ? ' on' : ''}" data-w="mic">${ic('mic')}${W.listening ? '듣고 있어요 · 누르면 멈춤' : '말로 답하기'}</button>`;
  const typeBtn = W.typing ? `<button class="btn line" data-w="voice">${ic('mic')}말로 하기</button>` : `<button class="btn line" data-w="type">${ic('file')}${has && isTextQ(q) ? '글자로 고치기' : '글자로 쓰기'}</button>`;
  return `<p class="w-msg${W.msgWarn ? ' warn' : ''}" aria-live="polite">${esc(msg)}</p>
    <div class="w-act">${act}</div>
    <div class="w-sec"><button class="btn line" data-w="skip">${W.single ? '고치지 않기' : '건너뛰기 ›'}</button>${typeBtn}</div>`;
}
function wDock() { const el = W && W.el.querySelector('.w-dock'); if (el) el.innerHTML = wDockHtml(); }
function wDraw() {
  if (!W || W.phase !== 'q') return; // 요약 카드가 떠 있으면 늦게 온 음성 이벤트가 질문 화면으로 덮어쓰지 않게
  const q = RQ[W.idx], d = W.draft, n = RQ.length;
  const chip = (val, on, act, extra = '') => `<button class="chip big-chip" data-w="${act}" data-v="${esc(val)}" aria-pressed="${on}" ${extra}>${esc(val)}</button>`;
  let body = '';
  if (isTextQ(q)) body = wAnswer(q, d) + wPolBox(q, d);
  else if (q.type === 'one') body = `<div class="w-grid${q.opts.length > 4 ? ' three' : ''}">${q.opts.map(o => chip(o, d[q.k] === o, 'pick')).join('')}</div>`;
  else if (q.type === 'many') body = `<div class="w-grid${q.opts.length > 4 ? ' two' : ''}">${q.opts.map(o => chip(o, d[q.k].includes(o), 'toggle')).join('')}</div>
      ${d[q.k].some(x => !q.opts.includes(x)) ? `<div class="w-tags">${d[q.k].filter(x => !q.opts.includes(x)).map(x => `<span class="w-tag">${esc(x)}<button class="x" data-w="toggle" data-v="${esc(x)}" aria-label="${esc(x)} 빼기">✕</button></span>`).join('')}</div>` : ''}`;
  else if (q.type === 'cert') body = wCertBody(d);
  else if (q.type === 'when') body = `<p class="w-lbl">요일</p><div class="w-days">${DAYS.map(x => chip(x, d.days.includes(x), 'day', x === '일' ? 'class="chip big-chip sun"' : '')).join('')}</div>
      <div class="w-quick"><button class="btn ghost" data-w="days" data-v="평일">평일 (월~금)</button><button class="btn ghost" data-w="days" data-v="주말">주말</button><button class="btn ghost" data-w="days" data-v="매일">매일</button></div>
      <p class="w-lbl">시간</p><div class="w-grid two">${SLOTS.map(x => chip(x, d.slot === x, 'slot')).join('')}</div>`;
  // 고르는 질문의 [글자로 쓰기]: 적은 글을 말로 답한 것과 똑같이 알아듣는다 ("물금" → 물금읍, "평일 오전", "미용사")
  if (!isTextQ(q) && W.typing) body = `<div class="w-add"><input id="w-txt" class="w-in" placeholder="${esc(q.tph || '')}" maxlength="40" aria-label="${esc(q.label)} 글자로 쓰기"><button class="btn primary" data-w="typed">넣기</button></div>` + body;
  if (!isTextQ(q) && !W.typing && W.listening) body += `<p class="w-heard-live" aria-hidden="true"><span class="w-live"></span></p>`;
  const revert = JSON.parse(W.orig).some(filled) && wChanged() ? `<button class="w-revert" data-w="revert">${ic('back')}원래 답으로 되돌리기</button>` : '';
  W.el.innerHTML = `<div class="ask-in">
    <div class="ask-top">
      ${!W.single && W.idx > 0 ? `<button class="w-nav" data-w="prev" aria-label="이전 질문">${ic('back')}이전</button>` : '<span></span>'}
      <span class="w-step">${W.single ? q.label : `${W.idx + 1} / ${n}`}</span>
      <button class="w-nav" data-w="close" aria-label="닫기">닫기 ✕</button>
    </div>
    ${W.single ? '' : `<div class="w-bar" aria-hidden="true"><i style="width:${Math.round((W.idx + 1) / n * 100)}%"></i></div>`}
    <h2 class="q" tabindex="-1">${esc(q.ask)}</h2>${q.sub ? `<p class="w-sub">${esc(q.sub)}</p>` : ''}
    <div class="w-body">${body}${revert}</div>
    <button class="w-tts" data-w="tts" aria-pressed="${W.tts}">${ic(W.tts ? 'volume' : 'volumeOff')}질문 읽어 주기 ${W.tts ? '켬' : '끔'}</button>
    <div class="w-dock">${wDockHtml()}</div>
  </div>`;
  if (W.typing) { const i = W.el.querySelector('#w-in, #w-txt'); if (i) { i.focus(); if (i.id === 'w-in' && i.setSelectionRange) { const L = i.value.length; try { i.setSelectionRange(L, L); } catch (e) {} } } }
}
function wListen() {
  if (!W) return;
  const why = voiceProblem();
  if (why) { W.msg = isTextQ(RQ[W.idx]) ? '이 화면에서는 음성 입력이 안 돼요. "글자로 쓰기"를 눌러 주세요.' : '버튼을 눌러 골라 주세요.'; W.msgWarn = false; wDraw(); return; }
  if (wrec) return;
  if (canSpeak()) try { speechSynthesis.cancel(); } catch (e) {}
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let r; try { r = new SR(); } catch (e) { return; }
  wrec = r; micTip();
  const myIdx = W.idx, q = RQ[myIdx];
  r.lang = 'ko-KR'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = q.type === 'long';
  let got = false;
  r.onstart = () => { if (!W || wrec !== r) return; W.listening = true; W.typing = false; W.msg = ''; W.msgWarn = false; wDraw(); };
  r.onresult = e => {
    if (!W || W.phase !== 'q' || W.idx !== myIdx) return;
    let fin = '', tmp = '';
    for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t; else tmp += t; }
    // 말하는 중인 글: 예전 답을 대신할 때는 예전 답을 감추고 들리는 글만, 이어 붙일 때는 뒤에 회색으로
    const it = W.el.querySelector('.w-live'), box = W.el.querySelector('.w-ans');
    if (it) { const add = q.type === 'long' && !W.fresh && W.draft.career; it.textContent = tmp ? (add ? ' ' : '') + tmp : ''; if (box) { box.classList.toggle('replacing', !!tmp && !add); const h = box.querySelector('.w-ans-h span'); if (h) h.textContent = tmp ? '듣는 중…' : h.dataset.t; } const ph = W.el.querySelector('.w-ph'); if (ph) ph.hidden = !!tmp; }
    if (!fin) return;
    got = true;
    if (q.type === 'long') {
      // 이 질문에서 처음 말한 내용은 예전 경력을 '대신'하고, 그 뒤로 이어 말한 내용은 덧붙인다
      W.draft.career = ((W.fresh ? '' : W.draft.career) + ' ' + fin.trim()).trim();
      W.fresh = false; W.pol = null;
      W.msg = '더 말씀하셔도 이어서 적어요. 다 하셨으면 아래 버튼을 눌러 주세요.'; W.msgWarn = false; wDraw(); return;
    }
    wApply(q, fin.trim());
  };
  r.onerror = e => { if (!W || wrec !== r) return; if (e.error !== 'aborted') { W.msg = VOICE_ERR[e.error] || '잘 듣지 못했어요. 마이크를 다시 눌러 주세요.'; W.msgWarn = e.error !== 'no-speech'; } };
  r.onend = () => { if (wrec === r) wrec = null; if (!W) return; W.listening = false; if (!got && !W.msg) W.msg = '마이크를 눌러 말씀해 주세요'; wDraw(); };
  try { r.start(); } catch (e) { wrec = null; }
}
function wApply(q, text, typed) {
  if (q.type === 'cert') { certFind(text); return; }
  const patch = q.parse(text);
  if (!patch) { W.msg = `"${text}" — 잘 알아듣지 못했어요. 다시 말씀하시거나 ${isTextQ(q) ? '글자로 써' : '버튼을 눌러'} 주세요.`; W.msgWarn = true; wDraw(); return; }
  // 고르는 질문: 이 질문에서 처음 말한 답은 예전 선택을 '대신'하고, 이어서 말하거나 누른 것은 더한다
  if (q.type === 'many') patch[q.k] = W.fresh ? patch[q.k] : mergeMany(W.draft[q.k], patch[q.k]);
  if (q.type === 'when') { if (!patch.days.length) delete patch.days; if (!patch.slot) delete patch.slot; }
  Object.assign(W.draft, patch); W.fresh = false;
  const said = `"${text}"`;
  W.msg = isTextQ(q) ? (typed ? '맞으면 아래 버튼을 눌러 주세요.' : `${said}라고 들었어요. 맞으면 아래 버튼을 눌러 주세요.`)
    : `${said} → ${resumeValue(q, W.draft)}${typed ? '' : ' (들은 대로 골랐어요)'}`;
  W.msgWarn = false;
  wDraw();
}
/* 자격증: 말·글·버튼 → 자격증 찾기(certs.js) → 하나로 정해지면 바로 넣고, 여러 개면 후보를 눌러 고른다 */
function certFind(text, fromChip) {
  const d = W.draft, r = window.DasiCerts.searchCerts(text);
  W.fresh = false; W.msgWarn = false;
  if (r.none) { d.certs = ['없음']; W.cand = null; W.msg = '"없음"으로 했어요'; wDraw(); return; }
  if (!r.add.length && !r.cands.length) { W.msg = `"${text}" — 잘 알아듣지 못했어요. 자격증 이름을 다시 말씀해 주세요.`; W.msgWarn = true; wDraw(); return; }
  if (r.add.length) d.certs = [...new Set([...d.certs.filter(x => x !== '없음'), ...r.add])];
  W.cand = r.cands.length ? { list: r.cands, notes: r.notes, best: !r.add.length && r.cands.length > 1, title: r.add.length ? '이것도 찾았어요. 가지고 계신 것을 눌러 주세요' : fromChip ? '어느 것인가요? 눌러서 골라 주세요' : '찾은 자격증이에요. 가지고 계신 것을 눌러 주세요' } : null;
  const said = fromChip ? '' : `"${text.length > 18 ? text.slice(0, 17) + '…' : text}" → `;
  W.msg = r.add.length ? `${said}${r.add.join(', ')} 넣었어요${r.cands.length ? ' · 위에서 더 골라 주세요' : ''}` : `${said}위에서 맞는 것을 눌러 주세요`;
  wDraw();
  const c = W.el.querySelector('.w-cand'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
// 급수·종류가 있는 자격증을 급수 없이 고르면 → 급수를 고르게 한 번 더 묻는다 ('급수 모름'은 그대로)
const certHasGrades = c => !/모름/.test(c.sub || '') && !/\d급$|특급$|종 |원동기$/.test(c.v) && [...window.DasiCerts.HAND, ...window.DasiCerts.GEN].some(x => x.n === c.v && x.g && !x.weak);
function wCandHtml(d) {
  if (!W.cand) return '';
  const has = v => d.certs.includes(v);
  return `<section class="w-cand" aria-live="polite">
      <div class="w-cand-h"><b>${esc(W.cand.title)}</b><button class="w-clear" data-w="cclose">닫기</button></div>
      ${W.cand.notes.map(n => `<p class="w-note">${ic('info')}${esc(n)}</p>`).join('')}
      <div class="w-cand-list">${W.cand.list.map((c, i) => `<button class="w-cand-b" data-w="cpick" data-v="${esc(c.v)}" ${certHasGrades(c) ? 'data-x="1"' : ''} aria-pressed="${has(c.v)}"><span class="nm">${i === 0 && W.cand.best && !/그대로 넣기/.test(c.sub) ? '<em class="best">가장 비슷해요</em>' : ''}${esc(c.v)}${c.sub ? `<small>${esc(c.sub)}</small>` : ''}</span><span class="ck">${has(c.v) ? `${ic('check')}넣음` : '+ 넣기'}</span></button>`).join('')}</div>
    </section>`;
}
function wCertBody(d) {
  const C = window.DasiCerts, mine = d.certs.filter(x => x !== '없음'), has = v => d.certs.includes(v);
  const chip = (val, on, act) => `<button class="chip big-chip" data-w="${act}" data-v="${esc(val)}" aria-pressed="${on}">${esc(val)}</button>`;
  const cand = `<div id="w-cand-slot">${wCandHtml(d)}</div>`;
  const tags = mine.length ? `<p class="w-lbl">고른 자격증 ${mine.length}개</p><div class="w-tags">${mine.map(x => `<span class="w-tag">${esc(x)}<button class="x" data-w="cdel" data-v="${esc(x)}" aria-label="${esc(x)} 빼기">✕</button></span>`).join('')}</div>` : '';
  return `${cand}${tags}
    <p class="w-lbl">자주 있는 자격증</p>
    <div class="w-grid two">${C.COMMON.map(n => chip(n, d.certs.some(x => x === n || x.startsWith(n + ' ')), 'cchip')).join('')}${chip('없음', has('없음'), 'toggle')}</div>
    <p class="w-hint">목록에 없으면 마이크를 누르고 이름을 말씀하시거나 글자로 적어 주세요. 예: "한식 조리", "사회복지사 2급", "1종 보통 면허"</p>`;
}
const mergeMany = (old, add) => add.includes('없음') ? ['없음'] : [...new Set([...old.filter(x => x !== '없음'), ...add])];
function wSave() { Object.assign(S.resume, W.draft); store.set('resume', S.resume); }
function wNext(save) {
  wStopAll();
  if (save) wSave();
  if (W.single) { if (W.fromSum) wSummary(); else wClose(true); return; }
  if (W.idx >= RQ.length - 1) { wSummary(); return; }
  W.idx++; wShow();
}
/* 마지막: 팝업 안의 요약 카드. 항목을 누르면 그 질문만 다시 열고, 끝나면 여기로 돌아온다 */
function wSummary() {
  wStopAll();
  W.phase = 'sum'; W.single = false; W.fromSum = false;
  const done = RQ.filter(q => resumeValue(q)).length, ok = `<span class="ok">${ic('check')}</span>`;
  const wantReg = W.mode === 'talent' && S.me && S.resume.career && !isRegistered();
  W.el.innerHTML = `<div class="ask-in">
    <div class="ask-top"><span></span><span class="w-step">다 됐어요</span><button class="w-nav" data-w="close" aria-label="닫기">닫기 ✕</button></div>
    <div class="w-bar" aria-hidden="true"><i style="width:100%"></i></div>
    <h2 class="q" tabindex="-1">이력서가 만들어졌어요</h2>
    <p class="w-sub">맞는지 확인해 주세요. 고칠 항목을 누르면 그 질문만 다시 물어요. (${done}/${RQ.length})</p>
    <div class="box w-sum"><div class="rq-list">${RQ.map((q, i) => { const v = resumeValue(q); return `
      <button class="rq-row" data-w="edit" data-i="${i}" aria-label="${q.label} 고치기">
        <span class="lb">${q.label} ${v ? ok : ''}</span><span class="vl${v ? '' : ' none'}">${esc(v || '건너뜀')}</span><span class="fix">${v ? '고치기' : '답하기'}</span></button>`; }).join('')}</div></div>
    ${wRegBox()}
    <div class="w-foot"><button class="btn ${wantReg ? 'line' : 'primary'} big" data-w="done">${ic('check')}${wantReg ? '등록하지 않고 이력서만 저장' : '이대로 저장하기'}</button></div>
    <p class="small" style="text-align:center">이력서는 이 휴대폰에만 저장돼요. 재능연결은행에 등록한 경력만 다른 분들에게 보여요.</p>
  </div>`;
  const h = W.el.querySelector('.q'); if (h) h.focus({ preventScroll: true });
}
function wClose(finished) {
  wStopAll();
  if (W) { W.el.remove(); W = null; }
  if (['resume', 'talent', 'my'].includes(cur().v)) rerenderKeepScroll();
  if (finished) toast('이력서에 저장했어요', '고칠 곳이 있으면 항목을 눌러 주세요.');
}
function wClick(e) {
  const b = e.target.closest('[data-w]'); if (!b || !W) return;
  const q = RQ[W.idx], d = W.draft, v = b.dataset.v;
  const touch = () => { W.fresh = false; W.msg = ''; W.msgWarn = false; };
  switch (b.dataset.w) {
    case 'close': wClose(false); break;
    case 'prev': wStopAll(); W.idx = Math.max(0, W.idx - 1); wShow(); break;
    case 'skip': wNext(false); break;
    case 'next': wNext(true); break;
    case 'clear': { wStopAll(); q.keys.forEach(k => { d[k] = Array.isArray(d[k]) ? [] : ''; }); touch(); W.pol = null; const typing = W.typing; wDraw(); if (!typing) wListen(); break; } // 지우면 바로 새로 듣는다
    case 'revert': wStopAll(); JSON.parse(W.orig).forEach((x, i) => { d[q.keys[i]] = Array.isArray(x) ? x.slice() : x; }); W.fresh = true; W.pol = null; W.typing = false; W.msg = '원래 답으로 되돌렸어요'; W.msgWarn = false; wDraw(); break;
    case 'type': wStopAll(); W.typing = true; W.msg = ''; W.msgWarn = false; wDraw(); break;
    case 'voice': W.typing = false; W.msg = ''; wDraw(); wListen(); break;
    case 'typed': { const i = W.el.querySelector('#w-txt'), t = i ? i.value.trim() : ''; if (!t) { i && i.focus(); break; } W.typing = false; wApply(q, t, true); break; }
    case 'edit': W.idx = +b.dataset.i; W.single = true; W.fromSum = true; wShow(); break;
    case 'done': wClose(true); break;
    case 'polish': wPolish(); break;
    case 'unpolish': if (W.pol) { d.career = W.pol.before; W.pol = null; W.msg = '다듬기 전 글로 되돌렸어요'; wDraw(); } break;
    case 'register': wRegister(b); break;
    case 'join': wClose(false); S.authNext = { v: 'talent' }; startJoin(); break;
    case 'mic': if (wrec || W.listening) { wStopAll(); W.msg = '듣기를 멈췄어요'; W.msgWarn = false; wDraw(); } else wListen(); break;
    case 'tts': W.tts = !W.tts; try { localStorage.setItem('tts', W.tts ? '1' : '0'); } catch (err) {} if (!W.tts && canSpeak()) speechSynthesis.cancel(); wDraw(); if (W.tts) wSpeak(q.ask); break;
    case 'pick': wStopAll(); d[q.k] = v; touch(); wDraw(); setTimeout(() => { if (W && RQ[W.idx] === q && d[q.k] === v) wNext(true); }, 450); break; // 하나 고르는 질문은 누르면 바로 다음
    case 'toggle': { wStopAll(); const a = d[q.k]; d[q.k] = v === '없음' ? (a.includes('없음') ? [] : ['없음']) : a.includes(v) ? a.filter(x => x !== v) : [...a.filter(x => x !== '없음'), v]; touch(); wDraw(); break; }
    case 'day': wStopAll(); d.days = d.days.includes(v) ? d.days.filter(x => x !== v) : DAYS.filter(x => x === v || d.days.includes(x)); touch(); wDraw(); break;
    case 'days': wStopAll(); d.days = v === '평일' ? DAYS.slice(0, 5) : v === '주말' ? ['토', '일'] : DAYS.slice(); touch(); wDraw(); break;
    case 'cchip': wStopAll(); if (d.certs.some(x => x === v || x.startsWith(v + ' '))) { d.certs = d.certs.filter(x => !(x === v || x.startsWith(v + ' '))); touch(); wDraw(); } else certFind(v, true); break;
    case 'cpick': wStopAll(); if (b.dataset.x && !d.certs.includes(v)) { certFind(v, true); break; } d.certs = d.certs.includes(v) ? d.certs.filter(x => x !== v) : [...d.certs.filter(x => x !== '없음'), v]; touch(); W.msg = d.certs.includes(v) ? `'${v}'을(를) 넣었어요` : `'${v}'을(를) 뺐어요`; wDraw(); break;
    case 'cdel': wStopAll(); d.certs = d.certs.filter(x => x !== v); touch(); wDraw(); break;
    case 'cclose': W.cand = null; wDraw(); break;
    case 'slot': wStopAll(); d.slot = d.slot === v ? '' : v; touch(); wDraw(); break;
  }
}

/* 요약 카드의 '재능연결은행에 경력 등록': 이력서의 경력 글을 그대로 올린다 (다듬기·고치기는 경력 질문 한 곳에서) */
const isRegistered = () => !!(S.resume.regId && S.resume.regCareer === S.resume.career && (!S.talents || S.talents.some(t => t.id === S.resume.regId)));
const polishLabel = m => m === 'ai' ? 'AI가 다듬었어요' : m === 'gemini' ? 'AI(Gemini)가 다듬었어요' : m === 'local-ai' ? '내 컴퓨터 AI가 다듬었어요' : '무료 자동 교정으로 다듬었어요';
function talentTextOf(career) {
  const certs = (S.resume.certs || []).filter(x => x !== '없음');
  return career.trim() + (certs.length ? `\n자격증·면허: ${certs.join(', ')}` : ''); // 자격증도 함께 보이면 분야 정리·인재 찾기에 도움
}
function wRegBox() {
  if (W.mode !== 'talent' && !S.me) return '';
  const career = S.resume.career, ci = RQ.findIndex(q => q.k === 'career');
  let inner;
  if (!S.me) inner = `<p class="small">가입하면 기관이 내 경력을 보고 일자리를 제안할 수 있어요.</p><button class="btn primary big" data-w="join">${ic('award')}가입하고 경력 등록하기</button>`;
  else if (!career) inner = `<p class="small">경력 질문에 먼저 답해 주세요.</p><button class="btn line" data-w="edit" data-i="${ci}">${ic('mic')}경력 답하기</button>`;
  else if (isRegistered()) inner = `<p class="w-done">${ic('check')}이 경력은 재능연결은행에 등록했어요</p><p class="small">경력 질문에서 새로 말씀하시면 다른 경력도 더 등록할 수 있어요.</p>`;
  else inner = `<p class="small">아래 글이 그대로 올라가요. 분야는 내용을 보고 자동으로 정리돼요.</p>
      <blockquote class="w-quote">${esc(talentTextOf(career))}</blockquote>
      <button class="btn primary big" data-w="register">${ic('check')}재능연결은행에 등록하기</button>
      <button class="btn line" data-w="edit" data-i="${ci}">${ic('sparkle')}경력 고치기·다듬기</button>`;
  return `<section class="box w-reg" aria-live="polite"><h3 class="w-reg-h">재능연결은행에 경력 등록</h3>${inner}</section>`;
}
async function wPolish() {
  const d = W.draft, before = d.career, myIdx = W.idx;
  wStopAll(); W.pol = { busy: true }; wDraw();
  try {
    const r = await api('POST', '/api/polish', { text: before });
    if (!W || W.phase !== 'q' || W.idx !== myIdx) return;
    d.career = r.text; W.fresh = false; W.pol = { label: polishLabel(r.method), fixes: r.fixes || [], before };
    W.msg = r.text === before ? '고칠 곳이 없었어요' : '다듬은 글이에요. 맞으면 아래 버튼을 눌러 주세요.'; W.msgWarn = false;
  } catch (err) { if (!W) return; W.pol = null; W.msg = err.message; W.msgWarn = true; }
  wDraw();
}
async function wRegister(btn) {
  const text = (S.resume.career || '').trim();
  if (text.length < 2) { toast('등록할 경력이 비어 있어요'); return; }
  btn.disabled = true;
  try {
    const t = await addTalent(talentTextOf(text));
    S.resume.regId = t.id; S.resume.regCareer = S.resume.career; store.set('resume', S.resume);
    if (!W) return; wSummary();
    toast('경력을 등록했어요', `'${t.field}' 분야로 정리했어요`);
  } catch (err) { btn.disabled = false; toast(err.message); }
}

/* 말 → 이력서 값 */
function parseAgeAnswer(t) {
  const now = new Date().getFullYear();
  if (/(19|20)\d{2}|년생|년도/.test(t) || /^\s*\d{2}\s*년/.test(t)) { const by = parseBirthYear(t); if (by) return { age: (now - Number(by)) + '세', birthYear: by }; }
  const a = parseAge(t); const n = parseInt(a, 10);
  return n >= 40 && n <= 110 ? { age: n + '세', birthYear: '' } : null;
}
function parseRegion(t) {
  const s = t.replace(/\s/g, '');
  if (/밖|다른지역|타지역|부산|울산|김해|밀양|창원/.test(s)) return '양산 밖';
  return REGIONS.find(r => s.includes(r)) || REGIONS.find(r => r.length >= 3 && s.includes(r.slice(0, -1))) || '';
}
const WANT_WORDS = { env: /청소|환경|미화|분리|재활용|쓰레기/, safe: /안전|교통|등하교|순찰|감시|지킴이/, care: /돌봄|복지|말벗|요양|어르신|아이|보육|안부/, food: /조리|급식|반찬|요리|식당|배식|주방|밥/, fac: /시설|경비|관리|수리|주차/, adm: /사무|행정|민원|서류|컴퓨터|안내/, edu: /교육|강사|가르|학습|독서|공부/, culture: /문화|관광|해설|행사|축제/, farm: /농사|농업|원예|텃밭|화단|꽃|밭/, drive: /운전|배달|택배|차량/, shop: /판매|카페|매장|가게|바리스타|장사/, etc: /아무거나|아무 일|상관없|뭐든/ };
function parseWants(t) { return CATS.filter(c => WANT_WORDS[c.id] && WANT_WORDS[c.id].test(t)).map(c => c.name); }
function parseWhen(t) {
  const s = t.replace(/\s/g, ''); let days = [];
  if (/매일|아무때|날마다|언제든|상관없/.test(s)) days = DAYS.slice();
  else {
    if (/평일|주중/.test(s)) days = DAYS.slice(0, 5);
    if (/주말/.test(s)) days = [...days, '토', '일'];
    const named = [...s.matchAll(/([월화수목금토일])요일/g)].map(m => m[1]);
    const runs = (s.match(/[월화수목금토일]{2,}/g) || []).join('').split('');
    days = DAYS.filter(x => days.includes(x) || named.includes(x) || runs.includes(x));
  }
  const slot = /종일|하루|온종일|풀타임/.test(s) ? '종일' : /오전|아침/.test(s) ? '오전' : /오후|낮|점심/.test(s) ? '오후' : /협의|아무때|언제든|상관없/.test(s) ? '시간 협의' : '';
  return days.length || slot ? { days, slot } : null;
}

function savedMini(sv) {
  const live = jobById(sv.id), j = live || sv;
  return `<button class="mini" data-act="${live ? 'job' : 'nav'}" ${live ? `data-id="${esc(j.id)}"` : 'data-v="saved"'}>
    <span class="tx"><b>${j.source === 'sample' ? '예시 · ' : ''}${esc(j.title)}</b><span>${esc(placeText(j))} · ${catOf(j.cat).name}${live ? ' · ' + esc(j.status) : ' · 목록에 없음'}</span></span>${ic('next', 'chev')}</button>`;
}

V.my = () => {
  const r = S.resume, has = hasResume();
  const confirmBox = (key, q, yes) => `<div class="confirm" role="alert"><b>${q}</b><div class="row-btns" style="flex-direction:row"><button class="btn ghost" data-act="confirmNo">취소</button><button class="btn primary" data-act="${yes}">${key}</button></div></div>`;
  const canImport = S.me && r.career;
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1><em>내</em> 수첩</h1><p>찜한 일자리와 내 정보를 모아 두었어요.</p></div>

    <section class="box" aria-labelledby="m-saved"><h2 id="m-saved">찜한 일자리 <span style="color:var(--accent)">${S.saved.length}</span></h2>
      ${S.saved.length ? S.saved.slice(0, 3).map(savedMini).join('') + (S.saved.length > 3 || S.saved.some(s => !jobById(s.id)) ? `<button class="btn line" style="margin-top:.6rem" data-act="nav" data-v="saved">찜한 일자리 모두 보기 (${S.saved.length})</button>` : `<button class="btn ghost" style="margin-top:.6rem" data-act="nav" data-v="saved">크게 보기</button>`)
        : `<p class="small" style="margin-bottom:.8rem">마음에 드는 일자리에서 '찜하기'를 누르면 여기에 모여요.</p><button class="btn primary" data-act="nav" data-v="find">${ic('search')}일자리 찾으러 가기</button>`}
    </section>

    <section class="box" aria-labelledby="m-resume"><h2 id="m-resume">내 간편 이력서</h2>
      ${has ? `<dl class="kv">${RQ.filter(q => resumeValue(q)).map(q => `<dt>${q.label}</dt><dd>${esc(resumeValue(q))}</dd>`).join('')}</dl>
        <div style="display:flex;flex-direction:column;gap:.5rem;margin-top:.8rem">
          <button class="btn line" data-act="nav" data-v="resume">${ic('mic')}이력서 고치기</button>
          ${canImport ? `<button class="btn primary" data-act="nav" data-v="talent">${ic('award')}재능연결은행에서 경력으로 등록하기</button>` : ''}
        </div>`
      : `<p class="small" style="margin-bottom:.8rem">아직 이력서가 없어요. 말로 쉽게 만들 수 있어요.</p><button class="btn primary" data-act="nav" data-v="resume">${ic('mic')}말로 이력서 만들기</button>`}
      <p class="small" style="margin-top:.6rem">간편 이력서와 찜한 일자리는 이 휴대폰에만 저장돼요.</p>
    </section>

    <section class="box" aria-labelledby="m-member"><h2 id="m-member">재능연결은행 회원</h2>
      ${S.me ? `<div class="member"><span class="av">${esc(S.me.name.slice(0, 1))}</span><div><b>${esc(S.me.name)}</b>${S.me.org ? ` <span class="tag">${esc(S.me.org)}</span>` : ''}<p class="small">${esc(S.me.phoneMasked)}${S.me.birthYear ? ' · ' + S.me.birthYear + '년생' : ''}</p></div></div>
        <div style="display:flex;flex-direction:column;gap:.5rem;margin-top:.8rem">
          <button class="btn line" data-act="nav" data-v="talent">${ic('award')}내 경력</button>
          <button class="btn line" data-act="nav" data-v="received">${ic('phone')}받은 제안</button>
          <button class="btn line" data-act="nav" data-v="sent">${ic('file')}보낸 제안</button>
          <button class="btn ghost" data-act="logout">${ic('logout')}로그아웃</button>
        </div>`
      : `<p class="small" style="margin-bottom:.8rem">경력 등록과 제안 보내기·받기는 가입 후 쓸 수 있어요.</p>
         <div style="display:flex;flex-direction:column;gap:.5rem"><button class="btn primary" data-act="joinStart">가입하기</button>${S.authMode === 'pin' ? `<button class="btn line" data-act="nav" data-v="login">로그인</button>` : ''}</div>`}
    </section>

    <section class="box" aria-labelledby="m-scale"><h2 id="m-scale">글자 크기</h2>
      <div class="seg3" role="group" aria-label="글자 크기">
        ${[[1, '보통'], [1.15, '크게'], [1.3, '아주 크게']].map(([v, l]) => `<button class="chip" data-act="scale" data-s="${v}" aria-pressed="${S.scale == v}">${l}</button>`).join('')}
      </div></section>
    <a class="list-btn" href="/qr" target="_blank" rel="noopener">${ic('download')}<span>다른 분께 이 앱 알려 주기 (QR 코드)</span></a>
    ${S.confirm === 'clearLocal' ? confirmBox('지우기', '이 휴대폰에 저장한 간편 이력서와 찜한 일자리를 지울까요?', 'clearLocalYes') : `<button class="list-btn" data-act="confirmAsk" data-k="clearLocal">${ic('trash')}<span>이 휴대폰의 이력서·찜 지우기</span></button>`}
    ${S.me ? (S.confirm === 'withdraw' ? confirmBox('탈퇴하기', '탈퇴하면 재능연결은행 정보가 모두 지워지고 되돌릴 수 없어요. 탈퇴할까요?', 'withdrawYes') : `<button class="list-btn" data-act="confirmAsk" data-k="withdraw">${ic('logout')}<span>재능연결은행 탈퇴</span></button>`) : ''}
    <p class="small" style="text-align:center">다시 ON 버전 ${APP_VERSION}${S.newVersion ? ` · <b style="color:var(--accent)">새 버전 ${esc(S.newVersion)} 있음 (새로고침)</b>` : ''}</p>
  </main>${tabs('my')}`;
};

V.saved = () => {
  const items = S.saved.map(sv => ({ sv, live: jobById(sv.id) }));
  return `${header()}
  <main class="screen">
    <div class="page-h"><h1><em>찜한</em> 일자리</h1><p class="count-line" aria-live="polite"><b>${items.length}</b>개를 찜했어요. '찜했어요'를 다시 누르면 빠져요.</p></div>
    ${items.length ? items.map(({ sv, live }) => live ? jobCard(live) : `<article class="job">
      <h3>${sv.source === 'sample' ? '<span class="ex">예시 ·</span> ' : ''}${esc(sv.title)}</h3>
      <p class="gone">지금 목록에 없는 공고예요. 접수가 끝났거나 내려갔을 수 있어요.</p>
      <dl class="kv"><dt>지역</dt><dd>${esc(placeText(sv))}</dd><dt>기관</dt><dd>${esc(sv.org || '-')}</dd>${sv.phone ? `<dt>연락처</dt><dd>${esc(sv.phone)}</dd>` : ''}</dl>
      ${saveBtn(sv.id)}
    </article>`).join('')
    : `<div class="empty">아직 찜한 일자리가 없어요.<br>일자리 목록이나 상세 화면에서 '찜하기'를 눌러 보세요.</div><button class="btn primary big" data-act="nav" data-v="find">${ic('search')}일자리 찾으러 가기</button>`}
  </main>${tabs('my')}`;
};

/* ---------- render ---------- */
function render(scrollTop) {
  const c = cur();
  if (W && c.v !== 'resume') wClose(false); // 질문 팝업을 연 채 다른 화면으로 가면 닫는다
  if (scrollTop) clearToast(); // 화면을 옮기면 이전 알림은 닫는다 (다음 화면 버튼을 가리지 않게)
  appEl.innerHTML = (V[c.v] || V.home)(c);
  if (scrollTop) window.scrollTo(0, 0);
  const h = appEl.querySelector('h1');
  if (scrollTop && h && c.v !== 'splash') { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
}
function rerenderKeepScroll() { const y = window.scrollY; render(); window.scrollTo(0, y); }
window.addEventListener('scroll', () => { const t = appEl.querySelector('.top'); if (t) t.classList.toggle('scrolled', window.scrollY > 4); }, { passive: true });

/* ---------- toast ---------- */
let toastT;
function clearToast() { clearTimeout(toastT); layer.querySelectorAll('.toast').forEach(n => n.remove()); }
layer.addEventListener('click', e => { if (e.target.closest('.toast')) clearToast(); });
function toast(title, sub) {
  clearTimeout(toastT);
  layer.querySelectorAll('.toast').forEach(n => n.remove());
  const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status');
  d.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
  layer.appendChild(d); toastT = setTimeout(() => d.remove(), 3800);
}
function closeLayer() { layer.querySelectorAll('.call, .sheet').forEach(n => n.remove()); if (W) wClose(false); }

/* ---------- 전화 ---------- */
// 실제 공고: 기관 번호로 바로 전화 (안심번호 미연동이라 그 사실을 먼저 알림)
function openCallSheet({ org, title, phone, clerk, apply, period }) {
  const el = document.createElement('div'); el.className = 'sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '전화문의');
  el.innerHTML = `<div class="panel">
    <h2>전화문의</h2>
    <div><b>${esc(org || '담당 기관')}</b><p class="small">${esc(title)}</p></div>
    ${phone ? `<p class="phone-big">${esc(phone)}</p>${clerk ? `<p class="small">담당: ${esc(clerk)}</p>` : ''}
      <p class="hint">${ic('lock')} 안심번호 서비스가 아직 연결되지 않아, 전화를 걸면 <b>내 번호가 기관에 보여요.</b></p>
      <a class="btn primary big" href="${telHref(phone)}">${ic('phone')}전화 걸기</a>`
    : `<p class="hint">공고에 전화번호가 없어요. 아래 접수 방법을 확인하거나, 기관 이름으로 문의해 주세요.</p>
      <dl class="kv">${apply ? `<dt>접수 방법</dt><dd>${esc(apply)}</dd>` : ''}${period ? `<dt>접수 기간</dt><dd>${esc(period)}</dd>` : ''}</dl>`}
    <button class="btn ghost" data-c="close">닫기</button></div>`;
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-c="close"]')) el.remove(); });
  layer.appendChild(el);
  const f = el.querySelector('a.btn, [data-c="close"]'); if (f) f.focus();
}
// 예시 공고: 안심 연결 설계안 시연 (실제로 걸리지 않음)
function openCallDemo(org, title) {
  let view = 'me';
  const el = document.createElement('div'); el.className = 'call'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '전화 연결 시연 화면');
  const draw = () => {
    el.innerHTML = view === 'me' ? `
      <div class="top-tx"><span class="dim">담당자에게 연결 중…</span><span class="who">${esc(org)}</span><span class="dim">'${esc(title)}' 문의</span></div>
      <div class="ring">${ic('phone')}</div>
      <div class="safe">${ic('lock')}<div><b>안심 연결 중</b><span>담당자에게 내 전화번호는 표시되지 않습니다.</span></div></div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:.6rem">
        <button class="end" data-c="end" aria-label="통화 종료">${ic('phone')}</button><span class="dim">통화 종료</span>
        <button class="switch" data-c="switch">담당자 휴대폰에는 이렇게 보여요</button>
        <span class="demo">예시 공고의 시연 화면입니다. 실제로 전화가 걸리지 않습니다.</span></div>`
    : `
      <div class="top-tx"><span class="lbl">담당자 휴대폰 화면</span><span class="dim" style="margin-top:.6rem">수신 전화</span>
        <div class="applogo"><span>다시<b>ON</b></span></div><span class="who">다시ON<br>구직자 전화</span><span class="dim">'${esc(title)}' 공고 문의</span></div>
      <div class="safe">${ic('lock')}<div><b>발신번호 비공개</b><span>구직자 개인정보 보호</span></div></div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:.8rem">
        <div class="apps"><div><span class="end" style="cursor:default">${ic('phone')}</span>거절</div><div><span class="acc">${ic('phone')}</span>응답</div></div>
        <button class="switch" data-c="switch">내 화면으로 돌아가기</button>
        <span class="demo">예시 공고의 시연 화면입니다. 실제로 전화가 걸리지 않습니다.</span></div>`;
    const f = el.querySelector('[data-c]'); if (f) f.focus();
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    if (b.dataset.c === 'end') { el.remove(); toast('통화를 마쳤어요', '궁금한 점이 더 있으면 다시 눌러 주세요.'); }
    else { view = view === 'me' ? 'them' : 'me'; draw(); }
  });
  layer.appendChild(el); draw();
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLayer(); });

/* ---------- 음성 인식 ---------- */
let rec = null;
/* 휴대폰 브라우저는 https 주소(또는 이 컴퓨터 자신)에서만 마이크를 열어 준다.
   http://192.168.… 처럼 와이파이 주소로 열면 마이크 허용 창이 뜨지 않고 바로 거절된다. */
const VOICE_NEED_HTTPS = '음성 입력은 https 로 시작하는 주소에서만 돼요. 시연 주소(https://…)로 다시 열어 주세요.';
const VOICE_ERR = {
  'not-allowed': '마이크 사용이 허용되지 않았어요. 주소창 옆 자물쇠(또는 ⋮ > 설정 > 사이트 설정 > 마이크)에서 허용해 주세요.',
  'service-not-allowed': '이 브라우저에서는 음성 인식을 쓸 수 없어요. 안드로이드는 크롬, 아이폰은 사파리로 열어 주세요.',
  'audio-capture': '마이크를 찾지 못했어요. 다른 앱이 마이크를 쓰고 있으면 닫아 주세요.',
  'no-speech': '말소리가 들리지 않았어요. 다시 눌러 주세요.',
  'network': '음성 인식은 인터넷이 필요해요. 연결을 확인해 주세요.'
};
const voiceProblem = () => !(window.SpeechRecognition || window.webkitSpeechRecognition)
  ? '이 브라우저에서는 음성 입력을 쓸 수 없어요. 안드로이드는 크롬, 아이폰은 사파리로 열어 주세요.'
  : window.isSecureContext === false ? VOICE_NEED_HTTPS : '';
function micTip() {
  if (IN_APP) { toast('앱 안의 브라우저라 마이크를 누를 때마다 허용을 물어요', '오른쪽 위 ⋮ 메뉴 → "다른 브라우저로 열기"(크롬·사파리)로 열어 주세요.'); return true; }
  let seen = ''; try { seen = localStorage.getItem('micTip'); localStorage.setItem('micTip', '1'); } catch (e) {}
  if (!seen) { toast('마이크 허용 창이 뜨면', '"사이트 방문 시 허용"(또는 "허용")을 눌러 주세요. "이번만 허용"을 누르면 또 물어요.'); return true; }
  return false;
}
function stopListening() { if (rec) { try { rec.abort(); } catch (e) {} rec = null; } }
function listen(onFinal) {
  const msg = document.getElementById('mic-msg'), interim = document.getElementById('interim'), mic = document.getElementById('mic');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const fail = t => { msg.textContent = t; msg.classList.add('warn'); mic.classList.remove('on'); };
  const why = voiceProblem(); if (why) { fail(why); return; }
  if (!rec) micTip();
  if (rec) { stopListening(); mic.classList.remove('on'); msg.textContent = '듣기를 멈췄어요'; return; }
  try { rec = new SR(); } catch (e) { fail('음성 입력을 시작하지 못했어요. 글자로 입력해 주세요.'); return; }
  rec.lang = 'ko-KR'; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
  let got = false;
  rec.onstart = () => { mic.classList.add('on'); msg.classList.remove('warn'); msg.textContent = '듣고 있어요… 말씀해 주세요'; };
  rec.onresult = e => {
    let fin = '', tmp = '';
    for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t; else tmp += t; }
    interim.textContent = tmp;
    if (fin) { got = true; interim.textContent = ''; onFinal(fin.trim()); }
  };
  rec.onerror = e => {
    if (e.error === 'aborted') { rec = null; return; }
    fail(VOICE_ERR[e.error] || '음성 입력을 하지 못했어요. 다시 눌러 주세요.'); rec = null;
  };
  rec.onend = () => { mic.classList.remove('on'); if (!got && !msg.classList.contains('warn')) msg.textContent = '마이크를 다시 눌러 말씀해 주세요'; rec = null; };
  try { rec.start(); } catch (e) { fail('음성 입력을 시작하지 못했어요. 글자로 입력해 주세요.'); rec = null; }
}
/* 입력칸 옆 작은 마이크: 말한 내용을 그 칸에 넣는다 (번호 칸은 숫자로 바꿔서) */
const micFor = (id, mode) => `<button type="button" class="mic-mini" data-act="micField" data-target="${id}" data-mode="${mode || 'text'}" aria-label="말로 입력하기">${ic('mic')}</button>`;
let fieldRec = null;
function listenField(btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const el = document.getElementById(btn.dataset.target); if (!el) return;
  const why = voiceProblem(); if (why) { toast('음성 입력을 쓸 수 없어요', why); return; }
  const tipped = !fieldRec && micTip();
  if (fieldRec) { try { fieldRec.abort(); } catch (e) {} fieldRec = null; document.querySelectorAll('.mic-mini.on').forEach(x => x.classList.remove('on')); return; }
  stopListening();
  try { fieldRec = new SR(); } catch (e) { toast('음성 입력을 시작하지 못했어요', '글자로 입력해 주세요.'); return; }
  fieldRec.lang = 'ko-KR'; fieldRec.interimResults = false; fieldRec.maxAlternatives = 1;
  fieldRec.onstart = () => { btn.classList.add('on'); if (!tipped) toast('듣고 있어요', '말씀이 끝나면 칸에 적혀요.'); };
  fieldRec.onresult = e => {
    const t = Array.from(e.results).map(r => r[0].transcript).join(' ').trim(); if (!t) return;
    const mode = btn.dataset.mode;
    el.value = mode === 'phone' ? parsePhone(t) : mode === 'append' && el.value.trim() ? el.value.trim() + ' ' + t : t;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    clearToast();
  };
  fieldRec.onerror = e => { if (e.error !== 'aborted') toast('음성 입력을 하지 못했어요', VOICE_ERR[e.error] || '다시 누르거나 글자로 입력해 주세요.'); };
  fieldRec.onend = () => { btn.classList.remove('on'); fieldRec = null; };
  try { fieldRec.start(); } catch (e) { fieldRec = null; toast('음성 입력을 시작하지 못했어요'); }
}
function parseName(t) { return t.replace(/^(제\s*)?(이름은|성함은|이름|성함)\s*/, '').replace(/\s*(입니다|이에요|예요|이요|요|라고 합니다|이라고 합니다|이라고 해요|라고 해요)[.\s!]*$/, '').replace(/[.\s]/g, ''); } // "김순자요" → 김순자
function parseAge(t) {
  const d = t.match(/\d{2,3}/); if (d) return d[0] + '세';
  const tens = [['아흔', 90], ['여든', 80], ['일흔', 70], ['예순', 60], ['쉰', 50], ['마흔', 40]];
  const units = [['하나', 1], ['한', 1], ['둘', 2], ['두', 2], ['셋', 3], ['넷', 4], ['네', 4], ['다섯', 5], ['여섯', 6], ['일곱', 7], ['여덟', 8], ['아홉', 9], ['세', 3]];
  const s = t.replace(/\s/g, '');
  for (const [w, v] of tens) { const i = s.indexOf(w); if (i >= 0) { const rest = s.slice(i + w.length); const u = units.find(([uw]) => rest.startsWith(uw)); return (v + (u ? u[1] : 0)) + '세'; } }
  const sino = { '일': 1, '이': 2, '삼': 3, '사': 4, '오': 5, '육': 6, '칠': 7, '팔': 8, '구': 9 };
  const m = s.match(/([이삼사오육칠팔구])십([일이삼사오육칠팔구])?/);
  if (m) return (sino[m[1]] * 10 + (m[2] ? sino[m[2]] : 0)) + '세';
  return t.trim();
}
/* 말한 숫자 → 숫자. "공일공 일이삼사" "010 1234" "천구백오십팔" 모두 처리 */
const KDIGIT = { '공': 0, '영': 0, '빵': 0, '일': 1, '이': 2, '삼': 3, '사': 4, '오': 5, '육': 6, '륙': 6, '칠': 7, '팔': 8, '구': 9 };
const stripEnding = t => t.replace(/(이에요|이예요|입니다|이요|예요|이고요|이고|이랑|하고|에요|요)(?=\s|$|[.,!?])/g, ' ');
function parsePhone(t) {
  const d = stripEnding(t).replace(/[공영빵일이삼사오육륙칠팔구]/g, c => KDIGIT[c]).replace(/\D/g, '');
  return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d;
}
function sinoNumber(t) {
  // 천구백오십팔 → 1958, 오십팔 → 58
  let total = 0, cur = 0, seen = false;
  for (const c of t) {
    if (c in KDIGIT) { cur = KDIGIT[c]; seen = true; }
    else if (c === '천') { total += (cur || 1) * 1000; cur = 0; seen = true; }
    else if (c === '백') { total += (cur || 1) * 100; cur = 0; seen = true; }
    else if (c === '십') { total += (cur || 1) * 10; cur = 0; seen = true; }
  }
  return seen ? total + cur : null;
}
function parseBirthYear(t) {
  const now = new Date().getFullYear();
  const full = t.match(/(19|20)\d{2}/); if (full) return full[0];
  const two = t.match(/(\d{2})\s*년/);
  let n = two ? Number(two[1]) : sinoNumber(stripEnding(t).replace(/\s/g, '').replace(/년생?|년도|생|입니다|이에요|예요/g, ''));
  if (n == null || isNaN(n)) return '';
  if (n < 100) n += n > (now % 100) ? 1900 : 2000;
  return n >= 1920 && n <= now ? String(n) : '';
}
function parseGender(t) { if (/여자|여성|여/.test(t)) return '여성'; if (/남자|남성|남/.test(t)) return '남성'; return ''; }

/* ---------- 회원 데이터 ---------- */
const busy = {};
async function once(key, fn) { if (busy[key]) return; busy[key] = true; try { await fn(); } catch (e) { toast(e.message); } finally { busy[key] = false; } }
function loadMine() {
  return once('mine', async () => {
    try { S.talents = (await api('GET', '/api/talents')).talents; }
    catch (e) { S.talents = S.me ? (S.talents || []) : null; throw e; }
    finally { if (cur().v === 'talent') rerenderKeepScroll(); }
  });
}
function loadHire() {
  return once('hire', async () => {
    const q = new URLSearchParams(), F = S.hire.filters;
    if (S.hire.field) q.set('field', S.hire.field);
    if (F) {
      if (F.keywords && F.keywords.length) q.set('kw', F.keywords.join(','));
      for (const k of ['minYears', 'minAge', 'maxAge']) if (F[k] != null) q.set(k, F[k]);
    }
    try { const r = await api('GET', '/api/talent-search?' + q); S.hire.list = r.talents; S.hire.excluded = r.excluded || null; }
    catch (e) { S.hire.list = S.hire.list || []; throw e; }
    finally {
      if (['hire', 'offerNew'].includes(cur().v)) rerenderKeepScroll();
      // 말로 찾은 뒤에는 조건과 결과가 보이게 화면을 옮긴다
      if (S.hire.scrollToResults && cur().v === 'hire') { S.hire.scrollToResults = false; const qb = document.querySelector('.query-box') || document.getElementById('hire-count'); if (qb) qb.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    }
  });
}
/* 말(또는 글)로 찾기: 문장 → 서버가 AI/규칙으로 조건 정리 → 조건을 보여 주고 검색 */
async function smartSearch(text) {
  const H = S.hire; text = String(text || '').trim();
  if (!text) { toast('찾는 분을 말씀하거나 적어 주세요'); return; }
  H.q = text; H.parsing = true; rerenderKeepScroll();
  try {
    const r = await api('POST', '/api/talent-query', { text });
    H.filters = r.filters; H.chips = r.chips; H.notes = r.notes; H.method = r.method;
    if (!r.chips.length) toast('조건을 찾지 못했어요', '직업이나 경력을 넣어 다시 말씀해 주세요. 예: 운전 20년');
  } catch (e) { toast(e.message); }
  H.parsing = false; H.list = null; H.scrollToResults = true; render();
}
function dropFilter(key) {
  const H = S.hire, F = H.filters; if (!F) return;
  if (key.startsWith('kw:')) F.keywords = F.keywords.filter(k => k !== key.slice(3));
  else if (key === 'age') { F.minAge = null; F.maxAge = null; }
  else F[key] = null;
  H.chips = H.chips.filter(c => c.key !== key);
  if (!H.chips.length) { H.filters = null; H.q = ''; }
  H.list = null; render();
}
function loadContact() {
  return once('contact', async () => {
    try {
      const [o, sent] = await Promise.all([api('GET', '/api/offers'), api('GET', '/api/offers/sent')]); S.offers = o.offers; S.sent = sent.offers;
      // 제안·연락 화면을 연 경우에만 읽음 처리 ("새 제안"·"새 답" 표시는 이번 화면에서는 그대로 보여 준다)
      const v = cur().v;
      if (['contact', 'received', 'sent'].includes(v)) {
        const received = v === 'sent' ? [] : S.offers.filter(x => !x.readAt).map(x => x.id), sentIds = v === 'sent' ? S.sent.filter(x => x.newAnswer).map(x => x.id) : [];
        if (received.length || sentIds.length) api('POST', '/api/offers/seen', { received, sent: sentIds }).catch(() => {});
      }
    }
    catch (e) { S.offers = S.offers || []; S.sent = S.sent || []; throw e; }
    finally { if (['contact', 'received', 'sent', 'talentHub'].includes(cur().v)) rerenderKeepScroll(); }
  });
}
function signedOut() { S.token = null; S.me = null; S.talents = null; S.offers = null; S.hire.list = null; S.sent = null; store.del('token'); }
function signedIn(r) {
  S.token = r.token; store.set('token', r.token); S.me = r.member;
  S.talents = null; S.offers = null; S.sent = null; S.join = null; S.login = null; S.hire.list = null; // 로그인 전에 받은 목록은 '내 경력' 표시가 없으므로 다시 받기
  // 가입·로그인 화면은 기록에서 지우고, 하려던 화면으로 이어 간다
  S.stack = S.stack.filter(x => !['join', 'login', 'auth'].includes(x.v));
  const next = S.authNext; S.authNext = null;
  if (next) S.stack.push(next);
  else if (cur().v !== 'talentHub') S.stack.push({ v: 'talentHub' });
  render(true); ensureGuard();
  toast(r.isNew ? '가입을 마쳤어요' : '다시 오셨네요', r.isNew ? '이제 하려던 일을 이어서 해 보세요.' : '로그인했어요.');
}
function startJoin() {
  // 간편 이력서에 적은 이름·태어난 해·번호를 미리 채운다 (가입 화면에서 고칠 수 있음)
  S.join = { step: 1, active: 0, consent: false, name: S.resume.name || '', birthYear: S.resume.birthYear || '', phone: S.resume.phone || '', code: '', pin: '', pin2: '', err: '', devCode: '' };
  if (!S.authNext && cur().v !== 'auth') S.authNext = { v: 'talentHub' };
  go('join');
}
async function addTalent(text) {
  const r = await api('POST', '/api/talents', { text });
  if (S.talents) S.talents.push(r.talent);
  return r.talent;
}
function readJoinInputs() {
  const J = S.join; if (!J) return;
  const v = id => { const el = document.getElementById(id); return el ? el.value.trim() : null; };
  for (const [id, k] of [['j-name', 'name'], ['j-birth', 'birthYear'], ['j-phone', 'phone'], ['j-code', 'code'], ['j-pin', 'pin'], ['j-pin2', 'pin2']]) if (v(id) !== null) J[k] = v(id);
}
function checkJoinInputs() {
  const J = S.join;
  if (!J.name) return '이름을 입력해 주세요.';
  if (J.birthYear && !/^(19|20)\d{2}$/.test(J.birthYear)) return '태어난 해는 4자리로 적어 주세요. 예: 1958';
  if (!/^01[016789]\d{7,8}$/.test(String(J.phone).replace(/\D/g, ''))) return '휴대폰 번호를 다시 확인해 주세요. 예: 010-1234-5678';
  return '';
}
async function signup() {
  const J = S.join; readJoinInputs(); J.exists = false;
  J.err = checkJoinInputs();
  if (!J.err && !/^\d{4}$/.test(J.pin || '')) J.err = '비밀번호는 숫자 4자리로 정해 주세요.';
  if (!J.err && J.pin !== J.pin2) J.err = '비밀번호 두 개가 서로 달라요. 다시 넣어 주세요.';
  if (J.err) return rerenderKeepScroll();
  J.busy = true; rerenderKeepScroll();
  try {
    signedIn(await api('POST', '/api/auth/signup', { name: J.name, phone: J.phone, pin: J.pin, birthYear: J.birthYear ? Number(J.birthYear) : null, consent: J.consent === true }));
  } catch (e) { J.busy = false; J.err = e.message; J.exists = e.code === 'ALREADY_MEMBER'; if (e.code === 'ALREADY_MEMBER' || e.code === 'WEAK_PIN') { J.pin = ''; J.pin2 = ''; } rerenderKeepScroll(); }
}
async function doLogin() {
  const L = S.login;
  L.phone = document.getElementById('l-phone').value.trim();
  const pin = document.getElementById('l-pin').value.trim();
  if (!/^\d{4}$/.test(pin)) { L.err = '비밀번호 숫자 4자리를 넣어 주세요.'; return rerenderKeepScroll(); }
  L.busy = true; L.err = ''; rerenderKeepScroll();
  try { signedIn(await api('POST', '/api/auth/login', { phone: L.phone, pin })); }
  catch (e) { L.busy = false; L.err = e.message; rerenderKeepScroll(); }
}
async function sendCode() {
  const J = S.join;
  readJoinInputs();
  J.err = checkJoinInputs(); if (J.err) return rerenderKeepScroll();
  J.busy = true; rerenderKeepScroll();
  try {
    const r = await api('POST', '/api/auth/request-code', { phone: J.phone });
    J.devCode = r.devCode || ''; J.step = 3; J.code = '';
  } catch (e) { J.err = e.message; }
  J.busy = false; render(true);
  if (J.step === 3 && !J.err) toast('인증번호를 보냈어요', '문자를 확인해 주세요.');
}

/* ---------- events ---------- */
appEl.addEventListener('input', e => {
  const d = e.target.dataset || {};
  if (d.jk && S.join) S.join[d.jk] = e.target.value;
});
appEl.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const a = b.dataset.act, c = cur();
  switch (a) {
    case 'start': store.set('seenSplash', true); S.stack = [{ v: 'home' }]; render(true); break;
    case 'start-over': S.stack = [{ v: 'splash' }]; render(true); break;
    case 'back': back(); break;
    case 'tab': tab(b.dataset.v); break;
    case 'nav': S.confirm = null; go(b.dataset.v); break;
    case 'region': go('region', { r: b.dataset.r }); break;
    case 'allRegions': S.allRegions = true; rerenderKeepScroll(); break;
    case 'cat': go('cat', { c: b.dataset.c }); break;
    case 'job': go('job', { id: b.dataset.id }); break;
    case 'call': {
      const j = jobById(b.dataset.id); if (!j) break;
      if (j.source === 'sample' && !j.phone) openCallDemo(j.org.replace(' (예시)', ''), '예시 · ' + j.title);
      else openCallSheet(j);
      ensureGuard();
      break; }
    case 'callOffer': {
      const o = (S.offers || []).find(x => x.id === b.dataset.id); if (!o) break;
      openCallSheet({ org: o.org, title: o.title + ' 제안', phone: o.contact });
      ensureGuard();
      break; }
    case 'save': {
      const on = toggleSave(b.dataset.id);
      rerenderKeepScroll();
      toast(on ? '찜했어요' : '찜에서 뺐어요', on ? "홈의 '내 수첩'에서 다시 볼 수 있어요." : '');
      break; }
    case 'day': {
      const d = b.dataset.d;
      if (d === '전체') S.days.clear(); else { S.days.has(d) ? S.days.delete(d) : S.days.add(d); if (S.days.size === 7) S.days.clear(); }
      rerenderKeepScroll(); break; }
    case 'slot': S.slot = b.dataset.s; rerenderKeepScroll(); break;
    case 'scale': S.scale = +b.dataset.s; store.set('scale', S.scale); document.documentElement.style.setProperty('--scale', S.scale); render(); break;

    /* 이력서 */
    case 'rqStart': openResumeWizard(+b.dataset.i || 0, false); break;
    case 'rqOne': openResumeWizard(+b.dataset.i, true); break;

    /* 재능연결은행 */
    case 'joinStart': startJoin(); break;
    case 'micJoin': {
      readJoinInputs();
      const J = S.join, idx = J.active || 0, f = JFIELDS[idx];
      listen(text => {
        let v = text, bad = '';
        if (f.k === 'name') v = parseName(text);
        else if (f.k === 'birthYear') { v = parseBirthYear(text); if (!v) bad = '"천구백오십팔년"이나 "오십팔년생"처럼 말씀해 주세요'; }
        else if (f.k === 'phone') { v = parsePhone(text); if (!/^01\d{8,9}$/.test(v.replace(/-/g, ''))) bad = '번호를 다시 말씀해 주세요. 예: 공일공 일이삼사 오육칠팔'; }
        if (bad) { const m = document.getElementById('mic-msg'); m.textContent = bad; m.classList.add('warn'); return; }
        J[f.k] = v;
        const nextIdx = JFIELDS.findIndex((x, i) => i > idx && !J[x.k]);
        J.active = nextIdx >= 0 ? nextIdx : idx;
        rerenderKeepScroll();
        const m = document.getElementById('mic-msg');
        if (m) m.textContent = nextIdx >= 0 ? `잘 들었어요. 이제 ${JFIELDS[nextIdx].ask}` : '잘 들었어요. 이제 비밀번호 4자리를 숫자로 눌러 주세요';
        if (nextIdx < 0) { const pinEl = document.getElementById('j-pin'); if (pinEl) pinEl.focus(); }
      });
      break; }
    case 'consent': S.join.consent = !S.join.consent; S.join.err = ''; rerenderKeepScroll(); break;
    case 'joinNext1': S.join.step = 2; render(true); break;
    case 'signup': await signup(); break;
    case 'login': await doLogin(); break;
    case 'sendCode': await sendCode(); break;
    case 'resend': S.join.step = 2; S.join.err = ''; render(true); break;
    case 'verify': {
      const J = S.join; readJoinInputs();
      if (!/^\d{6}$/.test(J.code || '')) { J.err = '문자로 받은 6자리 숫자를 넣어 주세요.'; rerenderKeepScroll(); break; }
      J.busy = true; J.err = ''; rerenderKeepScroll();
      try { signedIn(await api('POST', '/api/auth/verify', { phone: J.phone, code: J.code, name: J.name, birthYear: J.birthYear ? Number(J.birthYear) : null, consent: J.consent === true })); }
      catch (err) { J.busy = false; J.err = err.message; rerenderKeepScroll(); }
      break; }
    case 'respond': {
      const ans = b.dataset.a; b.disabled = true;
      try {
        await api('POST', `/api/offers/${encodeURIComponent(b.dataset.id)}/respond`, { answer: ans });
        const o = S.offers.find(x => x.id === b.dataset.id); if (o) { o.status = ans; o.readAt = o.readAt || new Date().toISOString(); }
        rerenderKeepScroll();
        toast(ans === 'accepted' ? '관심 있다고 알렸어요' : '제안을 사양했어요', ans === 'accepted' ? '이제 제안한 분이 내 번호로 연락할 수 있어요.' : '제안한 분에게 내 번호는 보이지 않아요.');
      } catch (err) { b.disabled = false; toast(err.message); }
      break; }
    case 'hideOffer':
      try { await api('POST', `/api/offers/${encodeURIComponent(b.dataset.id)}/hide`); S.offers = S.offers.filter(x => x.id !== b.dataset.id); S.confirm = null; rerenderKeepScroll(); toast('목록에서 지웠어요'); }
      catch (err) { toast(err.message); }
      break;
    case 'refreshContact': S.offers = null; S.sent = null; render(); break;
    case 'hireField': S.hire.field = b.dataset.f; S.hire.list = null; render(); break;
    case 'hireSearch': await smartSearch(document.getElementById('h-q').value); break;
    case 'micHire': listen(text => { const el = document.getElementById('h-q'); if (el) el.value = text; smartSearch(text); }); break;
    case 'dropFilter': dropFilter(b.dataset.k); break;
    case 'showFields': S.hire.showFields = true; rerenderKeepScroll(); break;
    case 'clearQuery': S.hire.filters = null; S.hire.chips = []; S.hire.notes = []; S.hire.q = ''; S.hire.list = null; render(); break;
    case 'micField': listenField(b); break;
    case 'offerNew': {
      const t = (S.hire.list || []).find(x => x.talentId === b.dataset.id);
      if (t && t.mine) { toast('본인 경력에는 일자리 제안을 할 수 없어요', '다른 분의 경력에 제안해 주세요.'); break; }
      S.offerErr = ''; go('offerNew', { id: b.dataset.id }); break; }
    case 'offerSend': {
      const g = id => (document.getElementById(id).value || '').trim();
      const body = { talentId: b.dataset.id, org: g('o-org'), title: g('o-title'), schedule: g('o-schedule'), pay: g('o-pay'), message: g('o-msg') };
      if (!body.org) { S.offerErr = '기관이나 가게 이름을 적어 주세요.'; document.getElementById('o-org').focus(); appEl.querySelector('.err') ? appEl.querySelector('.err').textContent = S.offerErr : null; toast(S.offerErr); break; }
      if (!body.title) { S.offerErr = '어떤 일을 제안하는지 적어 주세요.'; document.getElementById('o-title').focus(); toast(S.offerErr); break; }
      b.disabled = true;
      try {
        await api('POST', '/api/offers', body);
        S.me.org = body.org; S.hire.list = null; S.sent = null; S.offerErr = '';
        // 제안 화면을 기록에서 빼고 '보낸 제안'으로 이어 간다 (뒤로 가면 인재 찾기)
        S.stack.pop(); go('sent');
        toast('일자리 제안을 보냈어요', "상대가 '관심 있어요'를 누르면 여기서 번호를 볼 수 있어요.");
      } catch (err) { b.disabled = false; S.offerErr = err.message; rerenderKeepScroll(); }
      break; }
    case 'share':
      try { const r = await api('PATCH', '/api/me', { share: !S.me.share }); S.me = r.member; rerenderKeepScroll(); toast(S.me.share ? '내 경력을 다른 분들에게 보여줘요' : '내 경력을 숨겼어요'); }
      catch (err) { toast(err.message); }
      break;
    case 'rqTalent': { // 경력 등록 = 간편 이력서 질문 팝업 (빈 질문부터, 다 답했으면 요약 카드에서 바로 등록)
      if (!S.resume.name && S.me) S.resume.name = S.me.name;
      const first = RQ.findIndex(q => !resumeValue(q));
      openResumeWizard(first < 0 ? 'sum' : first, false, 'talent');
      break; }
    case 'delTalent':
      try { await api('DELETE', '/api/talents/' + encodeURIComponent(b.dataset.id)); S.talents = S.talents.filter(t => t.id !== b.dataset.id); S.confirm = null; rerenderKeepScroll(); toast('경력을 지웠어요'); }
      catch (err) { toast(err.message); }
      break;
    case 'confirmAsk': S.confirm = b.dataset.k; rerenderKeepScroll(); break;
    case 'confirmNo': S.confirm = null; rerenderKeepScroll(); break;
    case 'logout':
      try { await api('POST', '/api/auth/logout'); } catch (err) {}
      signedOut(); render(); toast('로그아웃했어요'); break;
    case 'withdrawYes':
      try { await api('DELETE', '/api/me'); signedOut(); S.confirm = null; render(); toast('탈퇴했어요', '재능연결은행 정보를 모두 지웠어요.'); }
      catch (err) { toast(err.message); }
      break;
    case 'clearLocalYes':
      store.clearLocal(); S.saved = []; S.resume = EMPTY_RESUME(); S.scale = 1; document.documentElement.style.setProperty('--scale', 1); S.confirm = null; render(); toast('이 휴대폰의 이력서와 찜을 지웠어요'); break;
  }
});
appEl.addEventListener('focusin', e => {
  const jk = e.target.dataset && e.target.dataset.jk;
  if (jk && S.join) {
    const idx = JFIELDS.findIndex(f => f.k === jk);
    if (idx !== S.join.active) { S.join.active = idx; appEl.querySelectorAll('[data-jk]').forEach(el => el.closest('.field').classList.toggle('active', el.dataset.jk === jk)); const m = document.getElementById('mic-msg'); if (m) { m.classList.remove('warn'); m.textContent = '마이크를 누르고 ' + JFIELDS[idx].ask; } }
  }
});
appEl.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const id = e.target.id;
  const click = act => { e.preventDefault(); const el = appEl.querySelector(`[data-act="${act}"]`); if (el) el.click(); };
  if (id === 'h-q') click('hireSearch');
  else if (id === 'l-pin' || id === 'l-phone') click('login');
  else if (S.join && (id === 'j-pin2' || (id === 'j-phone' && S.authMode !== 'pin'))) click(S.authMode === 'pin' ? 'signup' : 'sendCode');
  else if (id === 'j-code') click('verify');
});

/* ---------- PWA ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

/* ---------- 시작 ---------- */
async function loadJobs() {
  try {
    const r = await fetch('/api/jobs', { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error();
    const d = await r.json();
    if (d.source === 'live') { S.jobs = sortJobs(d.jobs); S.source = 'live'; S.updatedAt = d.updatedAt; }
    else {
      S.reason = d.reason; if (d.reason === 'LOADING') setTimeout(loadJobs, 20000);
      S.jobs = sortJobs(sampleJobs());
    }
  } catch (e) { /* 서버가 없거나 오프라인: 예시 데이터 유지 */ }
  if (!['splash', 'join', 'resume'].includes(cur().v)) rerenderKeepScroll();
}
async function loadConfig() {
  try {
    const r = await fetch('/api/config', { cache: 'no-store' });
    if (r.ok) {
      const d = await r.json(); S.authMode = d.authMode || 'pin';
      if (d.version && d.version !== APP_VERSION) { S.newVersion = d.version; toast('새 버전이 있어요', '화면을 새로고침하면 바뀌어요.'); }
    }
  } catch (e) {}
}
async function loadMe() {
  if (!S.token) return;
  try { S.me = (await api('GET', '/api/me')).member; } catch (e) { if (e.status === 401) signedOut(); }
  if (['home', 'my', 'talent'].includes(cur().v)) rerenderKeepScroll();
}
/* 카카오톡·네이버 등 앱 안의 브라우저는 마이크를 누를 때마다 허용을 다시 묻는다.
   카카오톡은 바깥 브라우저(크롬·사파리)로 바로 넘기고, 그 밖의 앱 브라우저는 안내만 한다. */
const UA = navigator.userAgent || '';
const IN_KAKAO = /KAKAOTALK/i.test(UA);
const IN_APP = IN_KAKAO || /NAVER\(inapp|; wv\)|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|BAND\//i.test(UA);
let escaped = null; try { escaped = sessionStorage.getItem('kakaoEscape'); } catch (e) {}
if (IN_KAKAO && !escaped) {
  try { sessionStorage.setItem('kakaoEscape', '1'); } catch (e) {}
  location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);
}
render();
loadConfig();
loadJobs();
loadMe();
// 말 → 값 해석 함수 (브라우저 시험용으로만 꺼내 둔다)
window.DasiParse = { parseAgeAnswer, parseRegion, parseWants, parseWhen, parsePhone, parseName };
})();
