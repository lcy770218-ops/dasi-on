'use strict';
/*
 * 저장 장소 두 가지. 둘 다 read(name) / write(name, value) 만 가진다.
 *  - fileStorage: 서버 폴더(data/)에 JSON 파일로 저장. 노트북·디스크가 있는 서버용.
 *  - supabaseStorage: Supabase(무료 PostgreSQL)의 표 하나에 저장. 재시작하면 파일이 지워지는
 *    Render 무료 서버에서도 가입 정보가 남도록. 외부 패키지 없이 REST(fetch)로만 쓴다.
 *    표 만들기 SQL 은 README 참고.
 */
const fs = require('node:fs');
const path = require('node:path');

function fileStorage(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const f = name => path.join(dir, name + '.json');
  return {
    kind: 'file',
    async read(name) { try { return JSON.parse(fs.readFileSync(f(name), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw new Error(`${name}.json 을 읽지 못했습니다: ${e.message}`); } },
    async write(name, value) { const tmp = f(name) + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(value), { mode: 0o600 }); fs.renameSync(tmp, f(name)); }
  };
}

function supabaseStorage({ url, key, table = 'dasion_kv', fetchImpl = fetch }) {
  const base = url.replace(/\/+$/, '') + '/rest/v1/' + encodeURIComponent(table);
  const headers = { apikey: key, authorization: 'Bearer ' + key, 'content-type': 'application/json' };
  async function req(u, init) {
    const res = await fetchImpl(u, Object.assign({ signal: AbortSignal.timeout(15000) }, init, { headers: Object.assign({}, headers, init && init.headers) }));
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Supabase 오류 HTTP ${res.status} ${body.slice(0, 200)}`);
    }
    return res;
  }
  return {
    kind: 'supabase',
    async read(name) {
      const res = await req(`${base}?key=eq.${encodeURIComponent(name)}&select=value`, { method: 'GET' });
      const rows = await res.json();
      return rows.length ? rows[0].value : null;
    },
    async write(name, value) {
      await req(base, { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key: name, value, updated_at: new Date().toISOString() }) });
    }
  };
}

function memoryStorage() {
  const m = new Map();
  return { kind: 'memory', async read(n) { return m.has(n) ? JSON.parse(m.get(n)) : null; }, async write(n, v) { m.set(n, JSON.stringify(v)); } };
}

module.exports = { fileStorage, supabaseStorage, memoryStorage };
