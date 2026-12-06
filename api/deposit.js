// Maliwaves - Deposit via GravityPay
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Use POST' });

  // Vercel sometimes gives body as string
  let body = req.body || {};
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }

  const { phone, amount } = body;
  if (!phone || !amount) {
    return res.status(400).json({ success: false, error: 'Phone and amount required' });
  }

  // 0712345678 -> 254712345678
  let cleanPhone = String(phone).replace(/\D/g, '');
  if (cleanPhone.startsWith('0')) cleanPhone = '254' + cleanPhone.slice(1);
  if (cleanPhone.startsWith('+')) cleanPhone = cleanPhone.slice(1);

  // 👇 PUT REAL GRAVITYPAY URL HERE - from GravityPay Docs page
  const API_URL = process.env.GRAVITYPAY_API_URL || 'https://api.gravitypayapp.com/api/v1/stk-push';

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GRAVITYPAY_SECRET_KEY}`
      },
      body: JSON.stringify({
        phone: cleanPhone,
        phone_number: cleanPhone,
        amount: Number(amount),
        reference: 'MALIWAVES-' + Date.now(),
        callback_url: `https://${req.headers.host}/api/callback`
      })
    });

    const text = await response.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }

    console.log('GravityPay:', response.status, data);

    if (!response.ok) {
      return res.status(400).json({ success: false, error: data.message || data.error || 'GravityPay failed', data });
    }

    return res.status(200).json({ success: true, message: 'STK Push sent. Enter your M-Pesa PIN.', data });
  } catch (e) {
    console.log('Deposit error:', e);
    return res.status(500).json({ success: false, error: e.message });
  }
}
