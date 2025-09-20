// src/pages/support/NewTicket.jsx
import { useState } from "react";
import api from "../../services/api"; // your axios instance

export default function NewTicket() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true); setErr(""); setMsg("");

    const form = new FormData(e.currentTarget);

    try {
      // If you have a backend route, keep this:
      // await api.post("/api/support/tickets", form, { headers: { "Content-Type": "multipart/form-data" }});
      // setMsg("Ticket submitted! We’ll email you shortly.");

      // Fallback: open mailto with prefilled body (no attachment support)
      const subject = encodeURIComponent(form.get("subject") || "Support ticket");
      const body = encodeURIComponent(
        `Name: ${form.get("name")}\nEmail: ${form.get("email")}\nOrder #: ${form.get("orderNo") || "-"}\n\n${form.get("message")}`
      );
      window.location.href = `mailto:support@yourshop.lk?subject=${subject}&body=${body}`;
      setMsg("Opening your email app to send the ticket…");
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-semibold mb-6">Open a Support Ticket</h1>

      {msg && <div className="alert alert-success mb-4">{msg}</div>}
      {err && <div className="alert alert-error mb-4">{err}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <label className="form-control">
            <span className="label-text">Name</span>
            <input name="name" className="input input-bordered" required />
          </label>
          <label className="form-control">
            <span className="label-text">Email</span>
            <input type="email" name="email" className="input input-bordered" required />
          </label>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <label className="form-control">
            <span className="label-text">Order # (optional)</span>
            <input name="orderNo" className="input input-bordered" />
          </label>
          <label className="form-control">
            <span className="label-text">Subject</span>
            <input name="subject" className="input input-bordered" required />
          </label>
        </div>

        <label className="form-control">
          <span className="label-text">Message</span>
          <textarea name="message" rows="6" className="textarea textarea-bordered" required />
        </label>

        <label className="form-control">
          <span className="label-text">Attachment (optional)</span>
          <input type="file" name="file" className="file-input file-input-bordered" />
        </label>

        <button className={`btn btn-primary ${busy ? "loading" : ""}`} disabled={busy}>
          {busy ? "Submitting…" : "Submit Ticket"}
        </button>
      </form>
    </div>
  );
}
