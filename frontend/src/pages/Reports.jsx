import { useEffect, useState, useRef, useCallback } from 'react';
import api from '../api/axios';
import { useSettings } from '../context/SettingsContext';
import {
  FileText,
  Users,
  Truck,
  Boxes,
  ArrowLeftRight,
  Printer,
  Search,
  Package,
  ClipboardList,
} from 'lucide-react';
import { formatMoney, formatQty, todayStr } from '../utils/date';
import toast from 'react-hot-toast';

const REPORT_TYPES = [
  { id: 'client', label: 'كشف حساب عميل', icon: Users, desc: 'حركات ورصيد عميل محدد' },
  { id: 'supplier', label: 'كشف حساب مورد', icon: Truck, desc: 'حركات ورصيد مورد محدد' },
  { id: 'inventory', label: 'كشف المخزون', icon: Boxes, desc: 'أرصدة وقيم الأصناف' },
  { id: 'movements', label: 'حركة صنف / فترة', icon: ArrowLeftRight, desc: 'حركات الدخول والخروج' },
  { id: 'product', label: 'حركة صنف معين', icon: Package, desc: 'تتبع صنف واحد بالتاريخ' },
];

const typeLabels = {
  purchase: 'شراء',
  sale: 'بيع',
  purchase_return: 'مرتجع شراء',
  sale_return: 'مرتجع بيع',
  adjust: 'تسوية',
  opening: 'افتتاحي',
  transfer_in: 'تحويل وارد',
  transfer_out: 'تحويل صادر',
  debit: 'مدين',
  credit: 'دائن',
};

