export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { phone, amount } = req.body || {};
    if (!phone || !amount) return res.status(400).json({ error: 'Phone and amount required' });

    // Format phone to 254...
    let phoneNumber = String(phone).replace(/\s/g, '');
    if (phoneNumber.startsWith('0')) phoneNumber = '254' + phoneNumber.slice(1);
    if (phoneNumber.startsWith('+')) phoneNumber = phoneNumber.slice(1);

    // Reference must be 1-15 chars
    const reference = 'MW' + Date.now().toString().slice(-10);

    const response = await fetch('https://api.gravitypayapp.com/api/v1/stk/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GRAVITYPAY_SECRET_KEY}`,
        'x-api-key': process.env.GRAVITYPAY_PUBLIC_KEY
      },
      body: JSON.stringify({
        phoneNumber,
        amount: Number(amount),
        reference,
        description: 'MaliWaves Deposit'
      })
    });

    const data = await response.json();
    console.log('GravityPay response:', JSON.stringify(data));

    if (!response.ok) {
      return res.status(400).json({ error: data.message || data.error || 'GravityPay failed', details: data });
    }

    return res.status(200).json({ success: true, reference, data });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Server error: ' + e.message });
  }
}
