// Maliwaves Backend - Deposit via GravityPay
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  const { phone, amount } = req.body || {};

  if (!phone || !amount) {
    return res.status(400).json({ success: false, error: 'Phone and amount required' });
  }

  // Clean phone: 0712345678 -> 254712345678
  let cleanPhone = phone.replace(/\D/g, '');
  if (cleanPhone.startsWith('0')) cleanPhone = '254' + cleanPhone.slice(1);
  if (cleanPhone.startsWith('+')) cleanPhone = cleanPhone.slice(1);

  try {
    const response = await fetch(process.env.GRAVITYPAY_API_URL || 'https://api.gravitypay.com/v1/stk-push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GRAVITYPAY_SECRET_KEY}`
      },
      body: JSON.stringify({
        phone: cleanPhone,
        amount: Number(amount),
        reference: 'MALIWAVES-' + Date.now(),
        callback_url: `https://${req.headers.host}/api/callback`
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(400).json({ success: false, error: data.message || 'GravityPay failed' });
    }

    return res.status(200).json({ success: true, message: 'STK Push sent. Enter your M-Pesa PIN.', data });
  } catch (e) {
    return res.status(500).json({ success: false, error: e.message });
  }
}
