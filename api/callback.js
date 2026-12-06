// Receives GravityPay webhook when user pays
// Stores status in memory so check-deposit can read it

globalThis.__payments = globalThis.__payments || {};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    console.log('GravityPay webhook:', JSON.stringify(req.body));

    const body = req.body || {};
    const data = body.data || body;

    const id = data.checkoutRequestId || data.CheckoutRequestID || data.checkout_request_id || data.reference || data.Reference || data.transactionId || data.id || body.checkoutRequestId || body.reference;

    const raw = (data.status || data.Status || data.result || body.status || '').toString().toLowerCase();
    const resultCode = data.resultCode ?? data.ResultCode ?? data.result_code;

    let status = 'pending';
    if (raw === 'success' || raw === 'completed' || raw === 'paid' || raw === 'successful' || resultCode === 0 || resultCode === '0') status = 'success';
    else if (raw === 'failed' || raw === 'cancelled' || raw === 'canceled' || raw === 'timeout' || raw === 'expired') status = 'failed';

    if (id) {
      globalThis.__payments[id] = { status, raw, resultCode, at: Date.now(), full: body };
      if (data.reference && data.reference !== id) globalThis.__payments[data.reference] = globalThis.__payments[id];
      console.log('Saved payment:', id, status);
    }

    return res.status(200).json({ success: true, received: true });
  } catch (e) {
    console.error(e);
    return res.status(200).json({ success: true, received: true });
  }
}
