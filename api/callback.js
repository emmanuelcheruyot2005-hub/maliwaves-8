export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  try {
    const body = req.body || {};
    const data = body.data || body;
    console.log('Webhook:', JSON.stringify(body).slice(0, 1000));
    const id = data.checkoutRequestId || data.CheckoutRequestID || data.checkout_request_id || data.checkoutRequestID || data.reference || data.Reference || data.merchantReference || data.MerchantReference || data.transactionId || data.id || body.checkoutRequestId || body.reference;
    const raw = (data.status || data.Status || data.result || body.status || '').toString().toLowerCase();
    const resultCode = data.resultCode ?? data.ResultCode ?? data.result_code;
    let status = 'pending';
    if (raw === 'success' || raw === 'completed' || raw === 'paid' || raw === 'successful' || resultCode === 0 || resultCode === '0') status = 'success';
    else if (raw === 'failed' || raw === 'cancelled' || raw === 'canceled' || raw === 'timeout' || raw === 'expired') status = 'failed';
    // Also check nested GravityPay format
    if (data.amount && data.mpesaReceiptNumber) status = 'success';
    if (id && process.env.UPSTASH_REDIS_REST_URL) {
      const save = async (key) => {
        await fetch(process.env.UPSTASH_REDIS_REST_URL + '/set/pay_' + key, {
          method: 'POST', headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, raw, resultCode, at: Date.now(), full: body })
        });
      };
      await save(id);
      if (data.reference) await save(data.reference);
      if (data.merchantReference) await save(data.merchantReference);
      if (data.CheckoutRequestID) await save(data.CheckoutRequestID);
    }
    return res.status(200).json({ success: true, received: true });
  } catch (e) { return res.status(200).json({ success: true, received: true }); }
}
