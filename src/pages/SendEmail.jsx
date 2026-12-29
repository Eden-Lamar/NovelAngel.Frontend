import { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { MdEmail, MdSend, MdAdd, MdDeleteOutline, MdVisibility } from "react-icons/md";
import { BsPeople, BsPerson } from "react-icons/bs";

const INITIAL_FORM = {
  targetMode: "single", // "single" | "all"
  targetEmail: "",
  subject: "",
  preheader: "",
  topLabel: "Announcement",
  eyebrow: "NOVEL ANGEL UPDATE",
  title: "",
  body: "",
  ctaText: "",
  ctaUrl: "",
  showFeatures: false,
  footnote: "You’re receiving this message as a registered reader on Novel Angel.",
};

// Snippet buttons above the headline and body fields
const TITLE_TOOLS = [
  { key: "goldTitle", label: "Gold text", snippet: '<span style="color:#E4883E;">text</span>', tone: "text-gold" },
  { key: "brTitle", label: "Line break", snippet: "<br>", tone: "text-base-content/70" },
];

// Colours offered in the editor's colour picker (gold first)
const BODY_COLORS = ["#E4883E", "#F5F2EA", "#38BDF8", "#A4A8BD"];

const QUILL_MODULES = {
  toolbar: [
    ["bold", "italic", "underline"],
    [{ color: BODY_COLORS }],
    ["link"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["clean"],
  ],
};
const QUILL_FORMATS = ["bold", "italic", "underline", "color", "link", "list", "bullet"];

const EDITOR_CSS = `
.email-editor .ql-toolbar.ql-snow { border: 0; border-bottom: 1px solid oklch(var(--bc) / 0.1); background: oklch(var(--b2)); border-radius: 1rem 1rem 0 0; padding: 8px 12px; }
.email-editor .ql-container.ql-snow { border: 0; background: #0A0C14; border-radius: 0 0 1rem 1rem; font-family: Helvetica, Arial, sans-serif; font-size: 15px; }
.email-editor .ql-editor { min-height: 12rem; padding: 16px 18px; line-height: 1.75; color: #A4A8BD; }
.email-editor .ql-editor p, .email-editor .ql-editor ul, .email-editor .ql-editor ol { margin: 0 0 14px; }
.email-editor .ql-editor.ql-blank::before { left: 18px; right: 18px; color: #6C7188; font-style: normal; }
.email-editor .ql-editor strong { color: #F5F2EA; }
.email-editor .ql-editor a { color: #38BDF8; text-decoration: underline; }
.email-editor .ql-editor span[style*="color"] strong, .email-editor .ql-editor span[style*="color"] a { color: inherit; }
.email-editor .ql-snow .ql-stroke { stroke: oklch(var(--bc) / 0.65); }
.email-editor .ql-snow .ql-fill { fill: oklch(var(--bc) / 0.65); }
.email-editor .ql-snow .ql-picker { color: oklch(var(--bc) / 0.65); }
.email-editor .ql-snow .ql-picker-options { background: oklch(var(--b3)); border-color: oklch(var(--bc) / 0.15); border-radius: 0.75rem; }
.email-editor .ql-snow.ql-toolbar button:hover .ql-stroke, .email-editor .ql-snow.ql-toolbar button.ql-active .ql-stroke, .email-editor .ql-snow .ql-picker-label:hover .ql-stroke { stroke: #E4883E; }
.email-editor .ql-snow.ql-toolbar button:hover .ql-fill, .email-editor .ql-snow.ql-toolbar button.ql-active .ql-fill { fill: #E4883E; }
.email-editor .ql-snow .ql-tooltip { background: oklch(var(--b3)); color: oklch(var(--bc)); border: 1px solid oklch(var(--bc) / 0.15); border-radius: 0.75rem; box-shadow: 0 10px 30px rgb(0 0 0 / 0.4); }
.email-editor .ql-snow .ql-tooltip input[type="text"] { background: oklch(var(--b1)); color: oklch(var(--bc)); border: 1px solid oklch(var(--bc) / 0.2); border-radius: 0.5rem; }
.email-editor .ql-snow .ql-tooltip a.ql-action, .email-editor .ql-snow .ql-tooltip a.ql-remove, .email-editor .ql-snow .ql-tooltip a { color: #E4883E; }
.email-editor:focus-within { border-color: #E4883E; }
`;

const hasText = (html) => html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() !== "";

// Turns the editor's HTML into email-safe HTML with inline styles, so the
// live preview and the sent email look exactly the same.
const toEmailHtml = (html) => {
  if (!html || !hasText(html)) return "";
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild;

  root.querySelectorAll("p").forEach((p) => {
    if (!p.textContent.trim()) p.remove(); // blank lines: spacing comes from the paragraph margin
    else p.setAttribute("style", "margin:0 0 14px;");
  });
  root.querySelectorAll("ul, ol").forEach((el) => el.setAttribute("style", "margin:0 0 14px;padding-left:22px;"));
  root.querySelectorAll("li").forEach((el) => el.setAttribute("style", "margin:0 0 6px;"));

  // A colour picked in the editor always wins over our defaults. Work these out
  // first, because the defaults we add below would otherwise look like picked colours.
  const colourOf = (el) => {
    if (el.style.color) return el.style.color;
    const up = el.parentElement?.closest('[style*="color"]');
    if (up && up !== root && up.style.color) return up.style.color;
    const down = el.querySelector('[style*="color"]');
    return down ? down.style.color : "";
  };
  const strongs = [...root.querySelectorAll("strong")].map((el) => [el, colourOf(el)]);
  const links = [...root.querySelectorAll("a")].map((el) => [el, colourOf(el)]);

  strongs.forEach(([el, colour]) => {
    if (!colour) el.style.color = "#F5F2EA";
  });
  links.forEach(([el, colour]) => {
    el.style.color = colour || "#38BDF8";
    el.style.textDecoration = "underline";
  });

  return root.innerHTML;
};

const cardClass = "rounded-3xl border border-base-content/10 bg-base-200 p-5 md:p-6";
const inputClass = "input input-bordered w-full rounded-xl focus:border-gold focus:outline-none";
const labelClass = "mb-1.5 block text-sm font-semibold";

function SendEmail() {
  const { auth } = useAuth();
  const [searchParams] = useSearchParams();
  const confirmModal = useRef(null);

  const [form, setForm] = useState(INITIAL_FORM);
  const [details, setDetails] = useState([]); // [{ label: "", value: "" }]
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [copiedTip, setCopiedTip] = useState(null);

  // Pre-fill email if navigated from the Customers page (?to=user@example.com)
  useEffect(() => {
    const prefilledEmail = searchParams.get("to");
    if (prefilledEmail) {
      setForm((prev) => ({ ...prev, targetMode: "single", targetEmail: prefilledEmail }));
    }
  }, [searchParams]);

  // Clear messages after a few seconds
  useEffect(() => {
    if (error || successMsg) {
      const timer = setTimeout(() => {
        setError(null);
        setSuccessMsg(null);
      }, error ? 6000 : 7000);
      return () => clearTimeout(timer);
    }
  }, [error, successMsg]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // Append the snippet to the field, and copy it for convenience
  const handleInsertOrCopy = (snippet, field, tipKey) => {
    handleChange(field, form[field] ? `${form[field]}${snippet}` : snippet);
    navigator.clipboard?.writeText(snippet).catch(() => {});
    setCopiedTip(tipKey);
    setTimeout(() => setCopiedTip(null), 1500);
  };

  // Detail rows
  const addDetailRow = () => setDetails((prev) => [...prev, { label: "", value: "" }]);
  const updateDetailRow = (index, field, value) =>
    setDetails((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  const removeDetailRow = (index) => setDetails((prev) => prev.filter((_, i) => i !== index));

  const handleFormSubmit = (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (form.targetMode === "single" && !form.targetEmail.trim()) {
      setError("Please enter a recipient email address.");
      return;
    }

    if ((form.ctaText.trim() && !form.ctaUrl.trim()) || (!form.ctaText.trim() && form.ctaUrl.trim())) {
      setError("Both CTA Button Text and CTA Button URL are required to display the button.");
      return;
    }

    if (!form.subject.trim() || !form.title.trim() || !hasText(form.body)) {
      setError("Subject, title, and body are required.");
      return;
    }

    // Sending to everyone needs a confirmation first
    if (form.targetMode === "all") {
      confirmModal.current?.showModal();
      return;
    }

    executeSend();
  };

  const executeSend = async () => {
    if (confirmModal.current?.open) confirmModal.current.close();

    setSending(true);
    setError(null);
    setSuccessMsg(null);

    // Skip empty detail rows
    const validDetails = details.filter((d) => d.label.trim() !== "" || d.value.trim() !== "");

    const payload = {
      targetEmail: form.targetMode === "all" ? "all" : form.targetEmail.trim(),
      subject: form.subject.trim(),
      preheader: form.preheader.trim() || form.subject.trim(),
      topLabel: form.topLabel.trim() || "Announcement",
      eyebrow: form.eyebrow.trim() || "NOVEL ANGEL UPDATE",
      title: form.title.trim(),
      body: toEmailHtml(form.body),
      details: validDetails,
      ctaText: form.ctaText.trim() || undefined,
      ctaUrl: form.ctaUrl.trim() || undefined,
      showFeatures: form.showFeatures,
      footnote: form.footnote,
    };

    try {
      const res = await api.post("/user/send-email", payload, {
        headers: { Authorization: `Bearer ${auth?.token}` },
      });

      setSuccessMsg(res.data.message || "Email sent successfully!");
      // Keep target mode and default labels, clear the content fields
      setForm((prev) => ({
        ...INITIAL_FORM,
        targetMode: prev.targetMode,
        targetEmail: prev.targetMode === "single" ? prev.targetEmail : "",
      }));
      setDetails([]);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.error || "Failed to send email.");
    } finally {
      setSending(false);
    }
  };

  // Same HTML that gets sent, so the preview matches the inbox
  const emailBodyHtml = useMemo(() => toEmailHtml(form.body), [form.body]);

  const previewDetails = details.filter((d) => d.label.trim() !== "" || d.value.trim() !== "");
  const isBroadcast = form.targetMode === "all";

  // The row of small snippet buttons above a field
  const renderTools = (tools, field) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {tools.map((tool) => (
        <button
          key={tool.key}
          type="button"
          onClick={() => handleInsertOrCopy(tool.snippet, field, tool.key)}
          className={`rounded-full border border-base-content/15 px-3 py-1 text-[11px] font-semibold transition-colors hover:border-gold/50 hover:bg-gold/10 ${tool.tone}`}
          title={`Insert ${tool.label.toLowerCase()} (also copied)`}
        >
          {copiedTip === tool.key ? "✓ Added" : `+ ${tool.label}`}
        </button>
      ))}
    </div>
  );

  return (
    <main className="mx-auto max-w-7xl p-4 pb-28 md:p-6 md:pb-28">
      <style>{EDITOR_CSS}</style>

      {/* Toasts */}
      {(error || successMsg) && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2 px-4 animate__animated animate__fadeInDown min-[993px]:left-[var(--admin-sidebar-w,260px)]">
          {error && (
            <div role="alert" className="alert alert-error pointer-events-auto w-auto max-w-md shadow-lg">
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div role="status" className="alert alert-success pointer-events-auto w-auto max-w-md shadow-lg">
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      <header className="mb-6">
        <h1 className="flex items-center gap-3 font-erica text-3xl tracking-wide text-gold md:text-4xl">
          <MdEmail /> Send Email
        </h1>
        <p className="mt-1 text-sm text-base-content/60">
          Write a branded email to one reader or to everyone, and watch it take shape on the right.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* ───────── Composer ───────── */}
        <form onSubmit={handleFormSubmit} noValidate className="space-y-5 xl:col-span-6">
          {/* Recipients */}
          <section className={`${cardClass} space-y-4`}>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-base-content/60">Recipients</h2>
            <div className="grid grid-cols-2 gap-2 rounded-full border border-base-content/10 bg-base-100 p-1">
              <button
                type="button"
                onClick={() => handleChange("targetMode", "single")}
                aria-pressed={!isBroadcast}
                className={`flex items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold transition-colors ${
                  !isBroadcast ? "bg-gold text-black shadow" : "text-base-content/60 hover:text-base-content"
                }`}
              >
                <BsPerson className="text-lg" /> One reader
              </button>
              <button
                type="button"
                onClick={() => handleChange("targetMode", "all")}
                aria-pressed={isBroadcast}
                className={`flex items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold transition-colors ${
                  isBroadcast ? "bg-red-600 text-white shadow" : "text-base-content/60 hover:text-base-content"
                }`}
              >
                <BsPeople className="text-lg" /> All users
              </button>
            </div>

            {isBroadcast ? (
              <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
                <strong>Broadcast mode.</strong> This email goes out in batches of 15 to{" "}
                <strong>every registered user</strong> with the role <code>user</code>. You&apos;ll be asked to confirm first.
              </div>
            ) : (
              <div>
                <label htmlFor="targetEmail" className={labelClass}>
                  Recipient email <span className="text-error">*</span>
                </label>
                <input
                  id="targetEmail"
                  type="email"
                  required
                  placeholder="reader@example.com"
                  className={inputClass}
                  value={form.targetEmail}
                  onChange={(e) => handleChange("targetEmail", e.target.value)}
                />
              </div>
            )}
          </section>

          {/* Subject */}
          <section className={`${cardClass} space-y-4`}>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-base-content/60">Inbox</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="subject" className={labelClass}>
                  Subject line <span className="text-error">*</span>
                </label>
                <input
                  id="subject"
                  type="text"
                  required
                  placeholder="e.g. Big update on Novel Angel!"
                  className={inputClass}
                  value={form.subject}
                  onChange={(e) => handleChange("subject", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="preheader" className={labelClass}>Preheader (inbox preview)</label>
                <input
                  id="preheader"
                  type="text"
                  placeholder="Defaults to the subject"
                  className={inputClass}
                  value={form.preheader}
                  onChange={(e) => handleChange("preheader", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="topLabel" className={labelClass}>Top-right label</label>
                <input
                  id="topLabel"
                  type="text"
                  placeholder="Announcement"
                  className={inputClass}
                  value={form.topLabel}
                  onChange={(e) => handleChange("topLabel", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="eyebrow" className={labelClass}>Eyebrow (gold kicker)</label>
                <input
                  id="eyebrow"
                  type="text"
                  placeholder="NOVEL ANGEL UPDATE"
                  className={inputClass}
                  value={form.eyebrow}
                  onChange={(e) => handleChange("eyebrow", e.target.value)}
                />
              </div>
            </div>
          </section>

          {/* Message */}
          <section className={`${cardClass} space-y-5`}>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-base-content/60">Message</h2>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="title" className="text-sm font-semibold">
                  Headline (HTML allowed) <span className="text-error">*</span>
                </label>
                {renderTools(TITLE_TOOLS, "title")}
              </div>
              <input
                id="title"
                type="text"
                required
                placeholder='e.g. New Features<br><span style="color:#E4883E;">Now Live</span>'
                className={inputClass}
                value={form.title}
                onChange={(e) => handleChange("title", e.target.value)}
              />
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-sm font-semibold">
                  Body <span className="text-error">*</span>
                </span>
                <span className="text-xs text-base-content/50">Select text to bold it, colour it or add a link.</span>
              </div>
              <div className="email-editor rounded-2xl border border-base-content/15 transition-colors">
                <ReactQuill
                  theme="snow"
                  value={form.body}
                  onChange={(value) => handleChange("body", value)}
                  modules={QUILL_MODULES}
                  formats={QUILL_FORMATS}
                  placeholder="Write your message here. Press Enter for a new paragraph."
                />
              </div>
            </div>

            {/* Details rows */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">
                  Details table <span className="font-normal text-base-content/50">(optional)</span>
                </span>
                <button type="button" onClick={addDetailRow} className="btn btn-sm gap-1 rounded-full btn-outline">
                  <MdAdd /> Add row
                </button>
              </div>
              {details.map((row, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Label (e.g. Bonus)"
                    aria-label={`Row ${index + 1} label`}
                    className="input input-sm input-bordered min-w-0 flex-1 rounded-xl focus:border-gold focus:outline-none"
                    value={row.label}
                    onChange={(e) => updateDetailRow(index, "label", e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Value (e.g. 50 coins)"
                    aria-label={`Row ${index + 1} value`}
                    className="input input-sm input-bordered min-w-0 flex-1 rounded-xl focus:border-gold focus:outline-none"
                    value={row.value}
                    onChange={(e) => updateDetailRow(index, "value", e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => removeDetailRow(index)}
                    className="btn btn-circle btn-ghost btn-sm text-error"
                    aria-label="Remove row"
                  >
                    <MdDeleteOutline className="text-lg" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Button & footer */}
          <section className={`${cardClass} space-y-4`}>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-base-content/60">Button &amp; footer</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="ctaText" className={labelClass}>Button text (optional)</label>
                <input
                  id="ctaText"
                  type="text"
                  placeholder="e.g. START READING"
                  className={inputClass}
                  value={form.ctaText}
                  onChange={(e) => handleChange("ctaText", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="ctaUrl" className={labelClass}>Button URL (optional)</label>
                <input
                  id="ctaUrl"
                  type="url"
                  placeholder="https://novelangel.com/novels"
                  className={inputClass}
                  value={form.ctaUrl}
                  onChange={(e) => handleChange("ctaUrl", e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="footnote" className={labelClass}>Footnote (above the sign-off)</label>
              <input
                id="footnote"
                type="text"
                className={inputClass}
                value={form.footnote}
                onChange={(e) => handleChange("footnote", e.target.value)}
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-base-content/10 bg-base-100 p-4">
              <span className="text-sm">
                Add the three-column <span className="font-semibold">&ldquo;Stories worth getting lost in&rdquo;</span> strip
              </span>
              <input
                type="checkbox"
                className="toggle toggle-warning"
                checked={form.showFeatures}
                onChange={(e) => handleChange("showFeatures", e.target.checked)}
              />
            </label>
          </section>

          {/* Send: fixed to the bottom of the screen, beside the sidebar on desktop */}
          <div
            className={`fixed inset-x-0 bottom-0 z-20 border-t bg-base-100/90 px-4 py-3 backdrop-blur md:px-6 min-[993px]:left-[var(--admin-sidebar-w,260px)] ${
              isBroadcast ? "border-red-500/30" : "border-base-content/10"
            }`}
          >
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
              <div className="hidden min-w-0 sm:block">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
                  {isBroadcast ? "Broadcast" : "Sending to"}
                </p>
                <p className={`truncate text-sm font-semibold ${isBroadcast ? "text-red-400" : ""}`}>
                  {isBroadcast ? "All registered users" : form.targetEmail.trim() || "No recipient yet"}
                </p>
              </div>
              <button
                type="submit"
                disabled={sending}
                className={`btn w-full gap-2 rounded-full border-none text-base font-bold shadow-lg sm:w-auto sm:min-w-64 ${
                  isBroadcast ? "bg-red-600 text-white hover:bg-red-700" : "bg-gold text-black hover:bg-gold/90"
                }`}
              >
                {sending ? (
                  <>
                    <span className="loading loading-spinner loading-sm" /> Sending...
                  </>
                ) : (
                  <>
                    <MdSend className="text-lg" />
                    {isBroadcast ? "Send broadcast to all users" : "Send email"}
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* ───────── Live preview ───────── */}
        <div className="xl:sticky xl:top-4 xl:col-span-6 xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-base-content/60">
            <MdVisibility className="text-base text-gold" /> Live preview
          </div>

          <div
            className="rounded-xl border border-[#1F2335] overflow-hidden shadow-2xl"
            style={{ background: "#0A0C14" }}
          >
            {/* Simulated Inbox Meta Bar */}
            <div className="px-5 py-3 bg-[#111422] border-b border-[#1F2335] text-xs space-y-1">
              <div className="flex justify-between gap-4">
                <span className="text-gray-400 truncate">
                  <strong className="text-gray-300">To:</strong>{" "}
                  {form.targetMode === "all"
                    ? "All Registered Users (role: user)"
                    : form.targetEmail || "—"}
                </span>
                <span className="text-[#6C7188] shrink-0">noreply@novelangel.com</span>
              </div>
              <div className="text-gray-200 font-semibold truncate">
                {form.subject || "Subject Line"}
              </div>
            </div>

            {/* Email Body Container */}
            <div className="px-8 py-8 text-left" style={{ background: "#0A0C14" }}>
              {/* Top Bar */}
              <div className="flex items-center justify-between pb-5 border-b border-[#1F2335]">
                <img
                  src="https://novel-angel.s3.sa-east-1.amazonaws.com/novelangelNewLogoCompressedNB.png"
                  alt="Novel Angel"
                  className="h-9 w-auto object-contain"
                />
                {form.topLabel && (
                  <span
                    className="text-[10px] uppercase tracking-[2px]"
                    style={{ color: "#6C7188" }}
                  >
                    {form.topLabel}
                  </span>
                )}
              </div>

              {/* Main Content */}
              <div className="pt-9">
                {form.eyebrow && (
                  <div
                    className="text-[10px] uppercase tracking-[3px] pb-4"
                    style={{ color: "#E4883E" }}
                  >
                    {form.eyebrow}
                  </div>
                )}

                <h1
                  className="m-0 mb-5 text-3xl font-normal leading-tight"
                  style={{
                    fontFamily: "Georgia, 'Times New Roman', serif",
                    color: "#F5F2EA",
                  }}
                  dangerouslySetInnerHTML={{
                    __html: form.title || 'Headline <span style="color:#E4883E;">Preview</span>',
                  }}
                />

                <div
                  className="text-[15px] leading-relaxed"
                  style={{
                    fontFamily: "Helvetica, Arial, sans-serif",
                    color: "#A4A8BD",
                  }}
                  dangerouslySetInnerHTML={{
                    __html:
                      emailBodyHtml || '<p style="margin:0;color:#6C7188;">Your email body message will appear here...</p>',
                  }}
                />
              </div>

              {/* Details Table */}
              {previewDetails.length > 0 && (
                <div className="pt-6">
                  {previewDetails.map((d, i) => (
                    <div
                      key={i}
                      className={`flex justify-between items-center py-3 text-xs border-t border-[#1F2335] ${
                        i === previewDetails.length - 1 ? "border-b border-[#1F2335]" : ""
                      }`}
                    >
                      <span style={{ color: "#6C7188" }}>{d.label}</span>
                      <span style={{ color: "#EDEAE3" }}>{d.value}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* CTA Button */}
              {form.ctaText && form.ctaUrl && (
                <div className="pt-7">
                  <span
                    className="inline-block px-7 py-3.5 rounded-md text-xs font-bold uppercase tracking-[2px]"
                    style={{ background: "#E4883E", color: "#0A0C14" }}
                  >
                    {form.ctaText}
                  </span>
                </div>
              )}

              {/* Features Strip */}
              {form.showFeatures && (
                <div className="pt-9 mt-9 border-t border-[#1F2335]">
                  <h2
                    className="text-lg font-normal mb-2"
                    style={{
                      fontFamily: "Georgia, 'Times New Roman', serif",
                      color: "#F5F2EA",
                    }}
                  >
                    Stories worth getting lost in
                  </h2>
                  <p className="text-xs leading-relaxed mb-5" style={{ color: "#A4A8BD" }}>
                    Romance, fantasy, adventure, or thrilling plot twists, there is always another
                    story waiting for you.
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      ["01", "Endless stories", "Explore across every genre."],
                      ["02", "New discoveries", "Find your next favourite read."],
                      ["03", "Made for you", "A reading experience you’ll love."],
                    ].map(([n, h, p]) => (
                      <div key={n}>
                        <div
                          className="text-xs pb-1"
                          style={{ fontFamily: "Georgia, serif", color: "#E4883E" }}
                        >
                          {n}
                        </div>
                        <div className="text-xs pb-1" style={{ color: "#EDEAE3" }}>
                          {h}
                        </div>
                        <div className="text-[11px] leading-snug" style={{ color: "#6C7188" }}>
                          {p}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sign-Off */}
              <div className="pt-9 text-xs leading-relaxed" style={{ color: "#6C7188" }}>
                {form.footnote && <p className="mb-4">{form.footnote}</p>}
                <span style={{ color: "#A4A8BD" }}>With care,</span>
                <br />
                <span
                  className="text-sm"
                  style={{ fontFamily: "Georgia, serif", color: "#EDEAE3" }}
                >
                  The Novel Angel Team
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Broadcast confirmation: bottom sheet on phones */}
      <dialog ref={confirmModal} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-t-3xl border border-red-500/40 sm:rounded-3xl">
          <h3 className="font-erica text-xl tracking-wide text-red-400">Send to everyone?</h3>
          <p className="py-3 text-sm text-base-content/70">
            You&apos;re about to send <strong className="text-base-content">&ldquo;{form.subject}&rdquo;</strong> to{" "}
            <strong className="text-red-400">all registered users</strong>. This can&apos;t be undone.
          </p>
          <div className="modal-action">
            <button type="button" onClick={() => confirmModal.current?.close()} className="btn btn-ghost rounded-full" disabled={sending}>
              Cancel
            </button>
            <button type="button" onClick={executeSend} className="btn rounded-full border-none bg-red-600 text-white hover:bg-red-700" disabled={sending}>
              Yes, send to all
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button aria-label="Close">close</button></form>
      </dialog>
    </main>
  );
}

export default SendEmail;