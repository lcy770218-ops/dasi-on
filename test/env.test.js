'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadEnv, parse } = require('../lib/env');

test('.env: 빈 줄 아래에 키를 또 적어도 값이 있는 줄을 씀', () => {
  const r = parse('GEMINI_API_KEY=\nPORT=8080\nGEMINI_API_KEY=AIzaReal123\n');
  assert.equal(r.vals.GEMINI_API_KEY, 'AIzaReal123');
  assert.equal(r.counts.GEMINI_API_KEY, 2);
});

test('.env: 빈칸·따옴표·소문자·줄끝 주석 허용', () => {
  const r = parse(' gemini_api_key = "AIzaX" \nOLLAMA_URL=http://localhost:11434  # 내 컴퓨터\n');
  assert.equal(r.vals.GEMINI_API_KEY, 'AIzaX');
  assert.equal(r.vals.OLLAMA_URL, 'http://localhost:11434');
});

test('.env: 메모장 BOM·UTF-16 저장도 읽고, .env.txt 는 비슷한 파일로 알려 줌', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'env-'));
  fs.writeFileSync(path.join(dir, '.env'), Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from('ZZ_TEST_KEY=abc\r\n', 'utf16le')]));
  delete process.env.ZZ_TEST_KEY;
  const info = loadEnv(dir);
  assert.equal(process.env.ZZ_TEST_KEY, 'abc');
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'env-'));
  fs.writeFileSync(path.join(dir2, '.env.txt'), 'GEMINI_API_KEY=x');
  const info2 = loadEnv(dir2);
  assert.equal(info2.exists, false);
  assert.deepEqual(info2.nearby, ['.env.txt']);
  assert.ok(info.exists);
  delete process.env.ZZ_TEST_KEY;
});
