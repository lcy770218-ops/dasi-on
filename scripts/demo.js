'use strict';
/*
 * 스마트폰 시연:  npm run demo
 * 1) 이 노트북에서 앱 서버를 켜고
 * 2) Cloudflare 무료 임시 터널(가입 불필요)로 https://○○○.trycloudflare.com 주소를 만든다.
 * 휴대폰 브라우저는 https 주소에서만 마이크(음성 입력)를 열어 주기 때문에 이 주소로 시연한다.
 * 노트북을 끄거나 이 창을 닫으면 주소도 사라진다. 다시 켜면 주소가 바뀐다.
 */
const { spawn } = require('node:child_process');
const path = require('node:path');
const root = path.join(__dirname, '..');
require('../lib/env').loadEnv(root);
const port = Number(process.env.PORT || 8080);

const server = spawn(process.execPath, [path.join(root, 'server.js')], { cwd: root, stdio: 'inherit', env: process.env });
const bin = process.env.CLOUDFLARED || 'cloudflared';
let tunnel, tries = 0;
// 첫 시도는 기본(QUIC), 실패하면 학교·회사 와이파이에서 막히기 쉬운 QUIC 대신 http2 로 한 번 더
function openTunnel() {
  const extra = tries++ === 0 ? [] : ['--protocol', 'http2'];
  const tail = [];
  let shown = false;
  tunnel = spawn(bin, ['tunnel', '--no-autoupdate', ...extra, '--url', `http://localhost:${port}`], { cwd: root });
  const watch = buf => {
    const s = String(buf);
    for (const line of s.split(/\r?\n/)) if (line.trim()) { tail.push(line); if (tail.length > 15) tail.shift(); }
    const m = s.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (m && !shown) {
      shown = true;
      console.log('\n' + '='.repeat(64));
      console.log('  휴대폰에서 이 주소를 여세요 (카카오톡 "나와의 채팅"으로 보내면 편해요)');
      console.log('\n    ' + m[0] + '\n');
      console.log('  관리 화면: ' + m[0] + '/admin.html');
      console.log('  안드로이드 = 크롬, 아이폰 = 사파리. 처음 마이크를 누르면 "허용"을 눌러 주세요.');
      console.log('  주소가 바로 안 열리면 30초쯤 뒤 다시 열어 보세요. 끝낼 때는 Ctrl+C');
      console.log('='.repeat(64) + '\n');
    }
  };
  tunnel.stdout.on('data', watch); tunnel.stderr.on('data', watch);
  tunnel.on('error', e => {
    if (e.code !== 'ENOENT') { console.error('터널을 열지 못했습니다: ' + e.message); return; }
    console.log('\n[cloudflared 가 설치되어 있지 않습니다] 한 번만 설치하면 됩니다 (무료, 가입 불필요)');
    console.log('  윈도우:  명령 프롬프트에서  winget install --id Cloudflare.cloudflared  → 창을 닫고 새로 열어 npm run demo');
    console.log('  맥:      brew install cloudflared');
    console.log(`지금은 서버만 켜져 있습니다: http://localhost:${port} (같은 와이파이 휴대폰은 화면만 되고 음성 입력은 안 됨)\n`);
  });
  tunnel.on('exit', code => {
    if (!code || stopping) return;
    console.log(`\n터널이 닫혔습니다 (코드 ${code}). cloudflared 가 남긴 마지막 기록:`);
    tail.forEach(l => console.log('  | ' + l));
    if (tries < 2) { console.log('→ 다른 방식(http2)으로 한 번 더 열어 봅니다…\n'); setTimeout(openTunnel, 1000); }
    else console.log('\n위 기록(| 로 시작하는 줄)을 캡처해서 보내 주세요. 서버는 계속 켜져 있습니다: http://localhost:' + port);
  });
}
let stopping = false;
setTimeout(openTunnel, 1500);

const stop = () => { stopping = true; try { tunnel && tunnel.kill(); } catch {} try { server.kill(); } catch {} process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
server.on('exit', code => { console.log('서버가 멈췄습니다' + (code ? ` (코드 ${code})` : '')); try { tunnel && tunnel.kill(); } catch {} process.exit(code || 0); });
