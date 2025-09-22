import { Link } from "react-router-dom";

const NAVY = "#0B2A6B";
const GREY = "#C4C4C4";

// Icons
const IconFacebook = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.6V12h2.8V9.8c0-2.8 1.7-4.3 4.2-4.3 1.2 0 2.4.2 2.4.2v2.6h-1.3c-1.3 0-1.7.8-1.7 1.6V12h3l-.5 2.9h-2.5v7A10 10 0 0 0 22 12z"/>
  </svg>
);
const IconLinkedIn = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M4.98 3.5A2.5 2.5 0 1 0 5 8.5a2.5 2.5 0 0 0-.02-5Zm.02 6.5H2V21h3V10ZM14.5 9.9c-1.6 0-2.7.9-3.1 1.8V10H8.5V21h3v-5.8c0-1 .8-1.9 2-1.9s1.9.9 1.9 2V21h3v-6.3c0-2.6-1.7-4.8-3.9-4.8Z"/>
  </svg>
);
const IconMail = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p}>
    <path strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" d="M4 6h16v12H4zM4 6l8 7 8-7"/>
  </svg>
);
const IconPhone = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...p}>
    <path strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" d="M2.5 4.5h4l1 3-2 2a13 13 0 0 0 6 6l2-2 3 1v4A1.5 1.5 0 0 1 15 21 17.5 17.5 0 0 1 2.5 8V6A1.5 1.5 0 0 1 4 4.5Z"/>
  </svg>
);
const IconWhatsApp = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M12.04 2a10 10 0 0 0-8.6 15.1L2 22l4.98-1.4A10 10 0 1 0 12.04 2Zm5.8 14.3c-.25.7-1.26 1.2-2 1.3-.53.1-1.2.2-3.5-.7-2.94-1.2-4.8-4.1-5-4.3-.13-.2-1.2-1.6-1.2-3s.74-2.1 1-2.4c.24-.3.63-.4.84-.4h.6c.2 0 .46 0 .7.6.27.7.93 2.3 1 2.5.08.2.13.4 0 .6-.14.2-.22.3-.41.5-.2.2-.35.4-.5.5-.16.2-.33.4-.14.7.2.3.88 1.5 1.9 2.4 1.3 1.2 2.4 1.6 2.8 1.8.3.1.7.1.9-.1.2-.2 1.1-1.2 1.4-1.6.3-.3.6-.3.9-.2.3.1 2.1 1 2.4 1.2.2.2.4.3.3.7Z"/>
  </svg>
);

