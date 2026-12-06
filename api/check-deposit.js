export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const id = req.query.id || req.query.checkoutRequestId || req.body?.checkoutRequestId || req.body?.id;
    if (!id) return res.status(400).json({ success: false, error: 'Missing id' });

    // 1. FIRST check webhook store - this is the real source of truth now
    globalThis.__payments = globalThis.__payments || {};
    const saved = globalThis.__payments[id];
    if (saved) {
      console.log('check-deposit from webhook store:', id, saved.status);
      return res.status(200).json({ success: true, status: saved.status, resultCode: saved.resultCode, data: saved.full });
    }

    // 2. Fallback: try GravityPay status endpoints
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.GRAVITYPAY_SECRET_KEY}`,
      'x-api-key': process.env.GRAVITYPAY_PUBLIC_KEY
    };
    const tries = [
      { url: 'https://api.gravitypayapp.com/api/v1/stk/status', body: { checkoutRequestId: id, reference: id } },
      { url: 'https://api.gravitypayapp.com/api/v1/stk/query', body: { checkoutRequestId: id, reference: id } },
      { url: 'https://api.gravitypayapp.com/api/v1/transaction/status', body: { checkoutRequestId: id, reference: id } },
      { url: 'https://api.gravitypayapp.com/api/v1/stk/verify', body: { checkoutRequestId: id, reference: id } },
    ];
    for (let t of tries) {
      try {
        const r = await fetch(t.url, { method: 'POST', headers, body: JSON.stringify(t.body) });
        const d = await r.json().catch(() => ({}));
        if (r.status !== 404) {
          const raw = (d.status || d.data?.status || d.data?.resultCode !== undefined ? d.data?.resultCode : d.resultCode || '').toString().toLowerCase();
          let status = 'pending';
          let resultCode = d.data?.resultCode ?? d.resultCode;
          if (raw === 'success' || raw === 'completed' || raw === 'paid' || resultCode === 0 || resultCode === '0') status = 'success';
          else if (raw === 'failed' || raw === 'cancelled' || raw === 'canceled' || raw === 'timeout' || raw === 'expired') status = 'failed';
          else if (raw === 'pending' || raw === 'processing' || raw === 'waiting') status = 'pending';
          return res.status(200).json({ success: true, status, resultCode, data: d.data || d });
        }
      } catch (e) { continue; }
    }
    return res.status(200).json({ success: true, status: 'pending', data: { status: 'pending', checkoutRequestId: id } });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ success: false, error: e.message });
  }
}
