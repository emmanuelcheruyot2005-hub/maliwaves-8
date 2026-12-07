export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  try {
    const q = req.query || {};
    const b = req.body || {};
    const id = q.checkoutRequestId || q.id || q.reference || b.checkoutRequestId || b.id || b.reference;
    if (!id) return res.status(400).json({ status: 'pending' });
    if (!process.env.UPSTASH_REDIS_REST_URL) return res.status(200).json({ status: 'pending' });
    const r = await fetch(process.env.UPSTASH_REDIS_REST_URL + '/get/pay_' + id, { headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}` } });
    const j = await r.json();
    if (!j.result) return res.status(200).json({ status: 'pending' });
    const obj = JSON.parse(j.result);
    return res.status(200).json({ status: obj.status, amount: obj.amount, reference: obj.reference, checkoutRequestId: obj.checkoutRequestId });
  } catch (e) { return res.status(200).json({ status: 'pending' }); }
}
