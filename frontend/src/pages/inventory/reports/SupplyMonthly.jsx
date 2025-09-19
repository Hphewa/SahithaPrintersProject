import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { fetchSupplyMonthly, downloadSupplyMonthlyPDF } from "../../../services/api";

const rs = (n) => new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(n || 0);

export default function SupplyMonthly() {
  const [month, setMonth] = useState(dayjs().format("YYYY-MM"));
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");

  const ym = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    return { year: y, month: m };
  }, [month]);

  async function load() {
    setLoading(true); setErr("");
    try {
      const res = await fetchSupplyMonthly(ym);
      setData(res);
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }

  async function download() {
    try { await downloadSupplyMonthlyPDF(ym); }
    catch (e) { alert(e?.response?.data?.message || e.message); }
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  return (
    <div className="max-w-6xl mx-auto p-4">
      <div className="flex items-end justify-between gap-3 mb-4">
        <div>
          <h1 className="text-2xl font-semibold">Monthly Supply Orders</h1>
          <p className="text-sm opacity-70">Summary for inventory-side supply orders</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="month" className="input input-bordered" value={month} onChange={(e)=>setMonth(e.target.value)} />
          <button className="btn" onClick={load}>View</button>
          <button className="btn btn-primary" onClick={download}>Download PDF</button>
        </div>
      </div>

      {loading && <div>Loading…</div>}
      {err && <div className="text-red-600">{err}</div>}

      {data && (
        <div className="space-y-4">
          <div className="grid md:grid-cols-5 gap-3">
            <KPI label="Total Orders" val={data.kpis.orders.total} />
            <KPI label="Spend" val={rs(data.kpis.spendLKR)} />
            <KPI label="Avg Lead (d)" val={data.kpis.avgLeadTimeDays} />
            <KPI label="On-time %" val={`${data.kpis.onTimeRatePct}%`} />
            <KPI label="Pending @ month end" val={data.kpis.pendingAtMonthEnd} />
          </div>

          <div className="border rounded-xl p-3">
            <div className="font-medium mb-2">By Status</div>
            <div className="text-sm">
              pending <b>{data.kpis.orders.pending}</b> · confirmed <b>{data.kpis.orders.confirmed}</b> ·{" "}
              delivered <b>{data.kpis.orders.delivered}</b> · received <b>{data.kpis.orders.received}</b> ·{" "}
              cancelled <b>{data.kpis.orders.cancelled}</b>
            </div>
          </div>

          <Section title="Supplier Performance">
            <div className="overflow-x-auto">
              <table className="table table-zebra">
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th className="text-right">Orders</th>
                    <th className="text-right">Spend (LKR)</th>
                    <th className="text-right">Avg Lead (d)</th>
                    <th className="text-right">On-time %</th>
                    <th>Payments</th>
                  </tr>
                </thead>
                <tbody>
                  {data.bySupplier.map((s) => (
                    <tr key={s.supplierId}>
                      <td><b>{s.name || "-"}</b> <span className="opacity-60">{s.company_name || ""}</span></td>
                      <td className="text-right">{s.orders}</td>
                      <td className="text-right">{rs(s.spendLKR)}</td>
                      <td className="text-right">{s.avgLeadTimeDays.toFixed(2)}</td>
                      <td className="text-right">{s.onTimeRatePct}%</td>
                      <td className="text-sm">
                        Adv ✓ {s.payments.advanceVerified} · Final ✓ {s.payments.finalVerified} · Unverified {s.payments.unverified}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section title="Spend by Category">
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th>Category</th><th className="text-right">Orders</th><th className="text-right">Qty</th><th className="text-right">Spend (LKR)</th></tr></thead>
                <tbody>
                  {data.byCategory.map((c, i) => (
                    <tr key={i}><td>{c.category}</td><td className="text-right">{c.orders}</td><td className="text-right">{c.qty}</td><td className="text-right">{rs(c.spendLKR)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section title="Top Materials (by Spend)">
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th>Material</th><th className="text-right">Qty</th><th className="text-right">Spend (LKR)</th></tr></thead>
                <tbody>
                  {data.topMaterials.map((m) => (
                    <tr key={m.materialId}><td>{m.name || "-"}</td><td className="text-right">{m.qty}</td><td className="text-right">{rs(m.spendLKR)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section title="Exceptions & Risks">
            <div className="overflow-x-auto">
              <table className="table">
                <thead><tr><th>Type</th><th>SO</th><th>Supplier</th><th>Material</th><th>Info</th></tr></thead>
                <tbody>
                  {data.exceptions.lateDeliveries.map((e, i) => (
                    <tr key={`L${i}`}><td>Late</td><td>{e.soId}</td><td>{e.supplier}</td><td>{e.material}</td><td>ETA {String(e.eta).slice(0,10)}, Delivered {String(e.deliveredAt).slice(0,10)}, +{e.delayDays}d</td></tr>
                  ))}
                  {data.exceptions.openOrders.map((e, i) => (
                    <tr key={`O${i}`}><td>Open</td><td>{e.soId}</td><td>{e.supplier}</td><td>{e.material}</td><td>Status {e.status} · Qty {e.qty}</td></tr>
                  ))}
                  {data.exceptions.unverifiedPayments.map((e, i) => (
                    <tr key={`P${i}`}><td>Payment</td><td>{e.soId}</td><td>{e.supplier}</td><td>—</td><td>{e.kind} not verified • {rs(e.amount)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>
      )}
    </div>
  );
}

function KPI({ label, val }) {
  return (
    <div className="rounded-xl border bg-base-100 p-3">
      <div className="text-xs opacity-60">{label}</div>
      <div className="text-xl font-semibold">{val}</div>
    </div>
  );
}
function Section({ title, children }) {
  return (
    <div className="rounded-xl border bg-base-100 p-3">
      <div className="font-medium mb-2">{title}</div>
      {children}
    </div>
  );
}
