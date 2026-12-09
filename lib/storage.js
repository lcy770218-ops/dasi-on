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
  // 대시보드의 'API URL'(…supabase.co/rest/v1/)을 그대로 붙여 넣어도 되게 뒤의 /rest/v1 은 떼고 붙인다
  const base = url.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '') + '/rest/v1/' + encodeURIComponent(table);
  // 새 비밀 키(sb_secret_…)는 JWT가 아니므로 apikey 머리말에만, 예전 service_role 키(eyJ…)는 두 곳 다
  const headers = { apikey: key, 'content-type': 'application/json' };
  if (/^eyJ/.test(key)) headers.authorization = 'Bearer ' + key;
  async function req(u, init) {
    const res = await fetchImpl(u, Object.assign({ signal: AbortSignal.timeout(15000) }, init, { headers: Object.assign({}, headers, init && init.headers) }));
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      // 흔한 원인을 우리말로 덧붙인다 (Render Logs 에서 바로 알 수 있게)
      const hint = /42501|permission denied/i.test(body) ? ' → 표 권한이 없어요. README의 SQL 중 grant 줄을 SQL Editor에서 실행해 주세요.'
        : /PGRST205|PGRST106|could not find the table|schema/i.test(body) || res.status === 404 ? ' → 표(dasion_kv)를 못 찾았어요. SQL Editor에서 README의 SQL을 실행했는지, Data API가 켜져 있는지 확인해 주세요.'
        : res.status === 401 || /invalid api key|jwt/i.test(body) ? ' → 키가 맞지 않아요. SUPABASE_SERVICE_KEY 에 secret 키(sb_secret_…) 전체를 넣었는지 확인해 주세요.' : '';
      throw new Error(`Supabase 오류 HTTP ${res.status} ${body.slice(0, 200)}${hint}`);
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
