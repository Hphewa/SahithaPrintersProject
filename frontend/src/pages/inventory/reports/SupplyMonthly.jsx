import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { fetchSupplyMonthly, downloadSupplyMonthlyPDF } from "../../../services/api";

const NAVY = "#0B2A6B";
const CLOUD = "#F3F5F8";
const BORDER = "#E6EAF0";

const rs = (n) =>
  new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(n || 0);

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
    setLoading(true);
    setErr("");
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
    try {
      await downloadSupplyMonthlyPDF(ym);
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  }

  useEffect(() => {
    load(); // eslint-disable-next-line
  }, []);

  return (
    <div
      className="max-w-6xl mx-auto p-4 md:p-6 lg:p-8 min-h-screen"
      style={{ background: CLOUD }}
    >
      {/* Header */}
      <div className="flex items-end justify-between gap-3 mb-5">
        <div>
          <h1
            className="font-extrabold tracking-tight"
            style={{ color: NAVY, fontSize: "clamp(20px,2.4vw,30px)" }}
          >
            Monthly Supply Orders
          </h1>
          <p className="text-sm text-slate-600">
            Summary for inventory-side supply orders
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-lg h-10 px-3 outline-none"
            style={{
              background: "#fff",
              border: `1px solid ${BORDER}`,
              color: NAVY,
            }}
          />
          {/* Outline = secondary */}
          <button
            onClick={load}
            className="h-10 rounded-lg px-4 font-medium"
            style={{
              background: "#fff",
              color: NAVY,
              border: `1px solid ${NAVY}`,
            }}
          >
            View
          </button>
          {/* Filled = primary */}
          <button
            onClick={download}
            className="h-10 rounded-lg px-4 font-medium"
            style={{ background: NAVY, color: "#fff", border: "1px solid transparent" }}
          >
            Download PDF
          </button>
        </div>
      </div>

      {loading && <div>Loading…</div>}
      {err && <div className="text-red-600">{err}</div>}

      {data && (
        <div className="space-y-5">
          {/* KPIs */}
          <div className="grid md:grid-cols-5 gap-3">
            <KPI label="Total Orders" val={data.kpis.orders.total} />
            <KPI label="Spend" val={rs(data.kpis.spendLKR)} />
            <KPI label="Avg Lead (d)" val={data.kpis.avgLeadTimeDays} />
            <KPI label="On-time %" val={`${data.kpis.onTimeRatePct}%`} />
            <KPI label="Pending @ month end" val={data.kpis.pendingAtMonthEnd} />
          </div>

          {/* Status summary */}
          <div
            className="rounded-2xl p-4 shadow-sm"
            style={{ background: "#fff", border: `1px solid ${BORDER}` }}
          >
            <div className="font-medium mb-2" style={{ color: NAVY }}>
              By Status
            </div>
            <div className="text-sm text-slate-700">
              pending <b>{data.kpis.orders.pending}</b> · confirmed{" "}
              <b>{data.kpis.orders.confirmed}</b> · delivered{" "}
              <b>{data.kpis.orders.delivered}</b> · received{" "}
              <b>{data.kpis.orders.received}</b> · cancelled{" "}
              <b>{data.kpis.orders.cancelled}</b>
            </div>
          </div>

          {/* Supplier Performance */}
          <Section title="Supplier Performance">
            <div className="overflow-x-auto">
              <table
                className="w-full border-collapse text-sm"
                style={{ borderColor: BORDER }}
              >
                <thead>
                  <tr
                    style={{ background: CLOUD, color: NAVY, borderBottom: `1px solid ${BORDER}` }}
                  >
                    <th className="text-left p-3">Supplier</th>
                    <th className="text-right p-3">Orders</th>
                    <th className="text-right p-3">Spend (LKR)</th>
                    <th className="text-right p-3">Avg Lead (d)</th>
                    <th className="text-right p-3">On-time %</th>
                    <th className="text-left p-3">Payments</th>
                  </tr>
                </thead>
                <tbody>
                  {data.bySupplier.map((s) => (
                    <tr
                      key={s.supplierId}
                      className="border-t"
                      style={{ borderColor: BORDER }}
                    >
                      <td className="p-3">
                        <b style={{ color: NAVY }}>{s.name || "-"}</b>{" "}
                        <span className="opacity-60">{s.company_name || ""}</span>
                      </td>
                      <td className="text-right p-3">{s.orders}</td>
                      <td className="text-right p-3">{rs(s.spendLKR)}</td>
                      <td className="text-right p-3">{s.avgLeadTimeDays.toFixed(2)}</td>
                      <td className="text-right p-3">{s.onTimeRatePct}%</td>
                      <td className="text-sm p-3">
                        Adv ✓ {s.payments.advanceVerified} · Final ✓{" "}
                        {s.payments.finalVerified} · Unverified {s.payments.unverified}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {/* Spend by Category */}
          <Section title="Spend by Category">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr
                    style={{ background: CLOUD, color: NAVY, borderBottom: `1px solid ${BORDER}` }}
                  >
                    <th className="text-left p-3">Category</th>
                    <th className="text-right p-3">Orders</th>
                    <th className="text-right p-3">Qty</th>
                    <th className="text-right p-3">Spend (LKR)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byCategory.map((c, i) => (
                    <tr key={i} className="border-t" style={{ borderColor: BORDER }}>
                      <td className="p-3">{c.category}</td>
                      <td className="text-right p-3">{c.orders}</td>
                      <td className="text-right p-3">{c.qty}</td>
                      <td className="text-right p-3">{rs(c.spendLKR)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {/* Top Materials */}
          <Section title="Top Materials (by Spend)">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr
                    style={{ background: CLOUD, color: NAVY, borderBottom: `1px solid ${BORDER}` }}
                  >
                    <th className="text-left p-3">Material</th>
                    <th className="text-right p-3">Qty</th>
                    <th className="text-right p-3">Spend (LKR)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topMaterials.map((m) => (
                    <tr key={m.materialId} className="border-t" style={{ borderColor: BORDER }}>
                      <td className="p-3">{m.name || "-"}</td>
                      <td className="text-right p-3">{m.qty}</td>
                      <td className="text-right p-3">{rs(m.spendLKR)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {/* Exceptions */}
          <Section title="Exceptions & Risks">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr
                    style={{ background: CLOUD, color: NAVY, borderBottom: `1px solid ${BORDER}` }}
                  >
                    <th className="text-left p-3">Type</th>
                    <th className="text-left p-3">SO</th>
                    <th className="text-left p-3">Supplier</th>
                    <th className="text-left p-3">Material</th>
                    <th className="text-left p-3">Info</th>
                  </tr>
                </thead>
                <tbody>
                  {data.exceptions.lateDeliveries.map((e, i) => (
                    <tr key={`L${i}`} className="border-t" style={{ borderColor: BORDER }}>
                      <td className="p-3">Late</td>
                      <td className="p-3">{e.soId}</td>
                      <td className="p-3">{e.supplier}</td>
                      <td className="p-3">{e.material}</td>
                      <td className="p-3">
                        ETA {String(e.eta).slice(0, 10)}, Delivered{" "}
                        {String(e.deliveredAt).slice(0, 10)}, +{e.delayDays}d
                      </td>
                    </tr>
                  ))}
                  {data.exceptions.openOrders.map((e, i) => (
                    <tr key={`O${i}`} className="border-t" style={{ borderColor: BORDER }}>
                      <td className="p-3">Open</td>
                      <td className="p-3">{e.soId}</td>
                      <td className="p-3">{e.supplier}</td>
                      <td className="p-3">{e.material}</td>
                      <td className="p-3">
                        Status {e.status} · Qty {e.qty}
                      </td>
                    </tr>
                  ))}
                  {data.exceptions.unverifiedPayments.map((e, i) => (
                    <tr key={`P${i}`} className="border-t" style={{ borderColor: BORDER }}>
                      <td className="p-3">Payment</td>
                      <td className="p-3">{e.soId}</td>
                      <td className="p-3">{e.supplier}</td>
                      <td className="p-3">—</td>
                      <td className="p-3">
                        {e.kind} not verified • {rs(e.amount)}
                      </td>
                    </tr>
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

/* ===== Themed blocks ===== */

function KPI({ label, val }) {
  return (
    <div
      className="rounded-2xl p-4 shadow-sm"
      style={{ background: "#fff", border: `1px solid ${BORDER}` }}
    >
      <div className="text-xs text-slate-600">{label}</div>
      <div className="text-xl font-semibold" style={{ color: NAVY }}>
        {val}
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div
      className="rounded-2xl p-4 shadow-sm"
      style={{ background: "#fff", border: `1px solid ${BORDER}` }}
    >
      <div className="font-semibold mb-3" style={{ color: NAVY }}>
        {title}
      </div>
      {children}
    </div>
  );
}
