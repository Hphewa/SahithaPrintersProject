// frontend/src/pages/dashboards/OwnerDashboard.jsx
import { Link } from "react-router-dom";
import CompletedOrdersCard from "../owner/widgets/CompletedOrdersCard";

const NAVY = "#0B2A6B";
const BG = "#F3F5F8";

export default function OwnerHome() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      {/* Page-scoped style to normalize button colors/sizes on this page only */}
      <style>{`
        .owner-scope .btn,
        .owner-scope .btn-primary,
        .owner-scope .btn-outline {
          background: ${NAVY} !important;
          border-color: ${NAVY} !important;
          color: #ffffff !important;
          border-radius: 9999px !important; /* pill */
          height: 32px !important;          /* smaller height */
          min-width: 100px !important;      /* smaller width */
          padding: 0 12px !important;       /* tighter padding */
          font-size: 13px !important;       /* slightly smaller text */
          line-height: 1.2 !important;
        }
        .owner-scope .btn:hover,
        .owner-scope .btn-primary:hover,
        .owner-scope .btn-outline:hover {
          filter: brightness(0.95);
        }
        .owner-scope .btn:disabled {
          background: #e8ecf6 !important;
          border-color: #e8ecf6 !important;
          color: #64748b !important;
          cursor: not-allowed !important;
          opacity: 1 !important;
        }
      `}</style>

      {/* Header / Hero */}
      <section className="max-w-6xl mx-auto px-4 pt-8">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h2
            className="text-2xl md:text-3xl font-extrabold leading-tight"
            style={{ color: NAVY }}
          >
            Owner Dashboard
          </h2>
          <p className="mt-1 text-slate-600">
            Quick access to worker management, order confirmations, task reporting, and delivery
            oversight.
          </p>
        </div>
      </section>

      {/* Primary actions */}
      <section className="max-w-6xl mx-auto px-4 py-6 owner-scope">
        {/* 🔹 4 columns in one row */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-stretch">
          {/* Manage Workers */}
          <Link
            to="/owner/workers"
            className="group rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition h-full"
          >
            <div className="p-6 flex h-full flex-col">
              <div className="flex items-center justify-between">
                <div
                  className="h-12 w-12 rounded-xl flex items-center justify-center text-xl"
                  style={{ backgroundColor: `${NAVY}0D`, color: NAVY }}
                  aria-hidden
                >
                  👷
                </div>
                <svg
                  className="h-6 w-6 opacity-60 group-hover:translate-x-0.5 transition"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  style={{ color: NAVY }}
                >
                  <path
                    d="M9 5l7 7-7 7"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <h3 className="mt-4 text-lg font-semibold" style={{ color: NAVY }}>
                Manage Workers
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Add, edit, and organize your staff and designers.
              </p>

              <div className="mt-auto pt-5">
                <span className="btn">Open</span>
              </div>
            </div>
          </Link>

          {/* Confirm Orders */}
          <Link
            to="/owner/confirm-orders"
            className="group rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition h-full"
          >
            <div className="p-6 flex h-full flex-col">
              <div className="flex items-center justify-between">
                <div
                  className="h-12 w-12 rounded-xl flex items-center justify-center text-xl"
                  style={{ backgroundColor: `${NAVY}0D`, color: NAVY }}
                  aria-hidden
                >
                  ✅
                </div>
                <svg
                  className="h-6 w-6 opacity-60 group-hover:translate-x-0.5 transition"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  style={{ color: NAVY }}
                >
                  <path
                    d="M9 5l7 7-7 7"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <h3 className="mt-4 text-lg font-semibold" style={{ color: NAVY }}>
                Confirm Orders
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Review and approve newly placed customer orders.
              </p>

              <div className="mt-auto pt-5">
                <span className="btn">Open</span>
              </div>
            </div>
          </Link>

          {/* Task Report */}
          <Link
            to="/owner/task-report"
            className="group rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition h-full"
          >
            <div className="p-6 flex h-full flex-col">
              <div className="flex items-center justify-between">
                <div
                  className="h-12 w-12 rounded-xl flex items-center justify-center text-xl"
                  style={{ backgroundColor: `${NAVY}0D`, color: NAVY }}
                  aria-hidden
                >
                  📊
                </div>
                <svg
                  className="h-6 w-6 opacity-60 group-hover:translate-x-0.5 transition"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  style={{ color: NAVY }}
                >
                  <path
                    d="M9 5l7 7-7 7"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <h3 className="mt-4 text-lg font-semibold" style={{ color: NAVY }}>
                Task Report
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Track progress and workloads across teams.
              </p>

              <div className="mt-auto pt-5">
                <span className="btn">Open</span>
              </div>
            </div>
          </Link>

          {/* Delivery Calendar */}
          <Link
            to="/owner/delivery-calendar"
            className="group rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition h-full"
          >
            <div className="p-6 flex h-full flex-col">
              <div className="flex items-center justify-between">
                <div
                  className="h-12 w-12 rounded-xl flex items-center justify-center text-xl"
                  style={{ backgroundColor: `${NAVY}0D`, color: NAVY }}
                  aria-hidden
                >
                  🗓️
                </div>
                <svg
                  className="h-6 w-6 opacity-60 group-hover:translate-x-0.5 transition"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  style={{ color: NAVY }}
                >
                  <path
                    d="M9 5l7 7-7 7"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <h3 className="mt-4 text-lg font-semibold" style={{ color: NAVY }}>
                Delivery Calendar
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Hover dates to see all deliveries.
              </p>

              <div className="mt-auto pt-5">
                <span className="btn">Open</span>
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* Delivery Orders entry + Completed Orders widget */}
      <section className="max-w-6xl mx-auto px-4 pb-10 owner-scope">
        <Link
          to="/owner/deliveries"
          className="block bg-white rounded-2xl shadow-sm border border-slate-200 hover:shadow-md transition"
        >
          <div className="p-6 flex items-start gap-4">
            <div
              className="h-12 w-12 rounded-xl flex items-center justify-center text-xl shrink-0"
              style={{ backgroundColor: `${NAVY}0D`, color: NAVY }}
              aria-hidden
            >
              🚚
            </div>
            <div className="flex-1">
              <div className="text-lg font-semibold" style={{ color: NAVY }}>
                Delivery Orders
              </div>
              <div className="text-sm text-slate-600">Manage assigned deliveries</div>
            </div>
            <svg
              className="h-6 w-6 opacity-60 self-center"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              style={{ color: NAVY }}
            >
              <path
                d="M9 5l7 7-7 7"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </Link>

        <div className="mt-6">
          <CompletedOrdersCard />
        </div>
      </section>
    </div>
  );
}
