'use strict';
/*
 * .env 읽기 (외부 패키지 없음). 윈도우에서 자주 생기는 문제를 견디도록:
 *  - 같은 이름이 여러 번 있으면 값이 있는 마지막 줄을 쓴다 (빈 GEMINI_API_KEY= 아래에 키를 또 적은 경우)
 *  - 메모장이 붙이는 BOM, UTF-16 저장, 소문자 이름, = 앞뒤 빈칸, 따옴표를 허용
 *  - 이미 컴퓨터/서버 환경변수에 값이 있으면 그것을 우선
 * 반환값으로 진단 정보를 돌려줘 check-ai 등이 무엇이 잘못됐는지 알려 줄 수 있게 한다.
 */
const fs = require('node:fs');
const path = require('node:path');

function readText(file) {
  const buf = fs.readFileSync(file);
  if (buf[0] === 0xFF && buf[1] === 0xFE) return buf.slice(2).toString('utf16le');
  if (buf[0] === 0xFE && buf[1] === 0xFF) { const sw = Buffer.from(buf.slice(2)); sw.swap16(); return sw.toString('utf16le'); }
  return buf.toString('utf8').replace(/^﻿/, '');
}

function parse(text) {
  const vals = {}, counts = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^﻿/, '');
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    const key = m[1].toUpperCase();
    let v = m[2];
    if (/^".*"$|^'.*'$/.test(v)) v = v.slice(1, -1);
    else v = v.replace(/\s+#.*$/, ''); // 줄 끝 주석
    counts[key] = (counts[key] || 0) + 1;
    if (v !== '' || !(key in vals)) vals[key] = v; // 값이 있는 마지막 줄이 이김
  }
  return { vals, counts };
}

function loadEnv(dir) {
  const file = path.join(dir, '.env');
  const info = { file, exists: fs.existsSync(file), counts: {}, keys: [], nearby: [] };
  try { info.nearby = fs.readdirSync(dir).filter(f => /env/i.test(f) && f !== '.env'); } catch {}
  if (!info.exists) return info;
  const { vals, counts } = parse(readText(file));
  info.counts = counts;
  for (const [k, v] of Object.entries(vals)) {
    if (process.env[k] === undefined || process.env[k] === '') process.env[k] = v;
    if (v) info.keys.push(k);
  }
  return info;
}

module.exports = { loadEnv, parse, readText };