const Reports = () => {
  const { companyName, logoUrl } = useSettings();
  const printRef = useRef(null);

  const [reportType, setReportType] = useState('client');
  const [from, setFrom] = useState(todayStr());
  const [to, setTo] = useState(todayStr());
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState(false);

  // selectors
  const [clients, setClients] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [clientId, setClientId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [productId, setProductId] = useState('');
  const [search, setSearch] = useState('');

  // data
  const [clientData, setClientData] = useState(null);
  const [supplierData, setSupplierData] = useState(null);
  const [inventoryData, setInventoryData] = useState([]);
  const [movementsData, setMovementsData] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get('/clients').catch(() => ({ data: [] })),
      api.get('/suppliers').catch(() => ({ data: [] })),
      api.get('/products').catch(() => ({ data: [] })),
    ]).then(([c, s, p]) => {
      setClients(c.data || []);
      setSuppliers(s.data || []);
      setProducts(p.data || []);
    });
  }, []);

  useEffect(() => {
    setGenerated(false);
    setClientData(null);
    setSupplierData(null);
    setInventoryData([]);
    setMovementsData([]);
  }, [reportType]);

  const generate = useCallback(async () => {
    setLoading(true);
    setGenerated(false);
    try {
      if (reportType === 'client') {
        if (!clientId) {
          toast.error('اختر عميلاً');
          setLoading(false);
          return;
        }
        const { data } = await api.get(`/clients/${clientId}/statement`);
        setClientData(data);
      } else if (reportType === 'supplier') {
        if (!supplierId) {
          toast.error('اختر مورداً');
          setLoading(false);
          return;
        }
        const { data } = await api.get(`/suppliers/${supplierId}/statement`);
        setSupplierData(data);
      } else if (reportType === 'inventory') {
        const { data } = await api.get('/stock/inventory');
        let list = Array.isArray(data) ? data : [];
        if (search.trim()) {
          const t = search.trim().toLowerCase();
          list = list.filter(
            (p) =>
              p.name?.toLowerCase().includes(t) ||
              p.barcode?.includes(t) ||
              p.serialNumber?.toLowerCase().includes(t)
          );
        }
        setInventoryData(list);
      } else if (reportType === 'movements' || reportType === 'product') {
        const params = { from, to };
        const { data } = await api.get('/stock/movements', { params });
        let list = Array.isArray(data) ? data : [];
        if (reportType === 'product') {
          if (!productId) {
            toast.error('اختر صنفاً');
            setLoading(false);
            return;
          }
          list = list.filter(
            (m) =>
              String(m.product) === String(productId) ||
              String(m.product?._id) === String(productId) ||
              m.productName === products.find((p) => p._id === productId)?.name
          );
        }
        setMovementsData(list);
      }
      setGenerated(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'فشل تحميل التقرير');
    } finally {
      setLoading(false);
    }
  }, [reportType, clientId, supplierId, productId, from, to, search, products]);

  const handlePrint = () => {
    if (!generated) {
      toast.error('ولّد التقرير أولاً');
      return;
    }
    window.print();
  };

  const reportTitle = REPORT_TYPES.find((r) => r.id === reportType)?.label || 'تقرير';

  const filteredClients = clients.filter(
    (c) =>
      !search ||
      c.name?.toLowerCase().includes(search.toLowerCase()) ||
      c.phone?.includes(search)
  );
  const filteredSuppliers = suppliers.filter(
    (s) =>
      !search ||
      s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.phone?.includes(search)
  );
  const filteredProducts = products.filter(
    (p) =>
      !search ||
      p.name?.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode?.includes(search) ||
      p.serialNumber?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 page-shell">
      {/* Controls - hidden on print */}
      <div className="print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ClipboardList className="w-6 h-6 text-primary-600 dark:text-primary-400" />
              مركز التقارير
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              اختر نوع التقرير، حدّد الفلاتر، ثم اطبع باسم وشعار شركتك
            </p>
          </div>
          <button type="button" onClick={handlePrint} disabled={!generated} className="btn-primary self-start">
            <Printer className="w-4 h-4" />
            طباعة التقرير
          </button>
        </div>

        {/* Report type cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mb-6">
          {REPORT_TYPES.map((rt) => {
            const Icon = rt.icon;
            const active = reportType === rt.id;
            return (
              <button
                key={rt.id}
                type="button"
                onClick={() => setReportType(rt.id)}
                className={`card p-4 text-right transition-all border-2 ${
                  active
                    ? 'border-primary-500 ring-2 ring-primary-500/20 bg-primary-50/50 dark:bg-primary-900/20'
                    : 'border-transparent hover:border-slate-200 dark:hover:border-slate-600'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-2 ${
                  active ? 'bg-primary-100 dark:bg-primary-900/40' : 'bg-slate-100 dark:bg-slate-800'
                }`}>
                  <Icon className={`w-5 h-5 ${active ? 'text-primary-600 dark:text-primary-400' : 'text-slate-500'}`} />
                </div>
                <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">{rt.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{rt.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="card p-4 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(reportType === 'client' || reportType === 'supplier' || reportType === 'product' || reportType === 'inventory') && (
              <div className="lg:col-span-2 relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  className="input pr-10"
                  placeholder="بحث..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            )}

            {reportType === 'client' && (
              <div className="lg:col-span-2">
                <label className="label text-xs">العميل</label>
                <select className="input" value={clientId} onChange={(e) => setClientId(e.target.value)}>
                  <option value="">— اختر عميل —</option>
                  {filteredClients.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} {c.phone ? `(${c.phone})` : ''} — رصيد: {formatMoney(c.currentBalance)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {reportType === 'supplier' && (
              <div className="lg:col-span-2">
                <label className="label text-xs">المورد</label>
                <select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">— اختر مورد —</option>
                  {filteredSuppliers.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} {s.phone ? `(${s.phone})` : ''} — رصيد: {formatMoney(s.currentBalance)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {reportType === 'product' && (
              <div className="lg:col-span-2">
                <label className="label text-xs">الصنف</label>
                <select className="input" value={productId} onChange={(e) => setProductId(e.target.value)}>
                  <option value="">— اختر صنف —</option>
                  {filteredProducts.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} — رصيد: {formatQty(p.currentBalance)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(reportType === 'movements' || reportType === 'product') && (
              <>
                <div>
                  <label className="label text-xs">من تاريخ</label>
                  <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
                </div>
                <div>
                  <label className="label text-xs">إلى تاريخ</label>
                  <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
                </div>
              </>
            )}

            <div className="flex items-end">
              <button type="button" onClick={generate} disabled={loading} className="btn-primary w-full">
                <FileText className="w-4 h-4" />
                {loading ? 'جاري التحميل...' : 'عرض التقرير'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Report content */}
      <div ref={printRef} className="print-area">
        {/* Print header with company branding */}
        <div className="hidden print:block mb-6 border-b border-slate-300 pb-4">
          <div className="flex items-center gap-4">
            <img src={logoUrl} alt="" className="w-16 h-16 object-contain" onError={(e) => { e.target.style.display = 'none'; }} />
            <div>
              <h1 className="text-xl font-bold">{companyName || 'الشركة'}</h1>
              <p className="text-sm text-slate-600">{reportTitle}</p>
              <p className="text-xs text-slate-500">
                تاريخ الطباعة: {new Date().toLocaleString('ar-EG')}
                {(reportType === 'movements' || reportType === 'product') && from && to
                  ? ` · الفترة: ${from} → ${to}`
                  : ''}
              </p>
            </div>
          </div>
        </div>

        {/* Screen header */}
        {generated && (
          <div className="print:hidden mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{reportTitle}</h2>
            <button type="button" onClick={handlePrint} className="btn-secondary text-sm">
              <Printer className="w-4 h-4" /> طباعة
            </button>
          </div>
        )}

        {!generated && !loading && (
          <div className="card p-16 text-center print:hidden">
            <FileText className="w-14 h-14 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-500">اختر نوع التقرير والفلاتر ثم اضغط «عرض التقرير»</p>
          </div>
        )}

        {loading && (
          <div className="flex justify-center py-20 print:hidden">
            <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
          </div>
        )}

        {/* Client statement */}
        {generated && reportType === 'client' && clientData && (
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
              <div className="flex flex-wrap gap-4 justify-between">
                <div>
                  <p className="text-xs text-slate-500">العميل</p>
                  <p className="font-bold text-lg">{clientData.client?.name}</p>
                  <p className="text-sm text-slate-500">{clientData.client?.phone || '—'}</p>
                </div>
                <div className="text-left">
                  <p className="text-xs text-slate-500">الرصيد الحالي</p>
                  <p className={`text-xl font-bold ${(clientData.client?.currentBalance || 0) > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                    {formatMoney(clientData.client?.currentBalance)}
                  </p>
                  {clientData.client?.invoiceLimit > 0 && (
                    <p className="text-xs text-slate-400">حد الفواتير: {formatMoney(clientData.client.invoiceLimit)}</p>
                  )}
                </div>
              </div>
            </div>
            <div className="responsive-table">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>النوع</th>
                    <th>المبلغ</th>
                    <th>ملاحظة</th>
                    <th>مرجع</th>
                  </tr>
                </thead>
                <tbody>
                  {(clientData.transactions || []).length === 0 ? (
                    <tr><td colSpan={5} className="text-center py-10 text-slate-400">لا توجد حركات</td></tr>
                  ) : (
                    clientData.transactions.map((tx) => (
                      <tr key={tx._id}>
                        <td className="text-xs text-slate-500">{new Date(tx.createdAt).toLocaleString('ar-EG')}</td>
                        <td>
                          <span className={`text-xs px-2 py-0.5 rounded ${tx.type === 'debit' ? 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'}`}>
                            {typeLabels[tx.type] || tx.type}
                          </span>
                        </td>
                        <td className="font-semibold">{formatMoney(tx.amount)}</td>
                        <td className="text-slate-500">{tx.note || '—'}</td>
                        <td className="font-mono text-xs">{tx.reference || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Supplier statement */}
        {generated && reportType === 'supplier' && supplierData && (
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
              <div className="flex flex-wrap gap-4 justify-between">
                <div>
                  <p className="text-xs text-slate-500">المورد</p>
                  <p className="font-bold text-lg">{supplierData.supplier?.name}</p>
                  <p className="text-sm text-slate-500">{supplierData.supplier?.phone || '—'}</p>
                </div>
                <div className="text-left">
                  <p className="text-xs text-slate-500">الرصيد الحالي</p>
                  <p className={`text-xl font-bold ${(supplierData.supplier?.currentBalance || 0) > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {formatMoney(supplierData.supplier?.currentBalance)}
                  </p>
                </div>
              </div>
            </div>
            <div className="responsive-table">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>النوع</th>
                    <th>المبلغ</th>
                    <th>ملاحظة</th>
                    <th>مرجع</th>
                  </tr>
                </thead>
                <tbody>
                  {(supplierData.transactions || []).length === 0 ? (
                    <tr><td colSpan={5} className="text-center py-10 text-slate-400">لا توجد حركات</td></tr>
                  ) : (
                    (supplierData.transactions || []).map((tx) => (
                      <tr key={tx._id}>
                        <td className="text-xs text-slate-500">{new Date(tx.createdAt).toLocaleString('ar-EG')}</td>
                        <td>
                          <span className={`text-xs px-2 py-0.5 rounded ${tx.type === 'debit' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                            {typeLabels[tx.type] || tx.type}
                          </span>
                        </td>
                        <td className="font-semibold">{formatMoney(tx.amount)}</td>
                        <td className="text-slate-500">{tx.note || '—'}</td>
                        <td className="font-mono text-xs">{tx.reference || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Inventory */}
        {generated && reportType === 'inventory' && (
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap gap-4 justify-between">
              <p className="font-semibold">{inventoryData.length} صنف</p>
              <p className="text-sm text-slate-500">
                قيمة المخزون (شراء):{' '}
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {formatMoney(inventoryData.reduce((s, p) => s + (p.currentBalance || 0) * (p.purchasePrice || 0), 0))}
                </span>
              </p>
            </div>
            <div className="responsive-table">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th>الصنف</th>
                    <th>الكود</th>
                    <th>الباركود</th>
                    <th>الرصيد</th>
                    <th>سعر الشراء</th>
                    <th>سعر البيع</th>
                    <th>القيمة</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryData.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-10 text-slate-400">لا توجد أصناف</td></tr>
                  ) : (
                    inventoryData.map((p) => (
                      <tr key={p._id}>
                        <td className="font-medium">{p.name}</td>
                        <td className="font-mono text-xs">{p.serialNumber || '—'}</td>
                        <td className="font-mono text-xs">{p.barcode || '—'}</td>
                        <td className={`font-semibold ${(p.currentBalance || 0) > 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                          {formatQty(p.currentBalance)} {p.packagingType || ''}
                        </td>
                        <td>{formatMoney(p.purchasePrice)}</td>
                        <td>{formatMoney(p.sellingPrice)}</td>
                        <td className="font-semibold">{formatMoney((p.currentBalance || 0) * (p.purchasePrice || 0))}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Movements / Product movement */}
        {generated && (reportType === 'movements' || reportType === 'product') && (
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
              <p className="font-semibold">
                {reportType === 'product'
                  ? `حركة: ${products.find((p) => p._id === productId)?.name || ''}`
                  : 'حركة الأصناف'}
                <span className="text-sm font-normal text-slate-500 mr-2">
                  ({from} → {to}) · {movementsData.length} حركة
                </span>
              </p>
            </div>
            <div className="responsive-table">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>الصنف</th>
                    <th>النوع</th>
                    <th>الكمية</th>
                    <th>الرصيد بعد</th>
                    <th>بواسطة</th>
                  </tr>
                </thead>
                <tbody>
                  {movementsData.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-10 text-slate-400">لا توجد حركات</td></tr>
                  ) : (
                    movementsData.map((m) => (
                      <tr key={m._id}>
                        <td className="text-xs text-slate-500">{new Date(m.createdAt).toLocaleString('ar-EG')}</td>
                        <td className="font-medium">{m.productName}</td>
                        <td className="text-xs">{typeLabels[m.type] || m.type}</td>
                        <td className={`font-semibold ${m.quantity >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                          {m.quantity > 0 ? '+' : ''}{formatQty(m.quantity)}
                        </td>
                        <td>{formatQty(m.balanceAfter)}</td>
                        <td className="text-xs text-slate-500">{m.createdBy?.name || m.createdBy?.username || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Print footer */}
        <div className="hidden print:block mt-8 pt-4 border-t border-slate-300 text-center text-xs text-slate-500">
          <p>{companyName} — تم إنشاء التقرير آلياً</p>
        </div>
      </div>
    </div>
  );
};

export default Reports;
