// frontend/src/pages/dashboards/DeliveryDashboard.jsx
import { Link } from "react-router-dom";

const NAVY = "#0B2A6B";
const BG = "#F3F5F8";

export default function DeliveryDashboard() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      {/* Header / Hero */}
      <section className="max-w-6xl mx-auto px-4 pt-8 pb-4">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex items-start gap-4">
          <div
            className="h-12 w-12 rounded-xl flex items-center justify-center text-2xl"
            style={{ backgroundColor: `${NAVY}0D`, color: NAVY }}
            aria-hidden
          >
            🚚
          </div>
          <div className="flex-1">
            <h2
              className="text-2xl md:text-3xl font-extrabold leading-tight"
              style={{ color: NAVY }}
            >
              Delivery Dashboard
            </h2>
            <p className="mt-1 text-slate-600">
              Access your assigned deliveries and keep customers updated in real time.
            </p>
          </div>
        </div>
      </section>

      {/* Cards */}
      <section className="max-w-6xl mx-auto px-4 pb-10">
        {/* Keep the same flex layout; now two half-width cards on md+ */}
        <div className="flex flex-col md:flex-row gap-6">
          {/* My Deliveries */}
          <Link
            to="/delivery/my-deliveries"
            className="group w-full md:w-1/2 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition focus:outline-none focus:ring-2"
            style={{ focusRingColor: NAVY }}
          >
            <div className="p-6">
              <div className="flex items-center justify-between">
                <div
                  className="h-12 w-12 rounded-xl flex items-center justify-center text-2xl"
                  style={{ backgroundColor: `${NAVY}0D`, color: NAVY }}
                  aria-hidden
                >
                  🚚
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
                My Deliveries
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                View, navigate, and update your assigned deliveries.
              </p>

              <div
                className="mt-5 inline-flex items-center gap-2 text-sm font-medium"
                style={{ color: NAVY }}
              >
                Open
                <svg
                  className="h-4 w-4 group-hover:translate-x-0.5 transition"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                >
                  <path
                    d="M9 5l7 7-7 7"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
          </Link>

          {/* Delivery Calendar (delivery person's view) */}
          <Link
            to="/delivery/calendar"
            className="group w-full md:w-1/2 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition focus:outline-none focus:ring-2"
            style={{ focusRingColor: NAVY }}
          >
            <div className="p-6">
              <div className="flex items-center justify-between">
                <div
                  className="h-12 w-12 rounded-xl flex items-center justify-center text-2xl"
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
                Hover dates to see your deliveries.
              </p>

              <div
                className="mt-5 inline-flex items-center gap-2 text-sm font-medium"
                style={{ color: NAVY }}
              >
                Open
                <svg
                  className="h-4 w-4 group-hover:translate-x-0.5 transition"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                >
                  <path
                    d="M9 5l7 7-7 7"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
