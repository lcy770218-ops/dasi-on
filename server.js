'use strict';
/*
 * 다시 ON 서버 (Node 20+, 외부 패키지 없음)
 *  - public/ 의 앱(PWA) 파일 제공
 *  - /api/jobs        노인일자리 공공데이터 (양산) — 회원가입 없이 누구나
 *  - /api/auth/*      재능연결은행 가입·로그인 (휴대폰 인증)
 *  - /api/me, /api/talents, /api/offers   가입 회원 전용
 *  - /api/admin/*     구인 기관용 (ADMIN_TOKEN)
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { buildCollector } = require('./lib/sources');
const { createStore } = require('./lib/store');
const { fileStorage, supabaseStorage, memoryStorage } = require('./lib/storage');
const { createSms } = require('./lib/sms');
const { createPolisher } = require('./lib/polish');
const { loadEnv } = require('./lib/env');
const { createQueryParser, talentYears } = require('./lib/query');


const CONSENT_VERSION = '2026-11-v1';
const APP_VERSION = require('./package.json').version;
const { classifyName: classifyTalent, LEGACY: LEGACY_FIELDS, NAME: CAT_NAME } = require('./lib/categories');

function createApp(cfg) {
  const c = Object.assign({ publicDir: path.join(__dirname, 'public'), production: false, log: console.log, now: () => Date.now(), authMode: 'pin', allowSelfOffer: false }, cfg);
  const storage = c.storage || (c.dataDir ? fileStorage(c.dataDir) : memoryStorage());
  const store = createStore(storage, c.log);
  const db = store.db;
  const sms = c.sms || createSms({ webhookUrl: c.smsWebhookUrl, webhookToken: c.smsWebhookToken, production: c.production && c.authMode === 'sms', log: c.log });
  const collector = c.collector || buildCollector({ storage, log: c.log, apiKey: c.apiKey, regionKeyword: c.regionKeyword,
    yangsan: c.yangsan !== false, work24Key: c.work24Key, work24Region: c.work24Region, work24AnyAge: c.work24AnyAge });
  const polisher = c.polisher || createPolisher({ apiKey: c.anthropicKey, model: c.polishModel, effort: c.polishEffort, geminiKey: c.geminiKey, geminiModels: c.geminiModels, ollamaUrl: c.ollamaUrl, ollamaModel: c.ollamaModel, log: c.log });
  const polishUse = new Map(); // memberId → { day, n } 하루 사용 횟수 (API 비용 보호)
  const parseQuery = createQueryParser(polisher, c.log);
  const queryUse = new Map();   // ip → { day, n } 말로 인재 찾기 (가입 없이도 쓰므로 주소별 제한)
  const ageOf = m => m && m.birthYear ? new Date(c.now()).getFullYear() - m.birthYear : null;
  // "조리사"로 찾아도 "조리 20년"이 나오게: 낱말 그대로 또는 끝의 사·원·자·공·님을 뗀 줄기
  const kwMatch = (hay, k) => hay.includes(k) || (k.length >= 3 && /[사원자공님]$/.test(k) && hay.includes(k.slice(0, -1)));
  const ready = Promise.all([store.init(), collector.init ? collector.init() : null]).then(() => {
    // 예전 재능 분야 이름(교육·강의 등)을 일자리 업종과 같은 이름으로
    let changed = 0;
    for (const t of Object.values(db.talents)) { const n = LEGACY_FIELDS[t.field]; if (n && n !== t.field) { t.field = n; changed++; } }
    if (!db.demoJobs) db.demoJobs = {};
    if (!db.settings) db.settings = {};
    if (changed) store.save();
  });
  const secret = c.secret || crypto.randomBytes(32).toString('hex');
  const sha = s => crypto.createHash('sha256').update(secret + ':' + s).digest('hex');
  const id = () => crypto.randomBytes(9).toString('base64url');

  /* ---------- helpers ---------- */
  function send(res, status, body, headers) {
    const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
    res.writeHead(status, Object.assign({
      'content-type': typeof body === 'object' && !Buffer.isBuffer(body) ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
      'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'cache-control': 'no-store'
    }, headers));
    res.end(data);
  }
  const fail = (res, status, code, message) => send(res, status, { error: code, message });
  function readBody(req, limit = 32 * 1024) {
    return new Promise((resolve, reject) => {
      let size = 0; const chunks = [];
      req.on('data', ch => { size += ch.length; if (size > limit) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); } else chunks.push(ch); });
      req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(Object.assign(new Error('bad json'), { status: 400 })); } });
      req.on('error', reject);
    });
  }
  const str = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
  const normPhone = p => String(p || '').replace(/\D/g, '');
  const validPhone = p => /^01[016789]\d{7,8}$/.test(p);
  function auth(req) {
    const m = (req.headers.authorization || '').match(/^Bearer\s+(\S+)$/);
    if (!m) return null;
    const s = db.sessions[sha('s:' + m[1])];
    if (!s || s.expiresAt < c.now()) return null;
    const member = db.members[s.memberId];
    return member ? { member, sessionKey: sha('s:' + m[1]) } : null;
  }
  const DAY_LIST = ['월', '화', '수', '목', '금', '토', '일'];
  function demoJobFrom(b, old) {
    const title = str(b.title, 80);
    if (!title) return { error: 'TITLE_REQUIRED', message: '공고 제목을 적어 주세요.' };
    const phoneRaw = str(b.phone, 20);
    if (phoneRaw && !/^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(phoneRaw)) return { error: 'BAD_PHONE', message: '전화번호 형식을 확인해 주세요. 예: 010-1234-5678' };
    const days = Array.isArray(b.days) ? DAY_LIST.filter(d => b.days.includes(d)) : [];
    const cat = CAT_NAME[b.cat] ? b.cat : 'etc';
    return {
      id: old ? old.id : 'demo-' + id(), source: 'demo', title, cat,
      region: str(b.region, 10) || null, addr: str(b.addr, 80),
      days: days.length ? days : null, slot: ['오전', '오후', '종일', '시간 협의'].includes(b.slot) ? b.slot : null, timeText: str(b.timeText, 40),
      pay: str(b.pay, 40), who: str(b.who, 60), people: Math.max(0, Math.min(999, parseInt(b.people, 10) || 0)) || null,
      status: ['모집중', '모집예정', '모집마감'].includes(b.status) ? b.status : '모집중',
      period: str(b.period, 60), apply: str(b.apply, 80), org: str(b.org, 60), clerk: str(b.clerk, 40),
      phone: phoneRaw ? fmtPhone(normPhone(phoneRaw)) : '', note: str(b.note, 600),
      createdAt: old ? old.createdAt : new Date(c.now()).toISOString(), updatedAt: new Date(c.now()).toISOString()
    };
  }
  function hashPin(pin) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(pin, salt, 32).toString('hex'); }
  function checkPin(pin, stored) {
    const [salt, hex] = String(stored).split(':');
    if (!salt || !hex || !/^\d{4}$/.test(pin)) return false;
    return crypto.timingSafeEqual(Buffer.from(hex, 'hex'), crypto.scryptSync(pin, salt, 32));
  }
  function newSession(member) {
    const token = crypto.randomBytes(32).toString('base64url'), now = c.now();
    db.sessions[sha('s:' + token)] = { memberId: member.id, createdAt: now, expiresAt: now + 180 * 864e5 };
    store.save();
    return token;
  }
  const fmtPhone = p => p.startsWith('02') ? `02-${p.slice(2, p.length - 4)}-${p.slice(-4)}`
    : p.length === 11 ? `${p.slice(0, 3)}-${p.slice(3, 7)}-${p.slice(7)}` : `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`;
  const whoOf = m => [maskName(m.name), ageGroup(m.birthYear)].filter(Boolean).join(' · ');
  const publicMember = m => ({ id: m.id, org: m.org || '', name: m.name, phoneMasked: m.phone.slice(0, 3) + '-****-' + m.phone.slice(-4), birthYear: m.birthYear || null, share: m.share, createdAt: m.createdAt });
  const maskName = n => n.length <= 1 ? n : n.length === 2 ? n[0] + '*' : n[0] + '*'.repeat(n.length - 2) + n[n.length - 1];
  const ageGroup = y => { if (!y) return ''; const a = new Date(c.now()).getFullYear() - y; return a > 0 ? `${Math.floor(a / 10) * 10}대` : ''; };

  /* ---------- routes ---------- */
  const routes = {
    'GET /api/health': () => [200, { ok: true }],

    'GET /api/jobs': () => {
      const extra = { demoJobs: Object.values(db.demoJobs || {}).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), samplePhone: (db.settings || {}).samplePhone || '' };
      const snap = collector.snapshot();
      if (snap && snap.jobs) return [200, Object.assign({ source: 'live', updatedAt: snap.updatedAt, jobs: snap.jobs, region: c.regionKeyword || '양산' }, extra)];
      const err = collector.error();
      const st = collector.status ? collector.status() : {};
      const reason = !collector.hasKey() ? 'NO_KEY' : err ? (err.code || 'ERROR') : (collector.isRunning && collector.isRunning()) || !st.updatedAt ? 'LOADING' : 'NO_LIVE_JOBS';
      return [200, Object.assign({ source: 'none', reason, jobs: [] }, extra)];
    },

    'GET /api/config': () => [200, { version: APP_VERSION, authMode: c.authMode, smsMode: c.authMode === 'sms' ? sms.mode : null, consentVersion: CONSENT_VERSION }],

    /* 가입 방식 1 (기본, 시연용): 휴대폰 번호 + 숫자 4자리 비밀번호. 문자 인증 없음 */
    'POST /api/auth/signup': (req, body) => {
      if (c.authMode !== 'pin') return [404, { error: 'NOT_FOUND' }];
      const phone = normPhone(body.phone), pin = String(body.pin || ''), name = str(body.name, 20), birthYear = Number(body.birthYear) || null, now = c.now();
      if (body.consent !== true) return [400, { error: 'CONSENT_REQUIRED', message: '개인정보 수집·이용에 동의해야 가입할 수 있어요.' }];
      if (!name) return [400, { error: 'NAME_REQUIRED', message: '이름을 입력해 주세요.' }];
      if (!validPhone(phone)) return [400, { error: 'BAD_PHONE', message: '휴대폰 번호를 다시 확인해 주세요. 예: 010-1234-5678' }];
      if (!/^\d{4}$/.test(pin)) return [400, { error: 'BAD_PIN', message: '비밀번호는 숫자 4자리로 정해 주세요.' }];
      if (/^(\d)\1{3}$/.test(pin) || ['1234', '4321', '0123'].includes(pin)) return [400, { error: 'WEAK_PIN', message: '1111, 1234 처럼 쉬운 번호는 쓸 수 없어요. 다른 4자리를 정해 주세요.' }];
      if (birthYear && (birthYear < 1920 || birthYear > new Date(now).getFullYear())) return [400, { error: 'BAD_BIRTH', message: '태어난 해를 다시 확인해 주세요.' }];
      if (Object.values(db.members).some(m => m.phone === phone)) return [409, { error: 'ALREADY_MEMBER', message: '이미 가입된 번호예요. 로그인해 주세요.' }];
      const member = { id: id(), org: str(body.org, 40), name, phone, birthYear, share: true, pin: hashPin(pin), createdAt: new Date(now).toISOString(), consentAt: new Date(now).toISOString(), consentVersion: CONSENT_VERSION };
      db.members[member.id] = member;
      return [200, { token: newSession(member), member: publicMember(member), isNew: true }];
    },
    'POST /api/auth/login': (req, body) => {
      if (c.authMode !== 'pin') return [404, { error: 'NOT_FOUND' }];
      const phone = normPhone(body.phone), pin = String(body.pin || ''), now = c.now();
      const lk = sha('l:' + phone), lock = db.locks[lk];
      if (lock && lock.until > now) return [429, { error: 'LOCKED', message: `비밀번호를 여러 번 틀렸어요. ${Math.ceil((lock.until - now) / 60e3)}분 뒤에 다시 해 주세요.` }];
      const member = Object.values(db.members).find(m => m.phone === phone);
      if (!member || !member.pin || !checkPin(pin, member.pin)) {
        const fails = (lock && lock.until <= now && lock.fails >= 5 ? 0 : (lock ? lock.fails : 0)) + 1;
        db.locks[lk] = { fails, until: fails >= 5 ? now + 10 * 60e3 : 0 };
        store.save();
        return [400, { error: 'WRONG_LOGIN', message: fails >= 5 ? '5번 틀려서 10분 동안 로그인할 수 없어요.' : `번호 또는 비밀번호가 맞지 않아요. (${fails}/5)` }];
      }
      delete db.locks[lk];
      return [200, { token: newSession(member), member: publicMember(member), isNew: false }];
    },

    /* 가입 방식 2 (AUTH_MODE=sms): 문자 인증번호 */
    'POST /api/auth/request-code': async (req, body) => {
      if (c.authMode !== 'sms') return [404, { error: 'NOT_FOUND' }];
      const phone = normPhone(body.phone);
      if (!validPhone(phone)) return [400, { error: 'BAD_PHONE', message: '휴대폰 번호를 다시 확인해 주세요. 예: 010-1234-5678' }];
      const now = c.now(), key = sha('p:' + phone);
      const prev = db.codes[key];
      const day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
      const sentToday = prev && prev.day === day ? prev.sentToday : 0;
      if (prev && now - prev.sentAt < 60e3) return [429, { error: 'TOO_SOON', message: '인증번호는 1분에 한 번 받을 수 있어요. 잠시 뒤 다시 눌러 주세요.' }];
      if (sentToday >= 5) return [429, { error: 'DAILY_LIMIT', message: '오늘은 인증번호를 더 받을 수 없어요. 내일 다시 해 주세요.' }];
      const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
      try {
        const r = await sms.send(phone, `[다시ON] 인증번호 ${code} (5분 안에 입력해 주세요)`);
        db.codes[key] = { hash: sha('c:' + phone + ':' + code), sentAt: now, expiresAt: now + 5 * 60e3, tries: 0, day, sentToday: sentToday + 1 };
        store.save();
        return [200, Object.assign({ ok: true, expiresIn: 300 }, r && r.dev ? { devCode: code } : {})];
      } catch (e) {
        if (e.code === 'SMS_NOT_CONFIGURED') return [503, { error: 'SMS_NOT_CONFIGURED', message: '지금은 문자 인증을 할 수 없어요. 관리자에게 문의해 주세요.' }];
        c.log('문자 발송 오류: ' + e.message);
        return [502, { error: 'SMS_FAILED', message: '문자를 보내지 못했어요. 잠시 뒤 다시 해 주세요.' }];
      }
    },

    'POST /api/auth/verify': async (req, body) => {
      if (c.authMode !== 'sms') return [404, { error: 'NOT_FOUND' }];
      const phone = normPhone(body.phone), code = String(body.code || '').replace(/\D/g, '');
      const name = str(body.name, 20), birthYear = Number(body.birthYear) || null;
      const key = sha('p:' + phone), rec = db.codes[key], now = c.now();
      if (!rec || rec.expiresAt < now) return [400, { error: 'CODE_EXPIRED', message: '인증번호가 만료됐어요. 다시 받아 주세요.' }];
      if (rec.tries >= 5) return [429, { error: 'TOO_MANY_TRIES', message: '여러 번 틀렸어요. 인증번호를 다시 받아 주세요.' }];
      if (rec.hash !== sha('c:' + phone + ':' + code)) { rec.tries++; store.save(); return [400, { error: 'WRONG_CODE', message: `인증번호가 맞지 않아요. (${rec.tries}/5)` }]; }
      let member = Object.values(db.members).find(m => m.phone === phone), isNew = false;
      if (!member) {
        // 새 가입: 입력값 확인을 인증번호 소모보다 먼저 해서, 빠진 항목을 고친 뒤 같은 번호로 다시 시도할 수 있게 한다
        if (body.consent !== true) return [400, { error: 'CONSENT_REQUIRED', message: '개인정보 수집·이용에 동의해야 가입할 수 있어요.' }];
        if (!name) return [400, { error: 'NAME_REQUIRED', message: '이름을 입력해 주세요.' }];
        if (birthYear && (birthYear < 1920 || birthYear > new Date(now).getFullYear())) return [400, { error: 'BAD_BIRTH', message: '태어난 해를 다시 확인해 주세요.' }];
      }
      delete db.codes[key];
      if (!member) {
        isNew = true;
        member = { id: id(), name, phone, birthYear, share: true, createdAt: new Date(now).toISOString(), consentAt: new Date(now).toISOString(), consentVersion: CONSENT_VERSION };
        db.members[member.id] = member;
      }
      return [200, { token: newSession(member), member: publicMember(member), isNew }];
    },

    'POST /api/auth/logout': (req) => { const a = auth(req); if (a) { delete db.sessions[a.sessionKey]; store.save(); } return [200, { ok: true }]; },

    'GET /api/me': (req) => { const a = auth(req); return a ? [200, { member: publicMember(a.member) }] : [401, { error: 'LOGIN_REQUIRED' }]; },

    'PATCH /api/me': (req, body) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      if (typeof body.share === 'boolean') a.member.share = body.share;
      if (body.name) a.member.name = str(body.name, 20) || a.member.name;
      store.save(); return [200, { member: publicMember(a.member) }];
    },

    'DELETE /api/me': (req) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      const mid = a.member.id;
      delete db.members[mid];
      for (const t of ['sessions', 'talents', 'offers']) for (const [k, v] of Object.entries(db[t])) if (v.memberId === mid || v.recruiterId === mid) delete db[t][k];
      store.save(); return [200, { ok: true }];
    },

    'GET /api/talents': (req) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      return [200, { talents: Object.values(db.talents).filter(t => t.memberId === a.member.id).sort((x, y) => x.createdAt.localeCompare(y.createdAt)) }];
    },
    'POST /api/talents': (req, body) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      const text = str(body.text, 1000);
      if (text.length < 2) return [400, { error: 'EMPTY', message: '해 오신 일을 먼저 말씀하거나 적어 주세요.' }];
      if (Object.values(db.talents).filter(t => t.memberId === a.member.id).length >= 20) return [400, { error: 'LIMIT', message: '경력은 20개까지 등록할 수 있어요.' }];
      const first = text.split(/[.!?。\n]\s*/)[0];
      const yrs = text.match(/(\d+)\s*년/);
      const t = { id: id(), memberId: a.member.id, field: classifyTalent(text), title: first.slice(0, 40) + (first.length > 40 ? '…' : ''), note: yrs ? `경력 ${yrs[1]}년` : '', text, createdAt: new Date(c.now()).toISOString() };
      db.talents[t.id] = t; store.save();
      return [201, { talent: t }];
    },
    'DELETE /api/talents/:id': (req, body, p) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      const t = db.talents[p.id]; if (!t || t.memberId !== a.member.id) return [404, { error: 'NOT_FOUND' }];
      delete db.talents[p.id]; store.save(); return [200, { ok: true }];
    },
    /* 말로 입력한 경력 자동 다듬기 (가입 회원, 하루 30번) */
    'POST /api/polish': async (req, body) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      const text = str(body.text, 1000);
      if (text.length < 2) return [400, { error: 'EMPTY', message: '다듬을 내용을 먼저 말씀하거나 적어 주세요.' }];
      const day = new Date(c.now() + 9 * 3600e3).toISOString().slice(0, 10);
      const u = polishUse.get(a.member.id) || { day, n: 0 };
      if (u.day !== day) { u.day = day; u.n = 0; }
      if (u.n >= 30) return [429, { error: 'POLISH_LIMIT', message: '오늘은 자동 다듬기를 더 쓸 수 없어요. 직접 고쳐 주세요.' }];
      u.n++; polishUse.set(a.member.id, u);
      const r = await polisher.polish(text);
      return [200, r];
    },

    /* 읽음 표시: 받은 제안을 열어 본 때(readAt), 보낸 제안의 답을 확인한 때(senderSeenAt) */
    'POST /api/offers/seen': (req, body) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      const now = new Date(c.now()).toISOString(); let n = 0;
      for (const oid of [].concat(body.received || []).slice(0, 200)) { const o = db.offers[oid]; if (o && o.memberId === a.member.id && !o.readAt) { o.readAt = now; n++; } }
      for (const oid of [].concat(body.sent || []).slice(0, 200)) { const o = db.offers[oid]; if (o && o.recruiterId === a.member.id) { o.senderSeenAt = now; n++; } }
      if (n) store.save();
      return [200, { ok: true, updated: n }];
    },

    /* 구직 회원: 받은 제안 */
    'GET /api/offers': (req) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      const list = Object.values(db.offers).filter(o => o.memberId === a.member.id && !o.hiddenByReceiver).sort((x, y) => y.createdAt.localeCompare(x.createdAt))
        .map(o => ({ id: o.id, org: o.org, title: o.title, schedule: o.schedule, pay: o.pay, message: o.message || '', contact: o.contact, paid: o.paid, status: o.status || 'sent',
          talentTitle: (db.talents[o.talentId] || {}).title || '', createdAt: o.createdAt, readAt: o.readAt || null, respondedAt: o.respondedAt || null }));
      return [200, { offers: list }];
    },
    'POST /api/offers/:id/respond': (req, body, p) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      const o = db.offers[p.id];
      if (!o || o.memberId !== a.member.id) return [404, { error: 'NOT_FOUND', message: '제안을 찾을 수 없어요.' }];
      if (!['accepted', 'declined'].includes(body.answer)) return [400, { error: 'BAD_ANSWER' }];
      o.status = body.answer; o.respondedAt = new Date(c.now()).toISOString(); if (!o.readAt) o.readAt = o.respondedAt; store.save();
      return [200, { ok: true, status: o.status }];
    },

    /* 받은 제안 목록에서 지우기 (사양한 제안만). 보낸 분 쪽 기록은 그대로 둔다 */
    'POST /api/offers/:id/hide': (req, body, p) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      const o = db.offers[p.id];
      if (!o || o.memberId !== a.member.id) return [404, { error: 'NOT_FOUND', message: '제안을 찾을 수 없어요.' }];
      if (o.status !== 'declined') return [400, { error: 'NOT_DECLINED', message: '사양한 제안만 지울 수 있어요.' }];
      o.hiddenByReceiver = true; store.save();
      return [200, { ok: true }];
    },

    /* 구인 회원: 재능 검색 → 제안 → 보낸 제안 (수락하면 구직자 번호 공개) */
    'GET /api/talent-search': (req, body, p, url) => {
      const a = auth(req); // 가입 없이도 둘러볼 수 있다 (이름 일부·나이대·경력만). 제안은 가입 후
      const me = a ? a.member.id : null;
      const sp = url.searchParams, numq = k => { const n = parseInt(sp.get(k), 10); return Number.isFinite(n) ? n : null; };
      const field = str(sp.get('field') || '', 20), q = str(sp.get('q') || '', 40);
      const kws = str(sp.get('kw') || '', 100).split(',').map(x => x.trim()).filter(Boolean).slice(0, 5);
      const minYears = numq('minYears'), minAge = numq('minAge'), maxAge = numq('maxAge');
      const excluded = { noAge: 0, noYears: 0 };
      const rows = [];
      for (const t of Object.values(db.talents)) {
        const m = db.members[t.memberId];
        if (!m || !(m.share || m.id === me)) continue;
        if (field && t.field !== field) continue;
        const hay = t.text + ' ' + t.title + ' ' + t.field;
        if (q && !hay.includes(q)) continue;
        const score = kws.filter(k => kwMatch(hay, k)).length;
        if (kws.length && !score) continue;
        if (minYears != null) { const y = talentYears(t); if (y == null) { excluded.noYears++; continue; } if (y < minYears) continue; }
        if (minAge != null || maxAge != null) {
          const age = ageOf(m);
          if (age == null) { excluded.noAge++; continue; }
          if ((minAge != null && age < minAge) || (maxAge != null && age > maxAge)) continue;
        }
        rows.push({ t, m, score });
      }
      const list = rows.sort((x, y) => y.score - x.score || y.t.createdAt.localeCompare(x.t.createdAt)).slice(0, 200).map(({ t }) => {
        const mine = me && Object.values(db.offers).find(o => o.talentId === t.id && o.recruiterId === me);
        return { talentId: t.id, who: whoOf(db.members[t.memberId]), field: t.field, title: t.title, note: t.note, text: t.text, createdAt: t.createdAt, years: talentYears(t), myOffer: mine ? (mine.status || 'sent') : null, mine: t.memberId === me };
      });
      return [200, { talents: list, excluded }];
    },

    /* 말로 인재 찾기: 말한 문장 → 검색 조건 (AI 또는 규칙). 가입 없이도 쓰므로 주소별 하루 40번 */
    'POST /api/talent-query': async (req, body) => {
      const text = str(body.text, 300);
      if (text.length < 1) return [400, { error: 'EMPTY', message: '찾고 싶은 분을 말씀하거나 적어 주세요.' }];
      const ip = (req.socket && req.socket.remoteAddress) || 'x', day = new Date(c.now() + 9 * 3600e3).toISOString().slice(0, 10);
      const u = queryUse.get(ip) || { day, n: 0 };
      if (u.day !== day) { u.day = day; u.n = 0; }
      u.n++; queryUse.set(ip, u);
      const r = u.n > 40 ? Object.assign(await createQueryParser(null)(text), { limited: true }) : await parseQuery(text);
      return [200, r];
    },

    'POST /api/offers': (req, body) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      const t = db.talents[str(body.talentId, 40)];
      if (!t || !db.members[t.memberId] || !db.members[t.memberId].share) return [404, { error: 'NOT_FOUND', message: '이 경력은 더 이상 볼 수 없어요.' }];
      // 본인 경력에는 제안할 수 없다 (ALLOW_SELF_OFFER=1 일 때만 예외)
      if (t.memberId === a.member.id && !c.allowSelfOffer) return [400, { error: 'OWN_TALENT', message: '본인 경력에는 일자리 제안을 할 수 없어요. 다른 분의 경력에 제안해 주세요.' }];
      const org = str(body.org, 40) || a.member.org;
      if (!org) return [400, { error: 'ORG_REQUIRED', message: '기관이나 가게 이름을 적어 주세요.' }];
      a.member.org = org;
      if (Object.values(db.offers).some(o => o.talentId === t.id && o.recruiterId === a.member.id && (o.status || 'sent') === 'sent')) return [409, { error: 'ALREADY_SENT', message: '이미 이 분께 보낸 제안이 있어요. 답을 기다려 주세요.' }];
      const o = { id: id(), memberId: t.memberId, talentId: t.id, recruiterId: a.member.id, org, title: str(body.title, 80), schedule: str(body.schedule, 60), pay: str(body.pay, 60),
        message: str(body.message, 300), contact: fmtPhone(a.member.phone), paid: body.paid !== false, status: 'sent', createdAt: new Date(c.now()).toISOString() };
      if (!o.title) return [400, { error: 'MISSING', message: '어떤 일을 제안하는지 적어 주세요.' }];
      db.offers[o.id] = o; store.save();
      return [201, { offer: { id: o.id, status: o.status } }];
    },
    'GET /api/offers/sent': (req) => {
      const a = auth(req); if (!a) return [401, { error: 'LOGIN_REQUIRED' }];
      const list = Object.values(db.offers).filter(o => o.recruiterId === a.member.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt)).map(o => {
        const m = db.members[o.memberId], t = db.talents[o.talentId] || {};
        const accepted = o.status === 'accepted' && m;
        return { id: o.id, title: o.title, schedule: o.schedule, pay: o.pay, status: o.status || 'sent', createdAt: o.createdAt, readAt: o.readAt || null, respondedAt: o.respondedAt || null,
          newAnswer: !!(o.respondedAt && (!o.senderSeenAt || o.senderSeenAt < o.respondedAt)),
          talentTitle: t.title || '(삭제된 경력)', field: t.field || '', who: m ? whoOf(m) : '(탈퇴한 회원)',
          seekerName: accepted ? m.name : null, seekerPhone: accepted ? fmtPhone(m.phone) : null };
      });
      return [200, { offers: list }];
    },

    /* 노트북 등 다른 곳에서 모은 공고 올리기 (scripts/collect.js --push) */
    'POST /api/admin/jobs': async (req) => {
      if (!adminOk(req)) return [401, { error: 'ADMIN_REQUIRED' }];
      const body = await readBody(req, 8 * 1024 * 1024);
      if (!body || !Array.isArray(body.jobs) || body.jobs.length > 5000) return [400, { error: 'BAD_JOBS', message: 'jobs 배열이 필요합니다.' }];
      const jobs = body.jobs.filter(j => j && typeof j.id === 'string' && typeof j.title === 'string');
      const snap = await collector.load({ updatedAt: typeof body.updatedAt === 'string' ? body.updatedAt : new Date(c.now()).toISOString(), jobs, via: 'upload', sources: body.sources && typeof body.sources === 'object' ? body.sources : {} });
      c.log(`공고 업로드 받음: ${jobs.length}건`);
      return [200, { ok: true, count: snap.jobs.length, updatedAt: snap.updatedAt }];
    },

    /* 개발자 관리: 시연용 공고 · 예시 공고 연락처 */
    'GET /api/admin/demo': (req) => {
      if (!adminOk(req)) return [401, { error: 'ADMIN_REQUIRED' }];
      const snap = collector.snapshot();
      return [200, { demoJobs: Object.values(db.demoJobs).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), settings: db.settings,
        source: snap && snap.jobs ? 'live' : 'sample', liveCount: snap && snap.jobs ? snap.jobs.length : 0, collect: collector.status ? collector.status() : null, members: Object.keys(db.members).length, talents: Object.keys(db.talents).length, offers: Object.keys(db.offers).length }];
    },
    'POST /api/admin/refresh': async (req) => {
      if (!adminOk(req)) return [401, { error: 'ADMIN_REQUIRED' }];
      try { await collector.refresh(); } catch (e) { /* 출처별 결과는 status 에 */ }
      const snap = collector.snapshot();
      return [200, { collect: collector.status ? collector.status() : null, liveCount: snap && snap.jobs ? snap.jobs.length : 0 }];
    },
    'PUT /api/admin/settings': (req, body) => {
      if (!adminOk(req)) return [401, { error: 'ADMIN_REQUIRED' }];
      const phone = str(body.samplePhone, 20);
      if (phone && !/^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(phone)) return [400, { error: 'BAD_PHONE', message: '전화번호 형식을 확인해 주세요. 예: 010-1234-5678' }];
      db.settings.samplePhone = phone ? fmtPhone(normPhone(phone)) : '';
      store.save(); return [200, { settings: db.settings }];
    },
    'POST /api/admin/demo-jobs': (req, body) => {
      if (!adminOk(req)) return [401, { error: 'ADMIN_REQUIRED' }];
      const j = demoJobFrom(body, null); if (j.error) return [400, j];
      db.demoJobs[j.id] = j; store.save(); return [201, { job: j }];
    },
    'PUT /api/admin/demo-jobs/:id': (req, body, p) => {
      if (!adminOk(req)) return [401, { error: 'ADMIN_REQUIRED' }];
      const old = db.demoJobs[p.id]; if (!old) return [404, { error: 'NOT_FOUND' }];
      const j = demoJobFrom(body, old); if (j.error) return [400, j];
      db.demoJobs[j.id] = j; store.save(); return [200, { job: j }];
    },
    'DELETE /api/admin/demo-jobs/:id': (req, body, p) => {
      if (!adminOk(req)) return [401, { error: 'ADMIN_REQUIRED' }];
      if (!db.demoJobs[p.id]) return [404, { error: 'NOT_FOUND' }];
      delete db.demoJobs[p.id]; store.save(); return [200, { ok: true }];
    },

    /* 개발자 관리: 회원 목록과 비밀번호 다시 정하기 (비밀번호를 잊은 테스터용) */
    'GET /api/admin/members': (req) => {
      if (!adminOk(req)) return [401, { error: 'ADMIN_REQUIRED' }];
      const list = Object.values(db.members).map(m => ({ id: m.id, name: m.name, phone: fmtPhone(m.phone), org: m.org || '', createdAt: m.createdAt,
        talents: Object.values(db.talents).filter(t => t.memberId === m.id).length,
        received: Object.values(db.offers).filter(o => o.memberId === m.id).length, sent: Object.values(db.offers).filter(o => o.recruiterId === m.id).length }))
        .sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)));
      return [200, { members: list }];
    },
    'POST /api/admin/members/:id/pin': (req, body, p) => {
      if (!adminOk(req)) return [401, { error: 'ADMIN_REQUIRED' }];
      const m = db.members[p.id]; if (!m) return [404, { error: 'NOT_FOUND' }];
      const pin = String(body.pin || '');
      if (!/^\d{4}$/.test(pin)) return [400, { error: 'BAD_PIN', message: '숫자 4자리로 적어 주세요.' }];
      m.pin = hashPin(pin);
      delete db.locks[sha('l:' + m.phone)]; // 잠금도 풀기
      store.save(); return [200, { ok: true }];
    },

    /* 구인 기관용 */
    'GET /api/admin/talents': (req) => {
      if (!adminOk(req)) return [401, { error: 'ADMIN_REQUIRED' }];
      const list = Object.values(db.talents).filter(t => db.members[t.memberId] && db.members[t.memberId].share).map(t => {
        const m = db.members[t.memberId];
        return { talentId: t.id, who: whoOf(m), field: t.field, title: t.title, note: t.note, text: t.text, createdAt: t.createdAt,
          offers: Object.values(db.offers).filter(o => o.talentId === t.id).length };
      }).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
      return [200, { talents: list }];
    },
    'POST /api/admin/offers': (req, body) => {
      if (!adminOk(req)) return [401, { error: 'ADMIN_REQUIRED' }];
      const t = db.talents[str(body.talentId, 40)];
      if (!t || !db.members[t.memberId] || !db.members[t.memberId].share) return [404, { error: 'NOT_FOUND', message: '경력을 찾을 수 없어요.' }];
      const o = { id: id(), memberId: t.memberId, talentId: t.id, org: str(body.org, 60), title: str(body.title, 80), schedule: str(body.schedule, 60), pay: str(body.pay, 60), contact: str(body.contact, 30), paid: body.paid !== false, status: 'sent', createdAt: new Date(c.now()).toISOString() };
      if (!o.org || !o.title || !o.contact) return [400, { error: 'MISSING', message: '기관명, 제안 내용, 연락처는 꼭 적어 주세요.' }];
      db.offers[o.id] = o; store.save();
      return [201, { offer: o }];
    }
  };
  function adminOk(req) {
    if (!c.adminToken) return false;
    const m = (req.headers.authorization || '').match(/^Bearer\s+(\S+)$/);
    if (!m) return false;
    const a = Buffer.from(sha('a:' + m[1])), b = Buffer.from(sha('a:' + c.adminToken));
    return crypto.timingSafeEqual(a, b);
  }

  /* ---------- static ---------- */
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
  function serveStatic(req, res, pathname) {
    let rel = decodeURIComponent(pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = path.normalize(path.join(c.publicDir, rel));
    if (!file.startsWith(c.publicDir + path.sep)) return fail(res, 403, 'FORBIDDEN');
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) {
        // 앱 내부 경로로 직접 들어오면 index.html
        if (!path.extname(rel)) return serveStatic(req, res, '/index.html');
        return fail(res, 404, 'NOT_FOUND');
      }
      const ext = path.extname(file);
      const headers = { 'content-type': MIME[ext] || 'application/octet-stream', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin',
        'cache-control': ext === '.html' || rel === '/sw.js' || ext === '.webmanifest' ? 'no-cache' : 'public, max-age=604800' };
      if (rel === '/sw.js') headers['service-worker-allowed'] = '/';
      res.writeHead(200, headers);
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).pipe(res);
    });
  }

  /* ---------- dispatcher ---------- */
  const table = Object.entries(routes).map(([k, fn]) => {
    const [method, pattern] = k.split(' ');
    const names = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)'; }) + '$');
    return { method, re, names, fn };
  });

  async function handler(req, res) {
    const url = new URL(req.url, 'http://x');
    if (!url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'METHOD_NOT_ALLOWED');
      return serveStatic(req, res, url.pathname);
    }
    for (const r of table) {
      const m = url.pathname.match(r.re);
      if (!m || r.method !== req.method) continue;
      const params = Object.fromEntries(r.names.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
      try {
        const selfRead = url.pathname === '/api/admin/jobs';
        const body = !selfRead && ['POST', 'PATCH', 'PUT'].includes(req.method) ? await readBody(req) : {};
        const [status, out] = await r.fn(req, body, params, url);
        return send(res, status, out);
      } catch (e) {
        if (e.status) return fail(res, e.status, 'BAD_REQUEST', '요청을 처리하지 못했어요.');
        c.log('서버 오류: ' + (e.stack || e.message));
        return fail(res, 500, 'SERVER_ERROR', '잠시 뒤 다시 해 주세요.');
      }
    }
    return fail(res, 404, 'NOT_FOUND');
  }

  return { handler, collector, store, sms, storage, ready, polisher };
}

