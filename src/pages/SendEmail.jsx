import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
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

function SendEmail() {
  const { auth } = useAuth();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState(INITIAL_FORM);
  const [details, setDetails] = useState([]); // [{ label: "", value: "" }]
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
	const [copiedTip, setCopiedTip] = useState(null);

  // Pre-fill email if navigated from Customers page (?to=user@example.com)
  useEffect(() => {
    const prefilledEmail = searchParams.get("to");
    if (prefilledEmail) {
      setForm((prev) => ({
        ...prev,
        targetMode: "single",
        targetEmail: prefilledEmail,
      }));
    }
  }, [searchParams]);

	const handleInsertOrCopy = (snippet, field, tipKey) => {
  // Append the snippet straight into the target field
		handleChange(field, form[field] ? `${form[field]}${snippet}` : snippet);

		// Also copy to clipboard for convenience
		navigator.clipboard?.writeText(snippet);
		setCopiedTip(tipKey);
		setTimeout(() => setCopiedTip(null), 1500);
	};

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // Dynamic detail rows helpers
  const addDetailRow = () => {
    setDetails((prev) => [...prev, { label: "", value: "" }]);
  };

  const updateDetailRow = (index, field, value) => {
    setDetails((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  };

  const removeDetailRow = (index) => {
    setDetails((prev) => prev.filter((_, i) => i !== index));
  };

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

    if (!form.subject.trim() || !form.title.trim() || !form.body.trim()) {
      setError("Subject, title, and body are required.");
      return;
    }

    // If sending to ALL users, open safety confirmation modal first
    if (form.targetMode === "all") {
      document.getElementById("confirm-broadcast-modal").showModal();
      return;
    }

    executeSend();
  };

  const executeSend = async () => {
    const modal = document.getElementById("confirm-broadcast-modal");
    if (modal?.open) modal.close();

    setSending(true);
    setError(null);
    setSuccessMsg(null);

    // Filter out empty detail rows
    const validDetails = details.filter(
      (d) => d.label.trim() !== "" || d.value.trim() !== ""
    );

    const payload = {
      targetEmail: form.targetMode === "all" ? "all" : form.targetEmail.trim(),
      subject: form.subject.trim(),
      preheader: form.preheader.trim() || form.subject.trim(),
      topLabel: form.topLabel.trim() || "Announcement",
      eyebrow: form.eyebrow.trim() || "NOVEL ANGEL UPDATE",
      title: form.title.trim(),
      body: form.body,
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
      // Keep target mode & default labels intact, clear content fields
      setForm((prev) => ({
        ...INITIAL_FORM,
        targetMode: prev.targetMode,
        targetEmail: prev.targetMode === "single" ? prev.targetEmail : "",
      }));
      setDetails([]);
      setTimeout(() => setSuccessMsg(null), 7000);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to send email."
      );
    } finally {
      setSending(false);
    }
  };

  // Format plain text newlines for the live preview (mirrors backend logic)
  const getPreviewBodyHtml = () => {
    if (!form.body.trim()) {
      return `<p style="margin:0;color:#6C7188;">Your email body message will appear here...</p>`;
    }
    const hasHtmlTags = /<[a-z][\s\S]*>/i.test(form.body);
    if (hasHtmlTags) return form.body;
    return form.body
      .split(/\n{2,}/)
      .map(
        (para) =>
          `<p style="margin:0 0 12px;">${para
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\n/g, "<br>")}</p>`
      )
      .join("");
  };

  const previewDetails = details.filter(
    (d) => d.label.trim() !== "" || d.value.trim() !== ""
  );

  return (
    <main className="main-container p-4">
      <div className="main-title mb-6 flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="text-xl font-bold text-[#E4883E] flex items-center gap-2">
            <MdEmail className="text-2xl" /> Send Email
          </h3>
          <p className="text-gray-400 text-sm mt-1">
            Compose and send branded editorial emails to a specific reader or all users.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error mb-6">
          <svg
            className="h-6 w-6 shrink-0 stroke-current"
            fill="none"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div role="alert" className="alert alert-success mb-6">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6 shrink-0 stroke-current"
            fill="none"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Email Composer Form */}
        <form
          onSubmit={handleFormSubmit}
          className="xl:col-span-6 bg-gray-900 border border-gray-700 rounded-xl p-6 space-y-5 shadow-xl"
        >
          {/* Recipient Mode */}
          <div className="form-control">
            <label className="label text-xs uppercase tracking-wider text-gray-400">
              Recipients
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleChange("targetMode", "single")}
                className={`btn btn-sm h-11 flex items-center gap-2 ${
                  form.targetMode === "single"
                    ? "bg-[#E4883E] text-black hover:bg-[#d67a31] border-none"
                    : "btn-outline border-gray-600 text-gray-300"
                }`}
              >
                <BsPerson className="text-lg" /> Specific Email
              </button>
              <button
                type="button"
                onClick={() => handleChange("targetMode", "all")}
                className={`btn btn-sm h-11 flex items-center gap-2 ${
                  form.targetMode === "all"
                    ? "bg-red-600 text-white hover:bg-red-700 border-none"
                    : "btn-outline border-gray-600 text-gray-300"
                }`}
              >
                <BsPeople className="text-lg" /> All Users
              </button>
            </div>
          </div>

          {form.targetMode === "single" ? (
            <div className="form-control">
              <label className="label text-xs text-gray-300">
                Recipient Email <span className="text-red-400">*</span>
              </label>
              <input
                type="email"
                required
                placeholder="reader@example.com"
                className="input input-bordered bg-gray-800 text-white border-gray-600"
                value={form.targetEmail}
                onChange={(e) => handleChange("targetEmail", e.target.value)}
              />
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-xs text-red-300">
              <strong>Broadcast Mode:</strong> This email will be sent in batches of 15 to{" "}
              <strong>all registered users</strong> with role <code>user</code>. You will be asked
              to confirm before sending.
            </div>
          )}

          {/* Subject & Preheader */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label text-xs text-gray-300">
                Subject Line <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Big Update on Novel Angel!"
                className="input input-bordered bg-gray-800 text-white border-gray-600"
                value={form.subject}
                onChange={(e) => handleChange("subject", e.target.value)}
              />
            </div>

            <div className="form-control">
              <label className="label text-xs text-gray-300">
                Preheader (Inbox Preview)
              </label>
              <input
                type="text"
                placeholder="Defaults to subject if empty"
                className="input input-bordered bg-gray-800 text-white border-gray-600"
                value={form.preheader}
                onChange={(e) => handleChange("preheader", e.target.value)}
              />
            </div>
          </div>

          {/* Top Label & Eyebrow */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label text-xs text-gray-300">
                Top-Right Label
              </label>
              <input
                type="text"
                placeholder="Announcement"
                className="input input-bordered bg-gray-800 text-white border-gray-600"
                value={form.topLabel}
                onChange={(e) => handleChange("topLabel", e.target.value)}
              />
            </div>

            <div className="form-control">
              <label className="label text-xs text-gray-300">
                Eyebrow (Gold Kicker)
              </label>
              <input
                type="text"
                placeholder="NOVEL ANGEL UPDATE"
                className="input input-bordered bg-gray-800 text-white border-gray-600"
                value={form.eyebrow}
                onChange={(e) => handleChange("eyebrow", e.target.value)}
              />
            </div>
          </div>

          {/* Headline Title */}
          {/* Headline Title */}
						<div className="form-control">
							<div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
								<label className="text-xs text-gray-300">
									Email Headline (HTML allowed) <span className="text-red-400">*</span>
								</label>
								<div className="flex items-center gap-1.5">
									<button
										type="button"
										onClick={() =>
											handleInsertOrCopy('<span style="color:#E4883E;">text</span>', "title", "goldTitle")
										}
										className="btn btn-xs btn-ghost border border-gray-700 text-[11px] font-normal text-[#E4883E] hover:bg-[#E4883E]/15"
										title="Insert & copy gold highlight span"
									>
										{copiedTip === "goldTitle" ? "✓ Added" : "+ Gold Text"}
									</button>
									<button
										type="button"
										onClick={() => handleInsertOrCopy("<br>", "title", "brTitle")}
										className="btn btn-xs btn-ghost border border-gray-700 text-[11px] font-normal text-gray-300 hover:bg-gray-700"
										title="Insert line break"
									>
										{copiedTip === "brTitle" ? "✓ Added" : "+ Line Break"}
									</button>
								</div>
							</div>
							<input
								type="text"
								required
								placeholder='e.g., New Features<br><span style="color:#E4883E;">Now Live</span>'
								className="input input-bordered bg-gray-800 text-white border-gray-600"
								value={form.title}
								onChange={(e) => handleChange("title", e.target.value)}
							/>
						</div>

{/* Body */}
          <div className="form-control">
            <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
              <label className="text-xs text-gray-300">
                Body Message <span className="text-red-400">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleInsertOrCopy('<strong style="color:#F5F2EA;">text</strong>', "body", "boldBody")
                  }
                  className="btn btn-xs btn-ghost border border-gray-700 text-[11px] font-normal text-gray-200 hover:bg-gray-700"
                >
                  {copiedTip === "boldBody" ? "✓ Added" : "+ Bold"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleInsertOrCopy('<span style="color:#E4883E;">text</span>', "body", "goldBody")
                  }
                  className="btn btn-xs btn-ghost border border-gray-700 text-[11px] font-normal text-[#E4883E] hover:bg-[#E4883E]/15"
                >
                  {copiedTip === "goldBody" ? "✓ Added" : "+ Gold"}
                </button>
                <button
  type="button"
  onClick={() =>
    handleInsertOrCopy(
      '<a href="https://novelangel.com" style="color:#38BDF8;text-decoration:underline;">Link text</a>',
      "body",
      "linkBody"
    )
  }
  className="btn btn-xs btn-ghost border border-gray-700 text-[11px] font-normal text-sky-400 hover:bg-sky-500/15"
>
  {copiedTip === "linkBody" ? "✓ Added" : "+ Link"}
</button>
              </div>
            </div>
            <textarea
              required
              rows={6}
              placeholder="Write your message here... Separate paragraphs with a blank line."
              className="textarea textarea-bordered bg-gray-800 text-white border-gray-600 leading-relaxed"
              value={form.body}
              onChange={(e) => handleChange("body", e.target.value)}
            />
          </div>

          {/* Details Key/Value Table Rows */}
          <div className="form-control space-y-2">
            <div className="flex items-center justify-between">
              <label className="label text-xs text-gray-300 p-0">
                Details Table Rows (Optional)
              </label>
              <button
                type="button"
                onClick={addDetailRow}
                className="btn btn-xs btn-outline border-[#E4883E] text-[#E4883E] hover:bg-[#E4883E] hover:text-black"
              >
                <MdAdd className="text-sm" /> Add Row
              </button>
            </div>

            {details.map((row, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Label (e.g., Bonus)"
                  className="input input-sm input-bordered bg-gray-800 text-white border-gray-600 flex-1"
                  value={row.label}
                  onChange={(e) => updateDetailRow(index, "label", e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Value (e.g., 50 Coins)"
                  className="input input-sm input-bordered bg-gray-800 text-white border-gray-600 flex-1"
                  value={row.value}
                  onChange={(e) => updateDetailRow(index, "value", e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => removeDetailRow(index)}
                  className="btn btn-sm btn-ghost text-red-400 hover:bg-red-500/20 px-2"
                  aria-label="Remove row"
                >
                  <MdDeleteOutline className="text-lg" />
                </button>
              </div>
            ))}
          </div>

          {/* CTA Button */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-control">
              <label className="label text-xs text-gray-300">
                CTA Button Text (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., START READING"
                className="input input-bordered bg-gray-800 text-white border-gray-600"
                value={form.ctaText}
                onChange={(e) => handleChange("ctaText", e.target.value)}
              />
            </div>

            <div className="form-control">
              <label className="label text-xs text-gray-300">
                CTA Button URL (Optional)
              </label>
              <input
                type="url"
                placeholder="https://novelangel.com/novels"
                className="input input-bordered bg-gray-800 text-white border-gray-600"
                value={form.ctaUrl}
                onChange={(e) => handleChange("ctaUrl", e.target.value)}
              />
            </div>
          </div>

          {/* Footnote */}
          <div className="form-control">
            <label className="label text-xs text-gray-300">
              Footnote (Above Sign-Off)
            </label>
            <input
              type="text"
              className="input input-bordered bg-gray-800 text-white border-gray-600"
              value={form.footnote}
              onChange={(e) => handleChange("footnote", e.target.value)}
            />
          </div>

          {/* Show Features Toggle */}
          <div className="form-control">
            <label className="label cursor-pointer justify-start gap-3">
              <input
                type="checkbox"
                className="checkbox checkbox-warning checkbox-sm"
                checked={form.showFeatures}
                onChange={(e) => handleChange("showFeatures", e.target.checked)}
              />
              <span className="label-text text-gray-300 text-sm">
                Include the 3-column &ldquo;Stories worth getting lost in&rdquo; feature strip
              </span>
            </label>
          </div>

          {/* Submit */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={sending}
              className={`btn w-full font-bold tracking-wider border-none ${
                form.targetMode === "all"
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-[#E4883E] hover:bg-[#d67a31] text-black"
              }`}
            >
              {sending ? (
                <>
                  <span className="loading loading-spinner loading-sm"></span>
                  Sending...
                </>
              ) : (
                <>
                  <MdSend className="text-lg" />
                  {form.targetMode === "all"
                    ? "Send Broadcast to All Users"
                    : "Send Email"}
                </>
              )}
            </button>
          </div>
        </form>

        {/* RIGHT COLUMN: Live Editorial Email Preview */}
        <div className="xl:col-span-6 sticky top-6">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-gray-400 mb-3">
            <MdVisibility className="text-base text-[#E4883E]" /> Live Preview (matches emailService.js)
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
                  dangerouslySetInnerHTML={{ __html: getPreviewBodyHtml() }}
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
              {form.ctaText && (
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

      {/* Broadcast Confirmation Modal */}
      <dialog id="confirm-broadcast-modal" className="modal">
        <div className="modal-box bg-gray-900 border border-red-500/40 space-y-4">
          <h3 className="font-bold text-xl text-red-400">Confirm Broadcast Email</h3>
          <p className="text-sm text-gray-300">
            You are about to send{" "}
            <strong className="text-white">&ldquo;{form.subject}&rdquo;</strong> to{" "}
            <strong className="text-red-400">all registered users</strong>. This action cannot be
            undone.
          </p>
          <div className="modal-action">
            <button
              type="button"
              onClick={executeSend}
              className="btn bg-red-600 hover:bg-red-700 text-white border-none"
            >
              Yes, Send to All Users
            </button>
            <button
              type="button"
              onClick={() => document.getElementById("confirm-broadcast-modal").close()}
              className="btn btn-outline"
            >
              Cancel
            </button>
          </div>
        </div>
      </dialog>
    </main>
  );
}

export default SendEmail;