export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  try {
    const id = req.query.id || req.query.checkoutRequestId || req.body?.checkoutRequestId || req.body?.id;
    if (!id) return res.status(400).json({ success: false, error: 'Missing id' });
    // 1. Check Redis first - this is where webhook saves
    if (process.env.UPSTASH_REDIS_REST_URL) {
      const r = await fetch(process.env.UPSTASH_REDIS_REST_URL + '/get/pay_' + id, { headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}` } });
      const j = await r.json().catch(() => ({}));
      if (j.result) {
        const saved = typeof j.result === 'string' ? JSON.parse(j.result) : j.result;
        if (saved.status === 'success' || saved.status === 'failed') {
          return res.status(200).json({ success: true, status: saved.status, resultCode: saved.resultCode, data: saved.full || saved });
        }
      }
    }
    return res.status(200).json({ success: true, status: 'pending', data: { status: 'pending', checkoutRequestId: id } });
  } catch (e) { return res.status(500).json({ success: false, error: e.message }); }
}
