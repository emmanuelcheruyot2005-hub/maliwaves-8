export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const { id } = req.query;
  if (!id) return res.status(400).json({ error: 'Missing id' });
  try {
    const response = await fetch(`https://api.gravitypayapp.com/api/v1/stk/status/${id}`, {
      headers: {
        'Authorization': `Bearer ${process.env.GRAVITYPAY_SECRET_KEY}`,
        'x-api-key': process.env.GRAVITYPAY_PUBLIC_KEY
      }
    });
    const data = await response.json();
    return res.status(200).json(data);
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
