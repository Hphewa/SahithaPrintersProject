// frontend/src/pages/worker/MyDeliveryCalendar.jsx
import DeliveryCalendar from "../../components/DeliveryCalendar";
import DeliveryLegend from "../../components/DeliveryLegend";

const NAVY = "#0B2A6B";
const BG = "#F3F5F8";

export default function MyDeliveryCalendar() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      <section className="max-w-7xl mx-auto px-4 pt-8">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-2xl md:text-3xl font-extrabold" style={{ color: NAVY }}>
            My Delivery Calendar
          </h2>
          <p className="mt-1 text-slate-600">Hover on dates to see your deliveries.</p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 py-6 space-y-4">
        <DeliveryLegend />
        <DeliveryCalendar scope="me" />
      </section>
    </div>
  );
}
