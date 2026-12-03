'use strict';
/*
 * 공고문 PDF 에서 글자 꺼내기.
 * 양산시니어클럽 등은 공고 본문을 그림으로 올리고 내용은 PDF 첨부에만 둔다 (2026-12-03 확인).
 * 이 PDF 들은 한글 프로그램에서 'PDF로 저장'한 글자 PDF 라 그대로 읽힌다.
 * 읽기는 unpdf(Mozilla PDF.js 를 묶은 패키지, 추가 의존성 없음)로 한다. 직접 만든 해석기보다
 * 한글 글꼴(CID·ToUnicode)·압축·조금 깨진 파일까지 훨씬 정확하다.
 * 스캔한 그림 PDF 는 글자가 없어 빈 문자열이 나온다 → 원문 링크로 안내 (그림 글자 인식 OCR 은 하지 않음).
 */
let lib = null;
async function load() { if (!lib) lib = await import('unpdf'); return lib; }

/** PDF Buffer → 글자 (앞쪽 maxPages 쪽만. 공고의 핵심은 1~2쪽, 뒤는 사업 목록 별첨) */
async function pdfText(buf, { maxPages = 4 } = {}) {
  const { getDocumentProxy } = await load();
  const doc = await getDocumentProxy(new Uint8Array(buf));
  try {
    const out = [];
    for (let i = 1; i <= Math.min(doc.numPages, maxPages); i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      // 같은 줄(y 좌표)끼리 모아 줄바꿈을 살린다 → "3. 보수 및 근무시간 : …" 같은 항목을 줄 단위로 읽을 수 있게
      let line = '', lastY = null;
      for (const it of tc.items) {
        if (!('str' in it)) continue;
        const y = Math.round(it.transform[5]);
        if (lastY !== null && Math.abs(y - lastY) > 2) { out.push(line.trim()); line = ''; }
        line += it.str + (it.hasEOL ? '\n' : '');
        lastY = y;
      }
      if (line.trim()) out.push(line.trim());
    }
    return out.join('\n').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
  } finally { try { await doc.destroy(); } catch {} }
}

const isPdf = buf => buf && buf.length > 4 && buf.slice(0, 5).toString('latin1') === '%PDF-';

module.exports = { pdfText, isPdf };
