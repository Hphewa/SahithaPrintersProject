// src/pages/About.jsx
import { Link } from "react-router-dom";
import Footer from "../components/Footer"; // ⬅️ NEW: bring in the footer

const NAVY = "#0B2A6B";   // same palette as Home.jsx
const BG   = "#F3F5F8";   // requested background

export default function About() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      {/* Local styles for consistent bullet alignment */}
      <style>{`
        .about-bullets {
          list-style-type: disc;
          list-style-position: outside;
          padding-left: 1.25rem; /* ~pl-5 */
          margin: 0;
        }
        .about-bullets > li {
          margin-top: 0.25rem;   /* tight spacing like space-y-1 */
          margin-bottom: 0.25rem;
        }
      `}</style>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 pt-10 pb-12">
        <div className="bg-white rounded-2xl shadow-md p-8 md:p-10 grid md:grid-cols-2 gap-8 items-center">
          <div>
            <h1 className="text-3xl md:text-4xl font-extrabold mb-4" style={{ color: NAVY }}>
              About Sahitha Printers
            </h1>

            {/* ⬇️ Replaced with “Background” text from your document */}
            <p className="text-gray-700 leading-7 text-justify">
              Sahitha Printers is a small-scale, sole proprietorship printing enterprise located in
              Pannipitiya, Sri Lanka. Established in <b>1967</b>, the business is owned and managed
              by <b>Mr. B. L. L. Hemantha</b> and has been providing customized printing solutions
              for over five decades. We handle label printing, leaflet printing, bill book
              production, calendar printing, and other tailored printing requirements.
            </p>

            {/* NEW: Positive highlights (replaces the removed manual/limitations section) */}
            <p className="text-gray-700 leading-7 mt-3 text-justify">
              Our team of twelve-including skilled graphic designers, experienced machine operators,
              supportive general staff, dedicated delivery persons, an inventory manager, and an
              order manager-works in close coordination to deliver consistent, high-quality results.
              With decades of craftsmanship and clear quality checkpoints, we ensure accuracy from
              quotation to final print.
            </p>
            <p className="text-gray-700 leading-7 mt-3 text-justify">
              Customers choose us for vibrant color accuracy, durable finishes (matte, gloss, and
              lamination), fast turnarounds, and friendly service. We offer free basic layout
              checks, sample proofs on request, and dependable delivery in our area. Sahitha
              Printers is committed to fair pricing, on-time delivery, and long-term partnerships
              with schools, and community organizations-helping every client present their
              brand with confidence.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="px-5 py-2 rounded-lg font-semibold text-white"
                style={{ backgroundColor: NAVY }}
              >
                Explore Products
              </Link>
              <Link
                to="/support"
                className="px-5 py-2 rounded-lg font-medium"
                style={{ border: `1px solid ${NAVY}`, color: NAVY }}
              >
                Need Help?
              </Link>
            </div>
          </div>

          {/* Main image from /public */}
          <div className="rounded-xl overflow-hidden">
            <img
              src="/AboutUsimage02.jpg"
              alt="Inside Sahitha Printers"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Info cards */}
      <section className="max-w-6xl mx-auto px-4 pb-10 grid md:grid-cols-2 gap-8">
        {/* ⬇️ Replaced with slide bullets: Business Type & Current System */}
        <div className="bg-white rounded-2xl shadow p-6 md:p-8">
          <h2 className="text-2xl font-semibold mb-3" style={{ color: NAVY }}>Background</h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold" style={{ color: NAVY }}>Business Type</h3>
              {/* Flattened list so all bullets align the same */}
              <ul className="about-bullets text-gray-700 leading-7">
                <li>Sole proprietorship with <b>12 staff</b>:</li>
                <li>Designers, machine operators, general workers</li>
                <li>Delivery person, inventory manager, order manager</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold" style={{ color: NAVY }}>Current System</h3>
              <ul className="about-bullets text-gray-700 leading-7">
                <li>Entire process is <b>manual</b> (orders, pricing, records).</li>
                <li>Customer engagement mainly in-person and via phone.</li>
              </ul>
            </div>
          </div>
        </div>

        {/* ⬇️ Replaced with slide bullets: Customized Printing Services */}
        <div className="bg-white rounded-2xl shadow p-6 md:p-8">
          <h2 className="text-2xl font-semibold mb-3" style={{ color: NAVY }}>
            Customized Printing Services
          </h2>
          <ul className="about-bullets text-gray-700 leading-7">
            <li>Labels & stickers</li>
            <li>Leaflets & flyers</li>
            <li>Business cards</li>
            <li>Bill books</li>
            <li>Calendars</li>
          </ul>
        </div>
      </section>

      {/* Gallery */}
      <section className="max-w-6xl mx-auto px-4 pb-16">
        <h2 className="text-2xl font-semibold mb-5" style={{ color: NAVY }}>
          A Glimpse of Our Shop
        </h2>
        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <img src="/AboutUsimage01.jpg" alt="Front of the shop" className="w-full h-56 object-cover" />
          </div>
          <div className="bg-white rounded-xl shadow overflow-hidden">
            {/* ✅ Changed middle image to AboutUsimage04.jpg */}
            <img src="/AboutUsimage04.jpg" alt="Team at work" className="w-full h-56 object-cover" />
          </div>
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <img src="/AboutUsimage03.jpg" alt="Shop interior" className="w-full h-56 object-cover" />
          </div>
        </div>
      </section>

      {/* ⬇️ Footer */}
      <Footer />
    </div>
  );
}
