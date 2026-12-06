export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const id = req.query.id || req.query.checkoutRequestId || req.body?.checkoutRequestId || req.body?.id;
    if (!id) return res.status(400).json({ success: false, error: 'Missing id' });

    // Also check memory, just in case same instance
    globalThis.__payments = globalThis.__payments || {};
    const saved = globalThis.__payments[id];
    if (saved && (saved.status === 'success' || saved.status === 'failed')) {
      return res.status(200).json({ success: true, status: saved.status, resultCode: saved.resultCode, data: saved.full });
    }

    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.GRAVITYPAY_SECRET_KEY}`,
      'x-api-key': process.env.GRAVITYPAY_PUBLIC_KEY
    };

    const tries = [
      { url: 'https://api.gravitypayapp.com/api/v1/stk/status', body: { checkoutRequestId: id } },
      { url: 'https://api.gravitypayapp.com/api/v1/stk/query', body: { checkoutRequestId: id } },
      { url: 'https://api.gravitypayapp.com/api/v1/transaction/status', body: { checkoutRequestId: id } },
      { url: 'https://api.gravitypayapp.com/api/v1/stk/verify', body: { checkoutRequestId: id } },
    ];

    for (let t of tries) {
      try {
        const r = await fetch(t.url, { method: 'POST', headers, body: JSON.stringify(t.body) });
        const d = await r.json().catch(() => ({}));
        console.log('GravityPay status response from', t.url, JSON.stringify(d).slice(0, 500));
        if (r.status === 404) continue;

        const resultCode = d.data?.resultCode ?? d.data?.ResultCode ?? d.resultCode ?? d.ResultCode;
        const rawStatus = (d.data?.status ?? d.status ?? d.data?.Status ?? '').toString().toLowerCase();

        if (rawStatus === 'success' || rawStatus === 'completed' || rawStatus === 'paid' || resultCode === 0 || resultCode === '0') {
          return res.status(200).json({ success: true, status: 'success', resultCode: 0, data: d.data || d });
        }
        if (rawStatus === 'failed' || rawStatus === 'cancelled' || rawStatus === 'canceled' || rawStatus === 'timeout' || rawStatus === 'expired' || resultCode === 1 || resultCode === '1') {
          return res.status(200).json({ success: true, status: 'failed', resultCode, data: d.data || d });
        }
        // if pending, DON'T return yet, try next endpoint
      } catch (e) { continue; }
    }
    return res.status(200).json({ success: true, status: 'pending', data: { status: 'pending', checkoutRequestId: id } });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ success: false, error: e.message });
  }
}
