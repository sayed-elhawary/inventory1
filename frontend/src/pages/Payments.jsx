import { useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { formatMoney } from '../utils/date';
import {
  Wallet,
  Users,
  Truck,
  Search,
  Banknote,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';

const Payments = () => {
  const [partyType, setPartyType] = useState('client'); // client | supplier
  const [clients, setClients] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [onlyDebts, setOnlyDebts] = useState(true);

  const [selectedId, setSelectedId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [submitting, setSubmitting] = useState(false);

  const [recent, setRecent] = useState([]);
  const [loadingRecent, setLoadingRecent] = useState(false);

  const loadParties = async () => {
    setLoading(true);
    try {
      const [c, s] = await Promise.all([api.get('/clients'), api.get('/suppliers')]);
      setClients(Array.isArray(c.data) ? c.data : []);
      setSuppliers(Array.isArray(s.data) ? s.data : []);
    } catch {
      toast.error('فشل تحميل العملاء/الموردين');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadParties();
  }, []);

  useEffect(() => {
    setSelectedId('');
    setAmount('');
    setNote('');
    setPaymentMethod('cash');
    setRecent([]);
  }, [partyType]);

  const list = partyType === 'client' ? clients : suppliers;

  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    return list
      .filter((p) => {
        if (onlyDebts && !(Number(p.currentBalance) > 0)) return false;
        if (!t) return true;
        return (
          p.name?.toLowerCase().includes(t) ||
          p.phone?.includes(t) ||
          p.serialNumber?.toLowerCase().includes(t)
        );
      })
      .sort((a, b) => Number(b.currentBalance || 0) - Number(a.currentBalance || 0));
  }, [list, search, onlyDebts]);

  const selected = list.find((p) => p._id === selectedId) || null;

  const totalDebts = useMemo(
    () => list.reduce((s, p) => s + Math.max(0, Number(p.currentBalance) || 0), 0),
    [list]
  );

  const loadRecent = async (id) => {
    if (!id) {
      setRecent([]);
      return;
    }
    setLoadingRecent(true);
    try {
      const url =
        partyType === 'client' ? `/clients/${id}/statement` : `/suppliers/${id}/statement`;
      const { data } = await api.get(url);
      const txs = data.transactions || [];
      setRecent(txs.slice(0, 15));
    } catch {
      setRecent([]);
    } finally {
      setLoadingRecent(false);
    }
  };

  useEffect(() => {
    if (selectedId) loadRecent(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, partyType]);

  const handleSelect = (id) => {
    setSelectedId(id);
    setAmount('');
    setNote('');
  };

  const handlePay = async (e) => {
    e.preventDefault();
    if (!selectedId) return toast.error(partyType === 'client' ? 'اختر عميلاً' : 'اختر مورداً');
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return toast.error('أدخل مبلغاً صحيحاً');

    // عميل: credit = تسديد (ينقص عليه)
    // مورد: credit = دفع للمورد (ينقص ما علينا)
    const type = 'credit';

    setSubmitting(true);
    try {
      const url =
        partyType === 'client'
          ? `/clients/${selectedId}/transaction`
          : `/suppliers/${selectedId}/transaction`;

      await api.post(url, {
        type,
        amount: num,
        paymentMethod,
        note: note.trim() || (partyType === 'client' ? 'تسديد مديونية عميل' : 'تسديد مديونية مورد'),
      });

      toast.success('تم تسجيل التسديد بنجاح');
      setAmount('');
      setNote('');
      setPaymentMethod('cash');
      await loadParties();
      await loadRecent(selectedId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'فشل التسديد');
    } finally {
      setSubmitting(false);
    }
  };

  const payFull = () => {
    if (!selected) return;
    const bal = Math.max(0, Number(selected.currentBalance) || 0);
    if (bal <= 0) return toast.error('لا توجد مديونية');
    setAmount(String(Number(bal.toFixed(2))));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 page-shell">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Wallet className="w-6 h-6 text-primary-600 dark:text-primary-400" />
            تسديد المديونيات
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            سجّل تسديدات العملاء والموردين من صفحة واحدة
          </p>
        </div>
        <button type="button" onClick={loadParties} className="btn-secondary self-start">
          <RefreshCw className="w-4 h-4" />
          تحديث
        </button>
      </div>

      {/* Type switch */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <button
          type="button"
          onClick={() => setPartyType('client')}
          className={`card p-4 text-right border-2 transition-all ${
            partyType === 'client'
              ? 'border-primary-500 ring-2 ring-primary-500/20 bg-primary-50/40 dark:bg-primary-900/20'
              : 'border-transparent hover:border-slate-200 dark:hover:border-slate-600'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-red-100 dark:bg-red-900/40 flex items-center justify-center">
              <Users className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">عملاء (عليهم)</p>
              <p className="text-xs text-slate-500">إجمالي المديونية: {formatMoney(
                clients.reduce((s, p) => s + Math.max(0, Number(p.currentBalance) || 0), 0)
              )}</p>
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setPartyType('supplier')}
          className={`card p-4 text-right border-2 transition-all ${
            partyType === 'supplier'
              ? 'border-primary-500 ring-2 ring-primary-500/20 bg-primary-50/40 dark:bg-primary-900/20'
              : 'border-transparent hover:border-slate-200 dark:hover:border-slate-600'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center">
              <Truck className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">موردين (علينا)</p>
              <p className="text-xs text-slate-500">إجمالي المديونية: {formatMoney(
                suppliers.reduce((s, p) => s + Math.max(0, Number(p.currentBalance) || 0), 0)
              )}</p>
            </div>
          </div>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* List */}
        <div className="lg:col-span-3 space-y-4">
          <div className="card p-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  className="input pr-10"
                  placeholder={partyType === 'client' ? 'بحث عن عميل...' : 'بحث عن مورد...'}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap px-1">
                <input
                  type="checkbox"
                  checked={onlyDebts}
                  onChange={(e) => setOnlyDebts(e.target.checked)}
                  className="rounded border-slate-300"
                />
                مديونيات فقط
              </label>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              {filtered.length} نتيجة · إجمالي المعروض: {formatMoney(
                filtered.reduce((s, p) => s + Math.max(0, Number(p.currentBalance) || 0), 0)
              )}
              {' · '}إجمالي كل {partyType === 'client' ? 'العملاء' : 'الموردين'}: {formatMoney(totalDebts)}
            </p>
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="card p-12 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
              <p className="text-slate-500">لا توجد مديونيات مطابقة</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((p) => {
                const active = p._id === selectedId;
                const bal = Number(p.currentBalance) || 0;
                return (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => handleSelect(p._id)}
                    className={`w-full card p-4 text-right transition-all border-2 ${
                      active
                        ? 'border-primary-500 ring-2 ring-primary-500/15'
                        : 'border-transparent hover:border-slate-200 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{p.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {p.phone || '—'}
                          {p.serialNumber ? ` · ${p.serialNumber}` : ''}
                        </p>
                      </div>
                      <div className="text-left shrink-0">
                        <p className={`text-lg font-bold ${bal > 0 ? (partyType === 'client' ? 'text-red-600' : 'text-amber-600') : 'text-emerald-600'}`}>
                          {formatMoney(bal)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {bal > 0 ? (partyType === 'client' ? 'عليه' : 'علينا') : 'مسدد'}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Payment form */}
        <div className="lg:col-span-2 space-y-4">
          <div className="card p-5 sticky top-4">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
              <Banknote className="w-5 h-5 text-primary-600" />
              تسجيل تسديد
            </h2>

            {!selected ? (
              <p className="text-sm text-slate-500 text-center py-8">
                اختر {partyType === 'client' ? 'عميلاً' : 'مورداً'} من القائمة
              </p>
            ) : (
              <form onSubmit={handlePay} className="space-y-4">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                  <p className="text-xs text-slate-500 mb-1">
                    {partyType === 'client' ? 'العميل' : 'المورد'}
                  </p>
                  <p className="font-bold text-slate-900 dark:text-slate-100">{selected.name}</p>
                  <p className="text-sm text-slate-500">{selected.phone || '—'}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-sm text-slate-500">الرصيد الحالي</span>
                    <span className={`text-xl font-bold ${
                      Number(selected.currentBalance) > 0
                        ? partyType === 'client' ? 'text-red-600' : 'text-amber-600'
                        : 'text-emerald-600'
                    }`}>
                      {formatMoney(selected.currentBalance)}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="label mb-0">مبلغ التسديد</label>
                    <button type="button" onClick={payFull} className="text-xs text-primary-600 hover:underline">
                      تسديد كامل
                    </button>
                  </div>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="input no-spinner text-lg font-semibold"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="label">طريقة السداد</label>
                  <select className="input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                    <option value="cash">نقدي من الدرج</option>
                    <option value="bank">تحويل / بنك</option>
                    <option value="transfer">تحويل إلكتروني</option>
                    <option value="card">بطاقة</option>
                  </select>
                  <p className="text-xs text-slate-500 mt-1">اختيار النقدي يضيف تحصيل العميل أو يخصم سداد المورد من الدرج المفتوح.</p>
                </div>
                <div>
                  <label className="label">ملاحظة (اختياري)</label>
                  <input
                    className="input"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={partyType === 'client' ? 'مثال: تسديد نقدي' : 'مثال: تحويل بنكي'}
                  />
                </div>

                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 p-3 text-sm text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
                  {partyType === 'client' ? (
                    <>
                      <ArrowDownLeft className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>تسديد العميل ينقص الرصيد المستحق عليه.</span>
                    </>
                  ) : (
                    <>
                      <ArrowUpRight className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>الدفع للمورد ينقص المبلغ المستحق عليه.</span>
                    </>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || !amount}
                  className="btn-primary w-full py-3"
                >
                  {submitting ? 'جاري التسجيل...' : 'تأكيد التسديد'}
                </button>
              </form>
            )}
          </div>

          {/* Recent txs */}
          {selected && (
            <div className="card overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700">
                <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">آخر الحركات</p>
              </div>
              {loadingRecent ? (
                <div className="flex justify-center py-8">
                  <div className="w-8 h-8 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
                </div>
              ) : recent.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-8">لا توجد حركات</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-700 max-h-80 overflow-y-auto">
                  {recent.map((tx) => (
                    <li key={tx._id} className="px-4 py-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                          {new Date(tx.createdAt).toLocaleString('ar-EG')}
                        </p>
                        <p className="text-sm text-slate-700 dark:text-slate-200 truncate">
                          {tx.note || (tx.type === 'credit' ? 'تسديد' : tx.type === 'debit' ? 'مدين' : tx.type)}
                        </p>
                      </div>
                      <span className={`font-semibold text-sm shrink-0 ${
                        tx.type === 'credit' ? 'text-emerald-600' : 'text-red-600'
                      }`}>
                        {tx.type === 'credit' ? '−' : '+'}{formatMoney(tx.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Payments;