/* ---------- 실행 ---------- */
if (require.main === module) {
  const envInfo = loadEnv(__dirname);
  if (!envInfo.exists) console.log(`설정 파일(.env)이 없습니다: ${envInfo.file}${envInfo.nearby.length ? '  (비슷한 파일: ' + envInfo.nearby.join(', ') + ')' : ''}`);
  const env = process.env;
  const production = env.NODE_ENV === 'production';
  const authMode = env.AUTH_MODE === 'sms' ? 'sms' : 'pin';
  if (production && !env.SESSION_SECRET) { console.error('운영 모드에서는 SESSION_SECRET 이 필요합니다 (.env 참고).'); process.exit(1); }
  const storage = env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY
    ? supabaseStorage({ url: env.SUPABASE_URL, key: env.SUPABASE_SERVICE_KEY, table: env.SUPABASE_TABLE || 'dasion_kv' })
    : fileStorage(path.resolve(__dirname, env.DATA_DIR || 'data'));
  const app = createApp({
    storage, production, authMode,
    apiKey: env.DATA_GO_KR_KEY,
    yangsan: env.YANGSAN_DISABLE !== '1',
    work24Key: env.WORK24_API_KEY,
    work24Region: env.WORK24_REGION,
    work24AnyAge: env.WORK24_INCLUDE_ANY_AGE === '1',
    regionKeyword: env.REGION_KEYWORD || '양산',
    adminToken: env.ADMIN_TOKEN,
    secret: env.SESSION_SECRET,
    smsWebhookUrl: env.SMS_WEBHOOK_URL,
    smsWebhookToken: env.SMS_WEBHOOK_TOKEN,
    anthropicKey: env.ANTHROPIC_API_KEY,
    polishModel: env.POLISH_MODEL,
    polishEffort: env.POLISH_EFFORT,
    allowSelfOffer: env.ALLOW_SELF_OFFER === '1',
    geminiKey: env.GEMINI_API_KEY,
    geminiModels: (env.GEMINI_MODEL || '').split(',').map(x => x.trim()).filter(Boolean),
    ollamaUrl: env.OLLAMA_URL,
    ollamaModel: env.OLLAMA_MODEL
  });
  app.ready.then(() => {
    const port = Number(env.PORT || 8080);
    http.createServer(app.handler).listen(port, () => {
      console.log(`다시 ON 서버: http://localhost:${port}`);
      if (!env.RENDER) {
        const lan = Object.values(require('node:os').networkInterfaces()).flat().filter(n => n && n.family === 'IPv4' && !n.internal).map(n => `http://${n.address}:${port}`);
        if (lan.length) console.log(`  같은 와이파이 휴대폰: ${lan.join(' , ')}  (화면만 됨 · 음성 입력은 https 주소 필요 → npm run demo)`);
      }
      console.log(`  저장 장소: ${storage.kind} · 가입 방식: ${authMode === 'pin' ? '번호+4자리 비밀번호' : '문자 인증(' + app.sms.mode + ')'} · 자동 다듬기: ${app.polisher.mode === 'ai' ? 'Claude(' + app.polisher.model + ', effort ' + app.polisher.effort + ')' : app.polisher.mode === 'gemini' ? 'Gemini 무료(' + app.polisher.model + ')' : app.polisher.mode === 'local-ai' ? '내 컴퓨터 AI(Ollama ' + app.polisher.model + ')' : '무료 사전 교정'} · 기관 페이지: ${env.ADMIN_TOKEN ? '/admin.html' : '꺼짐 (ADMIN_TOKEN 없음)'}`);
      console.log('  일자리 수집: ' + app.collector.status().all.map(x => `${x.name} ${x.hasKey ? '켜짐' : '(키 없음)'}`).join(' · '));
      const snap = app.collector.snapshot();
      if (snap) console.log(`  저장된 공고 ${snap.jobs.length}건 (${snap.updatedAt} 기준)`);
    });
    if (env.JOBS_URL) {
      // GitHub Actions 가 모은 jobs.json 을 30분마다 읽는다 (이 서버는 직접 긁지 않음 → 해외 서버 차단·부하 걱정 없음)
      const pull = async () => {
        try {
          const headers = env.JOBS_URL_TOKEN ? { authorization: 'Bearer ' + env.JOBS_URL_TOKEN } : {};
          const res = await fetch(env.JOBS_URL + (env.JOBS_URL.includes('?') ? '&' : '?') + 't=' + Date.now(), { headers, signal: AbortSignal.timeout(20000) });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const snap = await res.json();
          if (!snap || !Array.isArray(snap.jobs)) throw new Error('jobs 배열이 없습니다');
          const cur = app.collector.status ? app.collector.status() : {};
          if (cur.updatedAt === snap.updatedAt) return;
          // GitHub(해외)에서 0건인 출처는, 노트북에서 올려 둔(--push) 공고를 지우지 않고 남긴다 (예: 양산시청)
          const prev = app.collector.snapshot() || { jobs: [] };
          const has = new Set(snap.jobs.map(j => j.source));
          const kept = (prev.jobs || []).filter(j => j.source && !has.has(j.source));
          await app.collector.load(Object.assign({}, snap, { jobs: snap.jobs.concat(kept), via: 'github' }));
          if (kept.length) console.log(`  GitHub 에 없는 출처의 공고 ${kept.length}건은 그대로 유지`);
          console.log(`GitHub 수집 결과를 읽었습니다: ${snap.jobs.length}건 (${snap.updatedAt})`);
        } catch (e) { console.log('GitHub 수집 결과를 읽지 못했습니다: ' + e.message); }
      };
      pull(); setInterval(pull, 30 * 60e3).unref();
    }
    if (app.collector.hasKey() && (!env.JOBS_URL || env.COLLECT_ON_SERVER === '1')) {
      const hours = Number(env.REFRESH_HOURS || 6);
      app.collector.refresh().catch(() => {});
      setInterval(() => app.collector.refresh().catch(() => {}), hours * 3600e3).unref();
    }
  }).catch(e => { console.error('시작하지 못했습니다: ' + e.message); process.exit(1); });
}

module.exports = { createApp };
