export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { phone, amount } = req.body || {};
    if (!phone || !amount) return res.status(400).json({ error: 'Phone and amount required' });

    let phoneNumber = String(phone).replace(/\D/g, '');
    if (phoneNumber.startsWith('0')) phoneNumber = '254' + phoneNumber.slice(1);
    if (!/^254\d{9}$/.test(phoneNumber)) {
      return res.status(400).json({ error: 'Phone must be 07... You sent: ' + phone });
    }

    const amt = Math.round(Number(amount));
    if (!amt || amt < 1) return res.status(400).json({ error: 'Amount must be at least 1' });

    const reference = 'MW' + Date.now().toString().slice(-10);

    const payload = {
      phoneNumber, phone: phoneNumber,
      amount: amt,
      reference, accountReference: reference,
      description: 'MaliWaves', transactionDesc: 'MaliWaves',
      callbackUrl: 'https://maliwaves-8.vercel.app/api/callback'
    };

    const response = await fetch('https://api.gravitypayapp.com/api/v1/stk/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GRAVITYPAY_SECRET_KEY}`,
        'x-api-key': process.env.GRAVITYPAY_PUBLIC_KEY
      },
      body: JSON.stringify(payload)
    });

    const text = await response.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }

    if (!response.ok) {
      return res.status(400).json({
        error: 'GravityPay said: ' + JSON.stringify(data).slice(0, 800),
        details: data,
        sent: payload
      });
    }

    const checkoutRequestId = data.checkoutRequestId || data.CheckoutRequestID || data.data?.checkoutRequestId || data.data?.CheckoutRequestID || data.transactionId || data.id || reference;
    return res.status(200).json({ success: true, reference, checkoutRequestId, data });
  } catch (e) {
    return res.status(500).json({ error: 'Server error: ' + e.message });
  }
}
