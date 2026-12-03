import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useShop } from '../context/ShopContext';
import { createOrder, getCities, UAE_REGIONS } from '../api';
import { STORE, formatPrice } from '../config';

const DEFAULT_SHIPPING = 25;

export default function Checkout() {
  const { cart, subtotal, clearCart, coupon, user, settings } = useShop();
  const [cities, setCities] = useState([]);
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    city: UAE_REGIONS[0],
    address: '',
    payment: 'card',
    notes: '',
  });
  const [order, setOrder] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getCities()
      .then((list) => {
        if (Array.isArray(list) && list.length) {
          setCities(list);
          setForm((f) => (list.some((c) => c.name === f.city) ? f : { ...f, city: list[0].name }));
        }
      })
      .catch(() => {});
  }, []);

  const selectedCity = cities.find((c) => c.name === form.city);
  const discount = coupon?.valid ? Number(coupon.discount || 0) : 0;
  const discounted = Math.max(0, subtotal - discount);
  const freeOver = selectedCity?.freeOver ?? settings?.freeShippingOver ?? STORE.freeShippingOver;
  const rate = selectedCity?.rate ?? DEFAULT_SHIPPING;
  const shipping = discounted >= freeOver ? 0 : rate;
  const total = discounted + shipping;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      const res = await createOrder({
        customer: form,
        items: cart,
        couponCode: coupon?.code || undefined,
        subtotal,
        shipping,
        total,
      });
      clearCart();
      if (res.paymentUrl) {
        window.location.href = res.paymentUrl;
        return;
      }
      setOrder(res);
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء إرسال الطلب');
    } finally {
      setSending(false);
    }
  };

  if (order)
    return (
      <div className="page container narrow center">
        <h1 className="page-title">شكراً لطلبك</h1>
        <p>رقم الطلب: <b>{order.id}</b></p>
        <p className="muted">الإجمالي: {formatPrice(order.total ?? total)} · سيتم التواصل معك عبر الواتساب لتأكيد الطلب.</p>
        <Link to="/" className="btn">العودة للرئيسية</Link>
      </div>
    );

  if (!cart.length)
    return (
      <div className="page container narrow center">
        <p>سلتك فارغة.</p>
        <Link to="/collections/abayas" className="btn">تسوقي الآن</Link>
      </div>
    );

  const cityNames = cities.length ? cities.map((c) => c.name) : UAE_REGIONS;

  return (
    <div className="page container">
      <h1 className="page-title">إتمام الطلب</h1>
      <form className="checkout" onSubmit={submit}>
        <div className="checkout-form">
          <h3>بيانات التواصل والتوصيل</h3>
          <div className="form-grid">
            <label>الاسم الكامل<input required value={form.name} onChange={set('name')} /></label>
            <label>رقم الجوال<input required type="tel" placeholder="05xxxxxxxx" value={form.phone} onChange={set('phone')} /></label>
            <label className="full">البريد الإلكتروني<input type="email" value={form.email} onChange={set('email')} /></label>
            <label>الإمارة / المنطقة
              <select value={form.city} onChange={set('city')}>
                {cityNames.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label>العنوان (الحي، الشارع)<input required value={form.address} onChange={set('address')} /></label>
            <label className="full">ملاحظات<textarea rows="3" value={form.notes} onChange={set('notes')} /></label>
          </div>
          <h3>طريقة الدفع</h3>
          <div className="pay-options">
            {[['card', 'بطاقة مدى / فيزا / ماستركارد'], ['apple', 'Apple Pay'], ['tabby', 'تابي — قسّميها على 4'], ['cod', 'الدفع عند الاستلام']].map(([v, l]) => (
              <label key={v} className={form.payment === v ? 'active' : ''}>
                <input type="radio" name="payment" value={v} checked={form.payment === v} onChange={set('payment')} /> {l}
              </label>
            ))}
          </div>
        </div>
        <aside className="summary">
          <h3>طلبك</h3>
          {cart.map((i) => (
            <div key={i.key} className="row-between small">
              <span>{i.name} × {i.qty}<br /><span className="muted">{i.color.name} / {i.size}</span></span>
              <b>{formatPrice(i.price * i.qty)}</b>
            </div>
          ))}
          <hr />
          <div className="row-between"><span>المجموع الفرعي</span><b>{formatPrice(subtotal)}</b></div>
          {discount > 0 && <div className="row-between"><span>الخصم ({coupon.code})</span><b>-{formatPrice(discount)}</b></div>}
          <div className="row-between"><span>الشحن</span><b>{shipping ? formatPrice(shipping) : 'مجاني'}</b></div>
          <div className="row-between total"><span>الإجمالي</span><b>{formatPrice(total)}</b></div>
          {error && <p className="error small">{error}</p>}
          <button className="btn btn-block" disabled={sending}>{sending ? 'جاري الإرسال...' : 'تأكيد الطلب'}</button>
        </aside>
      </form>
    </div>
  );
}
