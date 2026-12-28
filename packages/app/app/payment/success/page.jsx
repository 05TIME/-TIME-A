'use client';
import { useEffect, useState } from 'react';

export default function PaymentSuccess() {
  const [status, setStatus] = useState('Payment received. TIMEŒ is confirming the transaction.');
  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get('reference');
    if (reference) setStatus(`Payment reference ${reference} received. Confirmation is handled by Paystack webhook verification.`);
  }, []);
  const homeHref = `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/`;
  return <main style={{padding:40,fontFamily:'system-ui',maxWidth:720,margin:'0 auto',color:'#eef2f7'}}><h1>TIMEŒ Payment</h1><p style={{opacity:.8,margin:'12px 0 20px'}}>{status}</p><a href={homeHref} style={{color:'#f4f6f8'}}>Return to TIMEŒ</a></main>;
}
