"use client";

import { useState } from "react";
import { CheckCircle, MessageCircle } from "lucide-react";
import { services } from "@/data/services";

interface BlogBookingBoxProps {
  /** Which article produced the lead; goes into the email and the WhatsApp text. */
  source: string;
  /** Preselects the service dropdown (a service slug). */
  defaultService?: string;
  heading?: string;
  className?: string;
}

/**
 * Booking box for blog articles. One tap does both:
 *  1. emails the lead through /api/contact (Resend), so it is on record even
 *     if the visitor never sends the WhatsApp message;
 *  2. opens WhatsApp with the same details typed in, so the chat starts at once.
 * If the email fails, WhatsApp still opens — the lead is never lost.
 */
export function BlogBookingBox({
  source,
  defaultService = "",
  heading = "Book this cleaning",
  className = "",
}: BlogBookingBoxProps) {
  const waNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "+971563129254").replace(/[^0-9]/g, "");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState(defaultService);
  const [area, setArea] = useState("");
  const [err, setErr] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [emailOk, setEmailOk] = useState(true);
  const [waHref, setWaHref] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setErr("Please enter your name.");
    if (!/^[+]?[\d\s()-]{7,20}$/.test(phone.trim())) return setErr("Please enter a valid mobile number.");
    if (!service) return setErr("Please choose a service.");
    setErr("");
    setStatus("sending");

    const serviceName = services.find((s) => s.slug === service)?.name ?? service;
    const where = area.trim() ? ` in ${area.trim()}` : "";
    const waText =
      `Hi Al Haya, I'm ${name.trim()}. I'd like to book ${serviceName}${where}. ` +
      `My number is ${phone.trim()}. (From your article: ${source})`;
    const href = `https://wa.me/${waNumber}?text=${encodeURIComponent(waText)}`;
    setWaHref(href);

    let ok = false;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        keepalive: true,
        body: JSON.stringify({
          name: name.trim(),
          // The short form does not ask for an email; the API requires one.
          email: "no-email@villadeepcleaning.com",
          phone: phone.trim(),
          service,
          message:
            `Booking request from the blog box${where ? ` — area:${where.replace(" in", "")}` : ""}. ` +
            `WhatsApp was opened with these details. Please call back on ${phone.trim()}.`,
          source: `Blog booking box — ${source}`,
        }),
      });
      clearTimeout(timer);
      ok = res.ok;
    } catch {
      ok = false;
    }

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(
      ok
        ? { event: "generate_lead", lead_service: serviceName, lead_source: `blog_booking_box — ${source}` }
        : { event: "enquiry_failed", lead_source: `blog_booking_box — ${source}` },
    );
    window.dataLayer.push({ event: "whatsapp_click", click_source: "blog_booking_box" });

    setEmailOk(ok);
    setStatus("done");

    // Phones open the WhatsApp app in place; desktops get a new tab and keep
    // the article open. If the browser blocks the tab, go there directly.
    const touch = window.matchMedia("(hover: none), (pointer: coarse)").matches;
    if (touch) {
      window.location.href = href;
    } else {
      const win = window.open(href, "_blank", "noopener");
      if (!win) window.location.href = href;
    }
  }

  const inputClass =
    "w-full px-4 py-3 rounded-lg border text-sm focus:outline-none focus:border-gold transition-colors";
  const inputStyle = {
    backgroundColor: "var(--bg-primary)",
    borderColor: "var(--border-color)",
    color: "var(--text-primary)",
  };

  if (status === "done") {
    return (
      <div
        className={`rounded-2xl p-6 text-center border border-gold/40 ${className}`}
        style={{ backgroundColor: "var(--bg-surface)" }}
      >
        <CheckCircle className="w-10 h-10 text-green-500 mx-auto mb-3" />
        <p className="font-display font-bold text-lg" style={{ color: "var(--text-primary)" }}>
          {emailOk ? "Request received" : "Please send it on WhatsApp"}
        </p>
        <p className="text-sm mt-1 mb-4" style={{ color: "var(--text-secondary)" }}>
          {emailOk
            ? "We have your details and will call you back. WhatsApp is opening with your message — just press send."
            : "Our form could not send right now. WhatsApp is opening with your details — just press send."}
        </p>
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-semibold text-sm bg-[#25D366] text-white"
        >
          <MessageCircle className="w-4 h-4" />
          Open WhatsApp
        </a>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className={`rounded-2xl p-6 border border-gold/40 ${className}`}
      style={{ backgroundColor: "var(--bg-surface)" }}
    >
      <span className="text-xs font-semibold tracking-widest uppercase text-gold">Book in 1 minute</span>
      <h3 className="font-display text-xl font-bold mt-2 mb-1" style={{ color: "var(--text-primary)" }}>
        {heading}
      </h3>
      <p className="text-sm mb-4" style={{ color: "var(--text-secondary)" }}>
        Send your details — we get them by email and WhatsApp opens with your message ready.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <input
          type="text"
          value={name}
          onChange={(e) => { setName(e.target.value); setErr(""); }}
          placeholder="Your name*"
          aria-label="Your name"
          autoComplete="name"
          className={inputClass}
          style={inputStyle}
        />
        <input
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => { setPhone(e.target.value); setErr(""); }}
          placeholder="Mobile number (UAE)*"
          aria-label="Your mobile number"
          autoComplete="tel"
          className={inputClass}
          style={inputStyle}
        />
        <select
          value={service}
          onChange={(e) => { setService(e.target.value); setErr(""); }}
          aria-label="Select a service"
          className={inputClass}
          style={inputStyle}
        >
          <option value="">Which service?*</option>
          {services.map((s) => (
            <option key={s.slug} value={s.slug}>{s.name}</option>
          ))}
        </select>
        <input
          type="text"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          placeholder="Area (e.g. Al Barsha)"
          aria-label="Your area"
          className={inputClass}
          style={inputStyle}
        />
      </div>

      {err && <p className="text-sm text-red-500 mt-3">{err}</p>}

      <button
        type="submit"
        disabled={status === "sending"}
        className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg font-semibold text-sm bg-[#25D366] text-white hover:opacity-90 transition-opacity disabled:opacity-60"
      >
        <MessageCircle className="w-4 h-4" />
        {status === "sending" ? "Sending…" : "Send & open WhatsApp"}
      </button>
    </form>
  );
}
