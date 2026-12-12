export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') return res.status(200).end();
  try {
    const body = req.body || {};
    console.log('Webhook:', JSON.stringify(body).slice(0, 1000));
    const data = body.data || body;
    const checkoutRequestId = data.checkoutRequestId || data.CheckoutRequestID || data.checkout_request_id || data.id || data.transactionId || body.checkoutRequestId;
    const reference = data.reference || data.accountReference || data.AccountReference || body.reference;
    const statusRaw = String(data.status || data.result || body.status || '').toLowerCase();
    const isSuccess = statusRaw.includes('success') || statusRaw.includes('complete') || data.ResultCode === 0 || data.resultCode === 0 || data.success === true;

    if (process.env.UPSTASH_REDIS_REST_URL && (checkoutRequestId || reference)) {
      const save = async (key, obj) => {
        const url = process.env.UPSTASH_REDIS_REST_URL + '/set/' + key + '/' + encodeURIComponent(JSON.stringify(obj));
        await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}` } });
      };
      const get = async (key) => {
        const r = await fetch(process.env.UPSTASH_REDIS_REST_URL + '/get/' + key, { headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}` } });
        const j = await r.json(); return j.result ? JSON.parse(j.result) : null;
      };
      const existing = (checkoutRequestId ? await get('pay_' + checkoutRequestId) : null) || (reference ? await get('pay_' + reference) : null) || {};
      // === FIXED - Duplicate guard: if already success, NEVER overwrite with failed/duplicate ===
      if (existing.status === 'success') {
        return res.status(200).json({ ok: true, duplicate: true, already: 'success' });
      }
      // If this callback is failed but we already have a success in the other key, ignore it
      if (!isSuccess && existing.status === 'success') {
        return res.status(200).json({ ok: true, duplicate: true });
      }
      const obj = { ...existing, status: isSuccess ? 'success' : 'failed', checkoutRequestId: checkoutRequestId || existing.checkoutRequestId, reference: reference || existing.reference, phone: existing.phone, amount: existing.amount, at: Date.now(), raw: body };
      if (obj.checkoutRequestId) await save('pay_' + obj.checkoutRequestId, obj);
      if (obj.reference) await save('pay_' + obj.reference, obj);
    }
    return res.status(200).json({ ok: true });
  } catch (e) { console.log('Callback error', e.message); return res.status(200).json({ ok: true }); }
}
