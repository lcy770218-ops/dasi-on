'use strict';
/*
 * 인증번호 문자 발송.
 *  - SMS_WEBHOOK_URL 이 있으면 그 주소로 {to, text} 를 POST 한다.
 *    (솔라피·NHN Cloud·알리고 등 문자 업체 API 앞에 얇은 중계 함수를 두고 연결하는 방식)
 *  - 없으면 개발 모드: 서버 로그에 찍고, 화면에도 보여 준다. 운영(NODE_ENV=production)에서는 발송을 거부한다.
 */
function createSms({ webhookUrl, webhookToken, production, log = console.log, fetchImpl = fetch }) {
  if (webhookUrl) {
    return {
      mode: 'webhook',
      async send(to, text) {
        const res = await fetchImpl(webhookUrl, {
          method: 'POST',
          headers: Object.assign({ 'content-type': 'application/json' }, webhookToken ? { authorization: 'Bearer ' + webhookToken } : {}),
          body: JSON.stringify({ to, text }),
          signal: AbortSignal.timeout(10000)
        });
        if (!res.ok) throw new Error('문자 발송 실패 HTTP ' + res.status);
        return {};
      }
    };
  }
  if (production) return { mode: 'off', async send() { const e = new Error('SMS_NOT_CONFIGURED'); e.code = 'SMS_NOT_CONFIGURED'; throw e; } };
  return { mode: 'dev', async send(to, text) { log(`[개발 모드 문자] ${to.slice(0, 3)}-****-${to.slice(-4)}: ${text}`); return { dev: true }; } };
}
module.exports = { createSms };