export default function Footer() {
  return (
    <footer className="border-t bg-white" style={{ borderColor: GREY }}>
      {/* Main content */}
      <div className="max-w-6xl mx-auto px-4 py-10 grid gap-10 md:grid-cols-5">
        {/* Contact / Brand (span 2) */}
        <div className="md:col-span-2">
          <h4 className="text-lg font-bold flex items-center gap-2" style={{ color: NAVY }}>
            <img
              src="/sahithLogo.jpg"
              alt="Sahitha Printers logo"
              className="h-14 w-14 rounded-full object-contain ring-1"
              style={{ ringColor: GREY }}
            />
            <span>Sahitha Printers</span>
          </h4>

          <p className="mt-2 text-sm opacity-80" style={{ color: NAVY }}>
            High-quality printing and finishing with fast turnaround in Pannipitiya.
          </p>

          <ul className="mt-4 space-y-2 text-sm" style={{ color: NAVY }}>
            <li className="flex items-center gap-2">
              <IconPhone className="h-4 w-4" />
              <span>
                <strong>Land:</strong>{" "}
                <a className="hover:underline" style={{ color: NAVY }} href="tel:+94112841251">
                  011 284 1251
                </a>
              </span>
            </li>
            <li className="flex items-center gap-2">
              <IconPhone className="h-4 w-4" />
              <span>
                <strong>Owner (Mr.B.L.Hemantha):</strong>{" "}
                <a className="hover:underline" style={{ color: NAVY }} href="tel:+94777825703">
                  077 782 5703
                </a>
              </span>
            </li>
            <li className="flex items-center gap-2">
              <IconWhatsApp className="h-4 w-4" />
              <span>
                <strong>WhatsApp:</strong>{" "}
                <a
                  className="hover:underline"
                  style={{ color: NAVY }}
                  href="https://wa.me/94778127322"
                  target="_blank"
                  rel="noreferrer"
                >
                  077 812 7322
                </a>
              </span>
            </li>
            <li className="flex items-center gap-2">
              <IconMail className="h-4 w-4" />
              <span>
                <strong>Email:</strong>{" "}
                <a
                  className="hover:underline"
                  style={{ color: NAVY }}
                  href="mailto:sahithaprinters@gmail.com"
                >
                  sahithaprinters@gmail.com
                </a>
              </span>
            </li>
            <li>
              <strong>Address:</strong> No.175, High Level Road, Pannipitiya.
            </li>
            <li>
              <strong>Hours:</strong> Mon–Sat, 9:00–18:00
            </li>
          </ul>

          {/* Socials row (Facebook, LinkedIn, WhatsApp, Email) — no grey backgrounds */}
          <div className="mt-4 flex items-center gap-4">
            <a
              href="https://www.facebook.com/share/16sLBakzWG/?mibextid=wwXIfr"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center h-9 w-9 rounded-full"
              style={{ color: NAVY }}
              title="Facebook"
              aria-label="Facebook"
            >
              <IconFacebook className="h-6 w-6" />
            </a>

            <a
              href="https://www.linkedin.com/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center h-9 w-9 rounded-full"
              style={{ color: NAVY }}
              title="LinkedIn"
              aria-label="LinkedIn"
            >
              <IconLinkedIn className="h-6 w-6" />
            </a>

            <a
              href="https://wa.me/94778127322"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center h-9 w-9 rounded-full"
              style={{ color: NAVY }}
              title="WhatsApp"
              aria-label="WhatsApp"
            >
              <IconWhatsApp className="h-6 w-6" />
            </a>

            <a
              href="mailto:sahithaprinters@gmail.com"
              className="inline-flex items-center justify-center h-9 w-9 rounded-full"
              style={{ color: NAVY }}
              title="Email"
              aria-label="Email"
            >
              <IconMail className="h-6 w-6" />
            </a>
          </div>
        </div>

        {/* Quick Links (center, span 1) */}
        <div className="md:col-span-1">
          <h5 className="text-sm font-semibold" style={{ color: NAVY }}>
            Quick Links
          </h5>
          <ul className="mt-3 space-y-2 text-sm" style={{ color: NAVY }}>
            <li>
              <Link to="/about" className="hover:underline" style={{ color: NAVY }}>
                About Us
              </Link>
            </li>
            <li>
              <Link to="/support" className="hover:underline" style={{ color: NAVY }}>
                Need Help?
              </Link>
            </li>
            <li>
              <Link to="/products" className="hover:underline" style={{ color: NAVY }}>
                Products
              </Link>
            </li>
          </ul>
        </div>

        {/* Map (bigger, span 2) */}
        <div className="md:col-span-2">
          <div
            className="rounded-2xl overflow-hidden shadow-sm"
            style={{ border: `1px solid ${GREY}` }}
          >
            <iframe
              title="Sahitha Printers - Pannipitiya"
              src="https://www.google.com/maps?q=Sahitha+Printers+Pannipitiya&output=embed"
              width="100%"
              height="340"
              loading="lazy"
              style={{ border: 0 }}
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <p className="mt-2 text-xs opacity-80" style={{ color: NAVY }}>
            Map shows our Pannipitiya location.
          </p>
        </div>
      </div>

      {/* Bottom, centered copyright */}
      <div className="border-t" style={{ borderColor: GREY }}>
        <div className="max-w-6xl mx-auto px-4 py-4">
          <p className="text-center text-xs opacity-80" style={{ color: NAVY }}>
            © {new Date().getFullYear()} Sahitha Printers. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
