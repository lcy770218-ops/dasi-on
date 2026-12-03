'use strict';
/* 공고 첨부(hwpx·pdf) 중 '공고문'을 골라 글자를 꺼낸다. 양산시청(hwpx)·양산시니어클럽(pdf) 등 게시판 수집기가 같이 쓴다. */
const { hwpxText } = require('./hwpx');
const { pdfText, isPdf } = require('./pdf');

const FORM = /지원서|신청서|동의서|서식|양식|이력서|자기소개|확인서|명세서/;
const kindOf = a => { const s = `${a.name || ''} ${a.url || ''}`; return /\.hwpx\b/i.test(s) ? 'hwpx' : /\.pdf\b/i.test(s) ? 'pdf' : ''; };

/** 읽을 수 있는 첨부 중 공고문다운 것 하나 (공고·모집 이름 우선, 지원서·동의서 같은 양식은 뒤로, 같으면 hwpx 먼저) */
function pickNotice(attachments) {
  const score = a => (/공고|모집|안내/.test(a.name || '') ? 4 : 0) - (FORM.test(a.name || '') ? 8 : 0) + (kindOf(a) === 'hwpx' ? 1 : 0);
  return (attachments || []).filter(kindOf).sort((a, b) => score(b) - score(a))[0] || null;
}

/** 받은 파일 → 글자. 확장자보다 파일 내용(앞 글자)을 믿는다 */
async function attachText(buf) {
  if (isPdf(buf)) return pdfText(buf);
  if (buf.length > 2 && buf[0] === 0x50 && buf[1] === 0x4b) return hwpxText(buf); // 'PK' = ZIP = hwpx
  throw new Error('hwpx·pdf 형식이 아닙니다');
}

module.exports = { pickNotice, attachText, kindOf };
