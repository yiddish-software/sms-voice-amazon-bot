const crypto = require('crypto');
const axios = require('axios');
const config = require('../config');

const { accountSid, authToken, phoneNumber, webhookSecret, baseUrl } = config.textgrid;

const authHeader = 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64');

async function sendSms(to, body) {
  const url = `${baseUrl}/Accounts/${accountSid}/Messages.json`;
  try {
    const { data } = await axios.post(url, { To: to, From: phoneNumber, Body: body }, {
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
    });
    return data;
  } catch (err) {
    const detail = err.response?.data || err.message;
    console.error('TextGrid send SMS error:', detail);
    throw new Error(`Failed to send SMS: ${JSON.stringify(detail)}`);
  }
}

function verifyWebhook(signature, url, params) {
  if (!webhookSecret) return true;

  const sortedKeys = Object.keys(params).sort();
  const data = url + sortedKeys.map((k) => k + params[k]).join('');
  const expected = crypto
    .createHmac('sha1', webhookSecret)
    .update(data)
    .digest('base64');

  const sigBuf = Buffer.from(signature || '');
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

function twimlResponse(message) {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(message)}</Message></Response>`;
}

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

module.exports = { sendSms, verifyWebhook, twimlResponse };
