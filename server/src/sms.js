/**
 * OTP delivery through sms.ir "verify" templates (https://sms.ir/rest-api/).
 *
 * Env:
 *   SMS_API_KEY      sms.ir x-api-key (developer section of the panel)
 *   SMS_TEMPLATE_ID  id of the approved OTP template
 *   SMS_PARAM_NAME   placeholder in the template text without the #s (default CODE for #CODE#)
 *   OTP_DEV_MODE     "true" = the code is also returned to the login form (never in production)
 *
 * When SMS_API_KEY/SMS_TEMPLATE_ID are empty and OTP_DEV_MODE is on, the code is only logged.
 */
const SMS_URL = 'https://api.sms.ir/v1/send/verify';

export class SmsError extends Error {}

export const smsConfigured = () => Boolean(process.env.SMS_API_KEY && process.env.SMS_TEMPLATE_ID);

/** 09123456789 → 9123456789 (sms.ir wants the bare 10-digit number). */
const toSmsIr = phone => String(phone).replace(/\D/g, '').replace(/^(0098|98|0)/, '');

export async function sendOtpSms(phone, code) {
  if (!smsConfigured()) {
    if (process.env.OTP_DEV_MODE !== 'false') { console.log(`[otp] ${phone} → ${code}`); return; }
    throw new SmsError('SMS_API_KEY / SMS_TEMPLATE_ID are not set');
  }
  let res;
  try {
    res = await fetch(SMS_URL, {
      method: 'POST',
      headers: { 'x-api-key': process.env.SMS_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        mobile: toSmsIr(phone),
        templateId: Number(process.env.SMS_TEMPLATE_ID),
        parameters: [{ name: process.env.SMS_PARAM_NAME || 'CODE', value: code }],
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    throw new SmsError(`network: ${e.message}`);
  }
  const data = await res.json().catch(() => null);
  // sms.ir answers {status: 1, message, data: {messageId, cost}} on success; any other status is a failure.
  if (!res.ok || data?.status !== 1) throw new SmsError(`sms.ir http ${res.status} status ${data?.status}: ${data?.message || ''}`);
  return data.data;
}
