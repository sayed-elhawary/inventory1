import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import {
  RotateCcw,
  Search,
  Calendar,
  Receipt,
  Truck,
  ChevronLeft,
  ArrowLeft,
  Package,
} from 'lucide-react';
import { formatMoney } from '../utils/date';
import toast from 'react-hot-toast';

const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('ar-EG', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

const PurchaseReturn = () => {
  const navigate = useNavigate();

  const [invoices, setInvoices] = useState([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [returnItems, setReturnItems] = useState({});
  const [refundAmount, setRefundAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchInvoices = async () => {
    setLoadingInvoices(true);
    try {
      const params = {};
      if (from) params.from = from;
      if (to) params.to = to;
      if (search.trim()) params.q = search.trim();
      const { data } = await api.get('/invoices/purchase/returnable', { params });
      setInvoices(Array.isArray(data) ? data : []);
    } catch {
      toast.error('فشل تحميل فواتير الشراء');
    } finally {
      setLoadingInvoices(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectInvoice = (inv) => {
    setSelectedInvoice(inv);
    setReturnItems({});
    setRefundAmount('');
    setNotes('');
  };

  const goBackToList = () => {
    setSelectedInvoice(null);
    setReturnItems({});
  };

  const setItemQty = (productId, value) => {
    if (!selectedInvoice) return;
    const it = selectedInvoice.items.find((x) => String(x.product) === String(productId));
    if (!it) return;
    const max = Number(it.remainingQty) || 0;
    let num = value === '' ? '' : Number(value);
    if (num !== '' && (isNaN(num) || num < 0)) num = '';
    if (num !== '' && num > max) {
      num = max;
      toast.error(`الحد الأقصى ${max}`);
    }
    setReturnItems((prev) => {
      const next = { ...prev };
      if (num === '' || num === 0) {
        delete next[productId];
      } else {
        next[productId] = {
          productId,
          name: it.productName,
          unitPrice: it.unitPrice,
          maxQty: max,
          quantity: num,
        };
      }
      return next;
    });
  };

  const toggleItem = (item) => {
    if (!item || Number(item.remainingQty) <= 0) {
      toast.error('لا توجد كمية متبقية لهذا الصنف');
      return;
    }
    setItemQty(item.product, item.remainingQty);
  };

  const itemsTotal = useMemo(() => {
    return Object.values(returnItems).reduce((sum, it) => {
      return sum + Number(it.quantity) * Number(it.unitPrice);
    }, 0);
  }, [returnItems]);

  const returnedItemsCount = Object.keys(returnItems).length;
  const computedRefund = Math.min(Math.max(Number(refundAmount) || 0, 0), itemsTotal);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedInvoice) return toast.error('اختر فاتورة أولاً');
    if (!returnedItemsCount) return toast.error('اختر صنفاً واحداً على الأقل للإرجاع');
    if (computedRefund > itemsTotal) return toast.error('المبلغ المسترد يتجاوز إجمالي المرتجع');

    setLoading(true);
    try {
      const items = Object.values(returnItems).map((it) => ({
        productId: it.productId,
        quantity: Number(it.quantity),
        unitPrice: Number(it.unitPrice),
      }));

      await api.post('/invoices/purchase-return', {
        originalInvoiceId: selectedInvoice._id,
        supplierId: selectedInvoice.supplier?._id,
        items,
        refundAmount: computedRefund,
        notes,
      });

      toast.success('تم حفظ مرتجع الشراء');
      navigate('/invoices');
    } catch (err) {
      toast.error(err.response?.data?.message || 'فشل الحفظ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <RotateCcw className="w-6 h-6 text-primary-600 dark:text-primary-400" />
          مرتجع شراء
        </h1>
        {selectedInvoice && (
          <button type="button" onClick={goBackToList} className="btn-secondary text-sm">
            <ArrowLeft className="w-4 h-4" /> رجوع لقائمة الفواتير
          </button>
        )}
      </div>

      {!selectedInvoice ? (
        <>
          <div className="card p-4 mb-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3 relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  className="input pr-10"
                  placeholder="ابحث برقم الفاتورة / المورد / الصنف / الباركود..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchInvoices()}
                />
              </div>
              <div>
                <label className="label text-xs">من تاريخ</label>
                <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div>
                <label className="label text-xs">إلى تاريخ</label>
                <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
              <div className="flex items-end">
                <button type="button" onClick={fetchInvoices} className="btn-primary w-full">
                  <Search className="w-4 h-4" /> بحث
                </button>
              </div>
            </div>
          </div>

          {loadingInvoices ? (
            <div className="flex justify-center py-20">
              <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : invoices.length === 0 ? (
            <div className="card p-16 text-center">
              <Receipt className="w-14 h-14 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 mb-2">لا توجد فواتير شراء قابلة للإرجاع</p>
              <p className="text-xs text-slate-400">الفواتير اللي اتسجل عليها مرتجع كامل مش هتظهر هنا</p>
            </div>
          ) : (
            <div className="space-y-3">
              {invoices.map((inv) => (
                <div key={inv._id} className="card p-4 hover:shadow-md transition-shadow">
                  <div className="flex flex-col md:flex-row md:items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="font-mono text-sm text-slate-500 dark:text-slate-400">{inv.serialNumber}</span>
                        {inv.hasReturnable && (
                          <span className="text-xs px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300">
                            {inv.returnableCount} صنف قابل للإرجاع
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 flex-wrap text-sm text-slate-700 dark:text-slate-200">
                        <span className="flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5 text-slate-400" />
                          {inv.supplier?.name || '—'}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {formatDateTime(inv.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-center text-sm">
                      <div>
                        <p className="text-xs text-slate-400">الإجمالي</p>
                        <p className="font-semibold">{formatMoney(inv.total)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">المدفوع</p>
                        <p className="font-semibold text-emerald-600 dark:text-emerald-400">{formatMoney(inv.paidAmount)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">المتبقي</p>
                        <p className="font-semibold text-amber-600 dark:text-amber-400">{formatMoney(inv.remainingAmount)}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => selectInvoice(inv)}
                      disabled={!inv.hasReturnable}
                      className={`${inv.hasReturnable ? 'btn-primary' : 'btn-secondary opacity-50 cursor-not-allowed'} text-sm whitespace-nowrap`}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      اختيار للارتجاع
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="card p-5">
            <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
              <div>
                <p className="text-xs text-slate-400">فاتورة رقم</p>
                <p className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">{selectedInvoice.serialNumber}</p>
              </div>
              <div className="text-left">
                <p className="text-xs text-slate-400">التاريخ</p>
                <p className="text-sm">{formatDateTime(selectedInvoice.createdAt)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <Truck className="w-4 h-4 text-slate-400" />
              <span className="font-medium">{selectedInvoice.supplier?.name || '—'}</span>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700 flex items-center gap-2">
              <Package className="w-4 h-4 text-primary-600" />
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">أصناف الفاتورة</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="text-right font-medium px-4 py-3">الصنف</th>
                    <th className="text-right font-medium px-4 py-3">المتبقي</th>
                    <th className="text-right font-medium px-4 py-3">السعر</th>
                    <th className="text-right font-medium px-4 py-3">كمية الإرجاع</th>
                    <th className="text-right font-medium px-4 py-3">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {selectedInvoice.items.map((it) => {
                    const pid = String(it.product);
                    const selected = returnItems[pid];
                    return (
                      <tr key={pid}>
                        <td className="px-4 py-3 font-medium">{it.productName}</td>
                        <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-semibold">
                          {Number(it.remainingQty).toFixed(2)}
                        </td>
                        <td className="px-4 py-3">{formatMoney(it.unitPrice)}</td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            max={it.remainingQty}
                            className="input no-spinner w-28"
                            value={selected?.quantity ?? ''}
                            onChange={(e) => setItemQty(pid, e.target.value)}
                            placeholder="0"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <button type="button" onClick={() => toggleItem(it)} className="btn-secondary text-xs py-1.5">
                            الكل
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">إجمالي المرتجع</span>
              <span className="text-xl font-bold text-slate-900 dark:text-slate-100">{formatMoney(itemsTotal)}</span>
            </div>
            <div>
              <label className="label">المبلغ المسترد نقداً من المورد</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="input no-spinner"
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                placeholder="0"
              />
              <p className="text-xs text-slate-400 mt-1">الباقي يُخصم من رصيد المورد</p>
            </div>
            <div>
              <label className="label">ملاحظات</label>
              <textarea className="input min-h-[80px]" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <button type="submit" disabled={loading || !returnedItemsCount} className="btn-primary w-full py-3">
              {loading ? 'جاري الحفظ...' : 'حفظ مرتجع الشراء'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default PurchaseReturn;
