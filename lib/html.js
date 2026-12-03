'use strict';
/* HTML 에서 필요한 부분만 꺼내는 작은 도구들 (외부 패키지 없이 정규식 + 태그 짝 맞추기) */

function decodeEntities(s) {
  return String(s).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&middot;/g, '·').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
}

/** 태그를 지우고 줄바꿈을 살린 글자 */
function textOf(html) {
  return decodeEntities(String(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|h\d|table)>/gi, '\n').replace(/<\/t[dh]>/gi, ' ')
    .replace(/<[^>]+>/g, ''))
    .replace(/[ \t ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** class 이름이 들어간 첫 요소의 안쪽 HTML (같은 이름 태그의 열고 닫기 짝을 맞춘다) */
function innerByClass(html, cls, tag = 'div') {
  const re = new RegExp(`<${tag}\\b[^>]*class\\s*=\\s*["'][^"']*\\b${cls}\\b[^"']*["'][^>]*>`, 'i');
  const m = re.exec(html); if (!m) return null;
  let depth = 1, i = m.index + m[0].length;
  const tagRe = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi'); tagRe.lastIndex = i;
  let t;
  while ((t = tagRe.exec(html))) {
    depth += t[1] ? -1 : 1;
    if (depth === 0) return html.slice(i, t.index);
  }
  return html.slice(i);
}

/** 속성 값 */
function attr(tagHtml, name) {
  const m = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tagHtml);
  return m ? decodeEntities(m[2] != null ? m[2] : m[3]) : '';
}

module.exports = { textOf, innerByClass, attr, decodeEntities };
