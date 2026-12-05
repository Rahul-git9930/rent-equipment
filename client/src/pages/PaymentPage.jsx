import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../lib/api.js';

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Razorpay Checkout could not be loaded.'));
    document.body.appendChild(script);
  });
}

export default function PaymentPage() {
  const { bookingId } = useParams();
  const [state, setState] = useState({ loading: true, error: '', payment: null, busy: false, success: '' });
  async function load() { try { const { data } = await api.get(`/payments/booking/${bookingId}`); setState({ loading: false, error: '', payment: data.payment, busy: false, success: '' }); } catch (error) { setState({ loading: false, error: error.response?.data?.message || 'Unable to load payment.', payment: null, busy: false, success: '' }); } }
  useEffect(() => { load(); }, [bookingId]);
  async function pay() {
    setState({ ...state, busy: true, error: '' });
    try {
      const { data } = await api.post(`/payments/orders/${bookingId}`);
      if (data.payment?.status === 'paid') return setState({ ...state, payment: data.payment, busy: false, success: 'Payment is already confirmed.' });
      await loadRazorpay();
      const checkout = new window.Razorpay({ key: data.keyId, amount: data.order.amount, currency: data.order.currency, name: 'Krushihub', description: 'Equipment rental payment', order_id: data.order.id, handler: async (result) => { try { await api.post('/payments/verify', { razorpayOrderId: result.razorpay_order_id, razorpayPaymentId: result.razorpay_payment_id, razorpaySignature: result.razorpay_signature }); setState({ loading: false, error: '', payment: { status: 'paid' }, busy: false, success: 'Payment verified successfully.' }); } catch (error) { setState({ ...state, busy: false, error: error.response?.data?.message || 'Payment verification failed.', success: '' }); } } });
      checkout.on('payment.failed', (response) => setState({ ...state, busy: false, error: response.error?.description || 'Payment failed.', success: '' }));
      checkout.open();
    } catch (error) { setState({ ...state, busy: false, error: error.response?.data?.message || error.message || 'Unable to start payment.', success: '' }); }
  }
  if (state.loading) return <main className="loading-shell">Loading payment...</main>;
  return <main className="payment-shell"><Link className="back-link" to="/bookings">Back to bookings</Link><section className="payment-card"><p className="eyebrow">Krushihub / Payment</p><h1>Complete rental payment.</h1><p className="lede">Payment is processed securely by Razorpay. Krushihub verifies the gateway signature before confirming the booking.</p>{state.error && <p className="form-message form-error">{state.error}</p>}{state.success && <p className="form-message form-success">{state.success}</p>}{state.payment?.status === 'paid' ? <div className="paid-state"><strong>Payment confirmed</strong><p>Your booking can proceed to confirmation and handover.</p></div> : <button className="primary-button" onClick={pay} disabled={state.busy}>{state.busy ? 'Opening checkout...' : 'Pay securely with Razorpay'}</button>}</section></main>;
}
