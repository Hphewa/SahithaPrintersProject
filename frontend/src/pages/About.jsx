// src/pages/About.jsx
import { Link } from "react-router-dom";

const NAVY = "#0B2A6B";   // same palette as Home.jsx
const BG   = "#F3F5F8";   // requested background

export default function About() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 pt-10 pb-12">
        <div className="bg-white rounded-2xl shadow-md p-8 md:p-10 grid md:grid-cols-2 gap-8 items-center">
          <div>
            <h1 className="text-3xl md:text-4xl font-extrabold mb-4" style={{ color: NAVY }}>
              About Sahitha Printers
            </h1>
            <p className="text-gray-700 leading-7 text-justify">
              Sahitha Printers is a full-service offset and digital print house based in Pannipitiya.
              Since <b>1961</b>, we’ve partnered with small businesses, schools and national brands to
              produce magazines, books, invitations, brochures, catalogs, stickers & labels, stationery,
              packaging, signage and more.
            </p>
            <p className="text-gray-700 leading-7 mt-3 text-justify">
              We blend modern machines with disciplined color management—so what you approve on screen
              is what arrives in your hands. We use reliable papers and eco-friendly inks, and finish
              with precision trimming, folding, binding, lamination, die-cutting and foiling for a
              premium feel. Our prepress team checks artwork and advises on materials so you always get
              the best value. We’re known for fast turnarounds, clear communication and dependable
              island-wide delivery.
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
                to="/need-help"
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
        <div className="bg-white rounded-2xl shadow p-6 md:p-8">
          <h2 className="text-2xl font-semibold mb-3" style={{ color: NAVY }}>Our Story</h2>
          <p className="text-gray-700 leading-7 text-justify">
            What began as a neighborhood print shop has grown into a trusted partner for thousands of
            customers across Sri Lanka. From short-run digital jobs to high-volume offset production,
            our team focuses on quality, consistency and on-time delivery.
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow p-6 md:p-8">
          <h2 className="text-2xl font-semibold mb-3" style={{ color: NAVY }}>Why Choose Us</h2>
          <ul className="list-disc pl-5 text-gray-700 leading-7 space-y-1">
            <li>Over 60 years of print craftsmanship.</li>
            <li>Offset & digital capabilities for any run size.</li>
            <li>Color-accurate printing with strict quality checks.</li>
            <li>Fast turnarounds and island-wide delivery.</li>
            <li>Friendly support and transparent communication.</li>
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
            <img src="/AboutUsimage02.jpg" alt="Team at work" className="w-full h-56 object-cover" />
          </div>
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <img src="/AboutUsimage03.jpg" alt="Shop interior" className="w-full h-56 object-cover" />
          </div>
        </div>
      </section>
    </div>
  );
}
