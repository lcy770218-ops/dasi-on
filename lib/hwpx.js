'use strict';
/*
 * 한글 hwpx 첨부에서 글자만 꺼낸다 (외부 패키지 없음).
 * hwpx 는 ZIP 파일이고, 본문은 Contents/section0.xml, section1.xml … 안의 <hp:t> 요소에 있다.
 * 예전 형식 .hwp(바이너리)는 여기서 읽지 않는다 → 원문 링크로 안내.
 */
const zlib = require('node:zlib');

function readZip(buf) {
  // 끝에서 '중앙 디렉터리 끝' 표시(0x06054b50)를 찾는다
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('ZIP 형식이 아닙니다 (hwp 예전 형식일 수 있음)');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = new Map();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');
    files.set(name, { method, csize, local });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return {
    names: [...files.keys()],
    read(name) {
      const f = files.get(name); if (!f) return null;
      const start = f.local + 30 + buf.readUInt16LE(f.local + 26) + buf.readUInt16LE(f.local + 28);
      const data = buf.slice(start, start + f.csize);
      return f.method === 0 ? data : f.method === 8 ? zlib.inflateRawSync(data) : null;
    }
  };
}

function decodeEntities(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
}

/** hwpx 파일 내용(Buffer) → 본문 글자 */
function hwpxText(buf) {
  const zip = readZip(buf);
  const sections = zip.names.filter(n => /^Contents\/section\d+\.xml$/i.test(n)).sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
  if (!sections.length) throw new Error('hwpx 본문(section)을 찾지 못했습니다');
  const out = [];
  for (const name of sections) {
    const xml = zip.read(name).toString('utf8');
    // 문단(<hp:p>)마다 한 줄, 문단 안의 <hp:t> 글자를 잇는다. 표 칸도 문단이라 한 줄씩 나온다
    for (const para of xml.match(/<hp:p[\s>][\s\S]*?<\/hp:p>/g) || []) {
      const line = [...para.matchAll(/<hp:t(?:\s[^>]*)?>([\s\S]*?)<\/hp:t>/g)].map(m => decodeEntities(m[1].replace(/<[^>]+>/g, ''))).join('');
      if (line.trim()) out.push(line.trim());
    }
  }
  return out.join('\n');
}

module.exports = { hwpxText, readZip };
