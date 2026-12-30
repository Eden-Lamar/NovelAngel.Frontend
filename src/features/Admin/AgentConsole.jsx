import { useState, useEffect, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { useAuth } from "../../context/AuthContext";
import api from "../../api/axios";
import { startCase } from "lodash";
import ReactQuill, { Quill } from "react-quill";
import "react-quill/dist/quill.snow.css";
import "animate.css";

// Icons
import { RiMagicLine, RiFileUploadFill, RiCloseLine } from "react-icons/ri";
import { GiTwoCoins, GiSpy } from "react-icons/gi";
import {
  FaCheckCircle,
  FaArrowLeft,
  FaLock,
  FaLockOpen,
  FaCloudUploadAlt,
  FaExclamationTriangle,
  FaStop,
} from "react-icons/fa";
import { IoChevronBack } from "react-icons/io5";
import { BsFillFileEarmarkWordFill, BsTranslate } from "react-icons/bs";

// --- QUILL SETUP (matches EditChapter) ---
const Parchment = Quill.import("parchment");
const TightClass = new Parchment.Attributor.Class("tight", "tight", {
  scope: Parchment.Scope.BLOCK,
});
Quill.register(TightClass, true);

const modules = {
  toolbar: [
    [{ header: [1, 2, false] }],
    ["bold", "italic", "underline", "strike"],
    ["blockquote", "code-block"],
    [{ list: "ordered" }, { list: "bullet" }],
    [{ background: [] }], // keeps the highlights the agent adds
    [{ tight: "spacing" }],
    ["clean"],
  ],
  clipboard: { matchVisual: false },
};

const formats = [
  "header", "bold", "italic", "underline", "strike",
  "list", "bullet", "blockquote", "code-block",
  "background", "tight",
];

const COIN_OPTIONS = [10, 20, 30, 40, 50, 60];

// Chapters 1-3 are free. Every chapter after that is locked at the default price.
const FREE_CHAPTERS = 3;
const DEFAULT_COIN_COST = 20;

// --- VALIDATION SCHEMA FOR PUBLISHING ---
const publishSchema = yup.object().shape({
  isLocked: yup.boolean().default(true),
  coinCost: yup.number().when("isLocked", {
    is: true,
    then: (schema) => schema.required("Coin cost is required").oneOf(COIN_OPTIONS),
    otherwise: (schema) => schema.notRequired().transform(() => 0),
  }),
});

// Dark, page-like skin for Quill, with paragraph numbers in the margin
// so the admin can cross-reference the Chinese and English side by side.
const editorStyles = `
.agent-editor .ql-toolbar.ql-snow { position: sticky; top: 0; z-index: 10; border: 0; border-bottom: 1px solid oklch(var(--bc) / 0.1); background: oklch(var(--b2)); border-radius: 1.5rem 1.5rem 0 0; padding: 10px 16px; }
.agent-editor .ql-container.ql-snow { border: 0; font-size: 1.125rem; }
.agent-editor .ql-editor { min-height: 60vh; max-width: 46rem; margin: 0 auto; padding: 2rem 1.25rem 4rem 3.5rem; line-height: 1.8; color: oklch(var(--bc)); counter-reset: quill-paragraph; }
.agent-editor .ql-editor.ql-blank::before { color: oklch(var(--bc) / 0.35); font-style: normal; left: 3.5rem; right: 1.25rem; }
.agent-editor .ql-editor > p { position: relative; }
.agent-editor .ql-editor > p:not(:has(> br:only-child)):not(:empty) { counter-increment: quill-paragraph; }
.agent-editor .ql-editor > p:not(:has(> br:only-child)):not(:empty)::before { content: counter(quill-paragraph); position: absolute; left: -2.75rem; top: 0; width: 2rem; text-align: right; font-size: 0.75rem; line-height: 2.7; font-weight: 700; color: oklch(var(--bc) / 0.3); user-select: none; }
.agent-editor .ql-snow .ql-stroke { stroke: oklch(var(--bc) / 0.65); }
.agent-editor .ql-snow .ql-fill { fill: oklch(var(--bc) / 0.65); }
.agent-editor .ql-snow .ql-picker { color: oklch(var(--bc) / 0.65); }
.agent-editor .ql-snow .ql-picker-options { background: oklch(var(--b3)); border-color: oklch(var(--bc) / 0.15); }
.agent-editor .ql-snow.ql-toolbar button:hover .ql-stroke, .agent-editor .ql-snow.ql-toolbar button.ql-active .ql-stroke, .agent-editor .ql-snow .ql-picker-label:hover .ql-stroke { stroke: #E4883E; }
.agent-editor .ql-snow.ql-toolbar button:hover .ql-fill, .agent-editor .ql-snow.ql-toolbar button.ql-active .ql-fill { fill: #E4883E; }
.agent-editor .ql-snow .ql-picker-label:hover, .agent-editor .ql-snow .ql-picker-item:hover, .agent-editor .ql-snow .ql-picker-item.ql-selected { color: #E4883E; }
.agent-editor .ql-toolbar button.ql-tight { width: auto; font-size: 12px; font-weight: 600; color: oklch(var(--bc) / 0.65); }
.agent-editor .ql-toolbar button.ql-tight::after { content: "Tight"; }
.agent-editor .ql-toolbar button.ql-tight.ql-active { color: #E4883E; }
`;

// Quality score tones (static strings so Tailwind can see them)
const SCORE_TONES = {
  good: {
    box: "border-success/30 bg-success/10",
    text: "text-success",
    bar: "progress-success",
    note: "Excellent translation. Structure and glossary adherence are optimal.",
  },
  okay: {
    box: "border-warning/30 bg-warning/10",
    text: "text-warning",
    bar: "progress-warning",
    note: "Average translation. Some structure or glossary adherence issues.",
  },
  poor: {
    box: "border-error/30 bg-error/10",
    text: "text-error",
    bar: "progress-error",
    note: "Warning: review required before publishing.",
  },
};

const STEPS = [
  { n: 1, label: "Source" },
  { n: 2, label: "Review & publish" },
];

// Quill gives "<p><br></p>" for an empty editor, so check for real text
const hasText = (html) => html.replace(/<[^>]*>/g, "").trim().length > 0;
const countParagraphs = (html) => (html.match(/<p[^>]*>(?!\s*(?:<br\s*\/?>)?\s*<\/p>)/g) || []).length;
const countWords = (html) => html.replace(/<[^>]*>/g, " ").trim().split(/\s+/).filter(Boolean).length;
const countChars = (html) => html.replace(/<[^>]*>/g, "").replace(/\s/g, "").length;

function AgentConsole() {
  const { bookId } = useParams();
  const { auth } = useAuth();

  // Book State
  const [book, setBook] = useState(null);
  const [loadingBook, setLoadingBook] = useState(true);
  const [nextChapterNo, setNextChapterNo] = useState(1);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Workflow State
  const [step, setStep] = useState(1); // 1 = Raw Input, 2 = Preview/Edit
  const [isTranslating, setIsTranslating] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  // Step 1: Raw Inputs
  const [rawTitle, setRawTitle] = useState("");
  const [rawContent, setRawContent] = useState("");

  // Step 2: Translated Outputs
  const [translatedTitle, setTranslatedTitle] = useState("");
  const [translatedContent, setTranslatedContent] = useState("");
  const [newVocabItems, setNewVocabItems] = useState([]);

  // Vocab upload
  const [vocabFile, setVocabFile] = useState(null);
  const [vocabInputKey, setVocabInputKey] = useState(0);
  const [isUploadingVocab, setIsUploadingVocab] = useState(false);
  const [uploadStats, setUploadStats] = useState(null);
  const [uploadError, setUploadError] = useState(null);

  // Quality score
  const [qualityScore, setQualityScore] = useState(null);
  const [scoreReasons, setScoreReasons] = useState([]);

  // Publish warning (the modal itself is opened through its ref)
  const [pendingPublishData, setPendingPublishData] = useState(null);

  const warningModal = useRef(null);
  const vocabModal = useRef(null);

  // Stored so the Stop button can cancel the in-flight request
  const abortControllerRef = useRef(null);

  // React Hook Form (monetization settings on step 2)
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(publishSchema),
    defaultValues: { isLocked: true, coinCost: DEFAULT_COIN_COST },
  });
  const isLocked = watch("isLocked");
  const coinCost = watch("coinCost");

  // Stop: kill the request locally, then tell the server to stop spending credits
  const handleAbort = async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsTranslating(false);
    setError("Translation aborted. Credits saved.");

    try {
      await api.post(
        "/agent/abort",
        { bookId: book._id },
        { headers: { Authorization: `Bearer ${auth?.token}` } }
      );
    } catch (err) {
      console.error("Failed to trigger server kill switch:", err);
    }
  };

  // --- Vocab modal ---
  const openVocabModal = () => vocabModal.current?.showModal();
  const closeVocabModal = () => vocabModal.current?.close();
  // Runs however the dialog closes (button, backdrop, Esc)
  const resetVocabModal = () => {
    setUploadStats(null);
    setUploadError(null);
    setVocabFile(null);
    setVocabInputKey((k) => k + 1);
  };

  // AI text -> Quill HTML, with leaked Chinese/Japanese highlighted in red
  const formatContentForEditor = (content) => {
    if (!content) return "";
    let processedContent = content;

    // 1. Wrap plain text in paragraphs first
    const isAlreadyHtml = /<p>|<br>/i.test(processedContent);
    if (!isAlreadyHtml) {
      processedContent = processedContent
        .split(/\r?\n/)
        .map((line) => {
          const trimmed = line.trim();
          return trimmed ? `<p>${trimmed}</p>` : "<p><br></p>";
        })
        .join("");
    }

    // 2. Markdown *italics* -> <em>
    processedContent = processedContent.replace(/(?<!\*)\*([^*\n<]+?)\*(?!\*)/g, "<em>$1</em>");

    // 3. Any Chinese / Japanese characters that slipped through get a red highlight
    processedContent = processedContent.replace(
      /([\u4e00-\u9fa5\u3040-\u309f\u30a0-\u30ff]+)/g,
      `<span class="ql-bg-red" style="background-color: rgb(251, 79, 79); color: black;"><strong>$1</strong></span>`
    );

    return processedContent;
  };

  // Load book details
  useEffect(() => {
    const fetchBookDetails = async () => {
      try {
        const response = await api.get(`/books/${bookId}`);
        const bookData = response.data.data;
        setBook(bookData);
        setNextChapterNo((bookData?.chapters?.length || 0) + 1);
      } catch (err) {
        console.error("Fetch Book Error:", err.message);
        setError("Failed to load book for agent.");
      } finally {
        setLoadingBook(false);
      }
    };
    fetchBookDetails();
  }, [bookId]);

  // Set the lock and price for the chapter being added. This runs again after every
  // publish, so chapter 4 onwards is locked at the default price. The admin can still
  // change it on the review step, and it only resets when the chapter number changes.
  useEffect(() => {
    if (loadingBook) return;
    setValue("isLocked", nextChapterNo > FREE_CHAPTERS);
    setValue("coinCost", DEFAULT_COIN_COST);
  }, [nextChapterNo, loadingBook, setValue]);

  // Toasts dismiss themselves
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => setSuccess(null), 5000);
    return () => clearTimeout(timer);
  }, [success]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 8000);
    return () => clearTimeout(timer);
  }, [error]);

  // --- Translate & preview ---
  const handlePreview = async () => {
    if (!rawTitle.trim() || !hasText(rawContent)) {
      setError("Raw title and content are required to translate.");
      return;
    }

    setIsTranslating(true);
    setError(null);

    // Fresh controller for this request
    abortControllerRef.current = new AbortController();

    try {
      const response = await api.post(
        "/agent/preview",
        { bookId: book._id, rawTitle, rawContent },
        { signal: abortControllerRef.current.signal }
      );

      const {
        translatedTitle: tTitle,
        translatedContent: tContent,
        newVocabItems: vocab,
        qualityScore: qScore,
        scoreReasons: qReasons,
      } = response.data.data;

      setTranslatedTitle(tTitle);
      setTranslatedContent(formatContentForEditor(tContent));
      setNewVocabItems(vocab || []);
      setQualityScore(qScore);
      setScoreReasons(qReasons || []);
      setStep(2); // move to review
    } catch (err) {
      console.error(err);
      // A user abort is not a real error
      if (err.name === "CanceledError" || err.message === "canceled") {
        setError("Translation aborted by user.");
      } else {
        setError(err.response?.data?.error || "Translation failed. Please try again.");
      }
    } finally {
      setIsTranslating(false);
    }
  };

  // --- Publish ---
  const handlePublish = async (data) => {
    if (!translatedTitle.trim() || !hasText(translatedContent)) {
      warningModal.current?.close();
      setError("Translated title and content cannot be empty.");
      return;
    }

    setIsPublishing(true);
    setError(null);
    setSuccess(null);

    try {
      await api.post(
        "/agent/publish",
        {
          bookId: book._id,
          title: translatedTitle,
          content: translatedContent,
          isLocked: data.isLocked,
          coinCost: data.isLocked ? data.coinCost : 0,
          newVocabItems, // saved to the book glossary
        },
        { headers: { Authorization: `Bearer ${auth?.token}` } }
      );

      // Clear everything and get ready for the next chapter
      setRawTitle("");
      setRawContent("");
      setTranslatedTitle("");
      setTranslatedContent("");
      setNewVocabItems([]);
      setQualityScore(null);
      setScoreReasons([]);
      setNextChapterNo((prev) => prev + 1);
      setStep(1);
      setSuccess("Chapter published 🤘🏼");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to publish chapter.");
    } finally {
      setIsPublishing(false);
      warningModal.current?.close();
    }
  };

  // Low scores need a second confirmation before publishing
  const onPublishAttempt = (data) => {
    if (qualityScore !== null && qualityScore < 80) {
      setPendingPublishData(data);
      warningModal.current?.showModal();
    } else {
      handlePublish(data);
    }
  };

  // --- Vocab upload ---
  const handleVocabUpload = async (e) => {
    e.preventDefault();
    if (!vocabFile) return;

    const formData = new FormData();
    formData.append("file", vocabFile);
    formData.append("bookId", book._id);

    setIsUploadingVocab(true);
    setUploadError(null);
    setUploadStats(null);

    try {
      const response = await api.post("/vocab/import", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
          Authorization: `Bearer ${auth?.token}`,
        },
      });
      setUploadStats(response.data.stats);
      setVocabFile(null);
    } catch (err) {
      setUploadError(err.response?.data?.error || "Upload failed");
    } finally {
      setIsUploadingVocab(false);
    }
  };

  if (loadingBook) {
    return (
      <main className="mx-auto max-w-7xl p-4 md:p-6">
        <div className="skeleton mb-6 h-60 w-full rounded-3xl" />
        <div className="grid gap-6 xl:grid-cols-[22rem_1fr]">
          <div className="skeleton h-72 rounded-3xl" />
          <div className="skeleton h-[32rem] rounded-3xl" />
        </div>
      </main>
    );
  }

  const scoreTone =
    qualityScore === null ? null : qualityScore >= 80 ? SCORE_TONES.good : qualityScore >= 60 ? SCORE_TONES.okay : SCORE_TONES.poor;
  const isCritical = qualityScore !== null && qualityScore < 20;

  // --- Small render helpers (plain functions, not components) ---
  const renderStepper = () => (
    <ol className="flex items-center gap-3">
      {STEPS.map((s, i) => {
        const done = s.n < step;
        const active = s.n === step;
        return (
          <li key={s.n} aria-current={active ? "step" : undefined} className="flex items-center gap-3">
            {i > 0 && <span className={`h-px w-6 sm:w-12 ${done || active ? "bg-gold" : "bg-base-content/20"}`} />}
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                active
                  ? "bg-gold text-black ring-4 ring-gold/20"
                  : done
                  ? "bg-success/15 text-success"
                  : "border border-base-content/20 text-base-content/40"
              }`}
            >
              {done ? <FaCheckCircle /> : s.n}
            </span>
            <span className={`text-sm font-semibold ${active ? "text-base-content" : "text-base-content/50"}`}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );

  // The writing page: dark Quill editor with a small stats footer
  const renderEditor = ({ value, onChange, readOnly, placeholder, countLabel, count }) => (
    <div className="min-w-0">
      <div className="rounded-3xl border border-base-content/10 bg-base-200">
        {readOnly && isTranslating && <progress className="progress progress-warning block h-1 w-full rounded-none" />}
        <ReactQuill
          theme="snow"
          value={value}
          onChange={onChange}
          modules={modules}
          formats={formats}
          placeholder={placeholder}
          readOnly={readOnly}
          className="agent-editor"
        />
        <div className="flex justify-between border-t border-base-content/10 px-4 py-2 text-xs text-base-content/50">
          <span>
            {countParagraphs(value)} paragraph{countParagraphs(value) === 1 ? "" : "s"}
          </span>
          <span>
            {count.toLocaleString()} {countLabel}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <main className="mx-auto max-w-7xl p-4 md:p-6">
      <style>{editorStyles}</style>

      {/* Toasts */}
      {(success || error) && (
        <div className="toast toast-top toast-center z-50 animate__animated animate__fadeInDown">
          {success && (
            <div role="status" className="alert alert-success shadow-lg">
              <span>{success}</span>
            </div>
          )}
          {error && (
            <div role="alert" className="alert alert-error shadow-lg">
              <span>{error}</span>
              <button type="button" onClick={() => setError(null)} className="btn btn-ghost btn-xs btn-circle" aria-label="Dismiss">
                <RiCloseLine className="text-lg" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Header */}
      <header className="relative mb-6 overflow-hidden rounded-3xl border border-gold/20 bg-base-200 shadow-2xl">
        {/* the book cover, blurred, gives each book its own colour wash */}
        {book?.bookImage && (
          <img
            src={book.bookImage}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-25 blur-3xl"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-base-200 via-base-200/85 to-base-200/50" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent" />

        <div className="relative p-5 md:p-7">
          {/* Agent name, status and actions */}
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gray-200 text-3xl text-black md:h-16 md:w-16 md:text-4xl">
                <GiSpy className="text-7xl" />
              </span>
              <div className="min-w-0">
                <h1 className="font-erica text-2xl leading-none tracking-wide text-gold md:text-4xl">Translation agent</h1>
                <p className="mt-2 flex items-center gap-2 text-sm text-base-content/60">
                  <span className={`h-2 w-2 rounded-full ${isTranslating || isPublishing ? "animate-pulse bg-gold" : "bg-success"}`} />
                  {isTranslating ? "Translating…" : isPublishing ? "Publishing…" : "Ready"}
                  <span className="text-base-content/30">•</span>
                  Chinese to English
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={openVocabModal}
                className="btn btn-sm gap-2 rounded-full border-none bg-gold text-black hover:bg-gold/90"
              >
                <RiFileUploadFill /> Import vocab
              </button>
              <Link
                to={`/admin/books/${bookId}`}
                className="btn btn-ghost btn-sm gap-2 rounded-full border border-base-content/15 bg-base-100/40 backdrop-blur"
              >
                <FaArrowLeft /> Back to book
              </Link>
            </div>
          </div>

          {/* The book being translated, and where we are */}
          <div className="mt-6 flex flex-col gap-5 rounded-2xl border border-base-content/10 bg-base-100/50 p-4 backdrop-blur md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              {book?.bookImage && (
                <img
                  src={book.bookImage}
                  alt=""
                  className="h-20 w-14 shrink-0 rounded-xl object-cover shadow-xl ring-1 ring-base-content/20"
                />
              )}
              <div className="min-w-0">
                <p className="inline-block rounded-full bg-gold px-3 py-1 text-sm font-bold text-black">
                  Now translating chapter {nextChapterNo}
                </p>
                <h2 className="mt-2 line-clamp-2 text-lg font-bold leading-snug md:text-2xl">{startCase(book?.title)}</h2>
              </div>
            </div>
            <div className="shrink-0">{renderStepper()}</div>
          </div>
        </div>
      </header>

      {/* STEP 1: RAW INPUT */}
      {step === 1 && (
        <div className="grid gap-6 xl:grid-cols-[22rem_1fr] xl:items-start">
          <aside className="xl:sticky xl:top-4">
            <div className="flex flex-col overflow-hidden rounded-3xl border border-base-content/10 bg-base-200 xl:max-h-[calc(100vh-2rem)]">
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
                <div>
                  <label htmlFor="rawTitle" className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <BsTranslate className="text-gold" /> Raw chapter title
                  </label>
                  <input
                    id="rawTitle"
                    type="text"
                    placeholder="Paste the Chinese title here…"
                    value={rawTitle}
                    onChange={(e) => setRawTitle(e.target.value)}
                    disabled={isTranslating}
                    className="input input-bordered w-full rounded-xl font-mono text-sm focus:border-gold focus:outline-none"
                  />
                </div>

                <p className="rounded-2xl bg-base-100/60 p-4 text-xs leading-relaxed text-base-content/60">
                  Paste the raw Chinese chapter on the right. After translating you can review and edit the English before it goes live.
                  Paragraph numbers appear in the margin so you can cross-check the two versions.
                </p>
              </div>

              <div className="flex shrink-0 gap-2 border-t border-base-content/10 p-4">
                <button
                  type="button"
                  onClick={handlePreview}
                  disabled={isTranslating || !rawTitle.trim() || !hasText(rawContent)}
                  className="btn flex-1 gap-2 rounded-full border-none bg-gold text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40"
                >
                  {isTranslating ? (
                    <>
                      <span className="loading loading-spinner loading-sm" /> Running agent…
                    </>
                  ) : (
                    <>
                      <RiMagicLine className="text-xl" /> Translate &amp; preview
                    </>
                  )}
                </button>

                {isTranslating && (
                  <button
                    type="button"
                    onClick={handleAbort}
                    className="btn btn-circle btn-outline btn-error animate__animated animate__rubberBand"
                    title="Abort translation"
                    aria-label="Abort translation"
                  >
                    <FaStop />
                  </button>
                )}
              </div>
            </div>
          </aside>

          {renderEditor({
            value: rawContent,
            onChange: setRawContent,
            readOnly: isTranslating,
            placeholder: "Paste the raw Chinese prose here…",
            countLabel: "characters",
            count: countChars(rawContent),
          })}
        </div>
      )}

      {/* STEP 2: REVIEW & PUBLISH */}
      {step === 2 && (
        <form onSubmit={handleSubmit(onPublishAttempt)} className="animate__animated animate__fadeIn">
          <div className="grid gap-6 xl:grid-cols-[22rem_1fr] xl:items-start">
            <aside className="xl:sticky xl:top-4">
              <div className="flex flex-col overflow-hidden rounded-3xl border border-base-content/10 bg-base-200 xl:max-h-[calc(100vh-2rem)]">
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {/* English title */}
                  <div className="p-5">
                    <label htmlFor="translatedTitle" className="mb-2 flex items-center gap-2 text-sm font-semibold">
                      <FaCheckCircle className="text-success" /> English chapter title
                    </label>
                    <input
                      id="translatedTitle"
                      type="text"
                      value={translatedTitle}
                      onChange={(e) => setTranslatedTitle(e.target.value)}
                      disabled={isPublishing}
                      className="input input-bordered w-full rounded-xl font-semibold focus:border-gold focus:outline-none"
                    />
                  </div>

                  {/* Quality score */}
                  {scoreTone && (
                    <div className="border-t border-base-content/10 p-5">
                      <div className={`rounded-2xl border p-4 ${scoreTone.box}`}>
                        <div className={`flex items-baseline justify-between ${scoreTone.text}`}>
                          <span className="text-sm font-bold">Translation quality</span>
                          <span className="text-2xl font-bold">
                            {qualityScore}
                            <span className="text-sm font-semibold opacity-70">/100</span>
                          </span>
                        </div>
                        <progress className={`progress mt-2 h-1.5 w-full ${scoreTone.bar}`} value={Math.max(0, Math.min(100, qualityScore))} max="100" />
                        <p className="mt-2 text-xs text-base-content/70">{scoreTone.note}</p>
                        {scoreReasons.length > 0 && (
                          <ul className="mt-3 list-inside list-disc space-y-1 text-xs text-base-content/60">
                            {scoreReasons.map((reason, i) => (
                              <li key={i}>{reason}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}

                  {/* New terminology */}
                  <div className="border-t border-base-content/10 p-5">
                    <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                      <BsFillFileEarmarkWordFill className="text-success" /> New terminology
                      {newVocabItems.length > 0 && (
                        <span className="badge badge-success badge-sm font-bold">{newVocabItems.length}</span>
                      )}
                    </h3>
                    {newVocabItems.length > 0 ? (
                      <ul className="max-h-48 space-y-2 overflow-y-auto pr-1 text-sm">
                        {newVocabItems.map((v, i) => (
                          <li key={i} className="flex justify-between gap-3 border-b border-base-content/10 pb-1">
                            <span className="text-base-content/50">{v.original}</span>
                            <span className="text-right font-medium">{v.translation}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs italic text-base-content/50">No new proper nouns were detected in this chapter.</p>
                    )}
                    <p className="mt-3 text-[11px] text-base-content/40">
                      These terms were applied during translation and are saved to the book glossary when you publish.
                    </p>
                  </div>

                  {/* Release settings */}
                  <div className="space-y-4 border-t border-base-content/10 p-5">
                    <label className="flex cursor-pointer items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        {isLocked ? <FaLock className="text-gold" /> : <FaLockOpen className="text-success" />}
                        Premium chapter
                      </span>
                      <input type="checkbox" {...register("isLocked")} className="toggle toggle-warning" disabled={isPublishing} />
                    </label>
                    <p className="text-xs text-base-content/50">
                      {isLocked ? "Readers spend coins to unlock this chapter." : "Free for everyone to read."}
                    </p>
                    <p className="text-xs text-base-content/40">
                      Chapter {nextChapterNo}. Chapters 1–{FREE_CHAPTERS} are free; later chapters lock at {DEFAULT_COIN_COST} coins by default.
                    </p>

                    {isLocked && (
                      <div className="grid grid-cols-3 gap-2">
                        {COIN_OPTIONS.map((cost) => (
                          <button
                            key={cost}
                            type="button"
                            onClick={() => setValue("coinCost", cost, { shouldValidate: true })}
                            disabled={isPublishing}
                            aria-pressed={coinCost === cost}
                            className={`btn btn-sm gap-1 rounded-xl ${
                              coinCost === cost ? "border-none bg-gold text-black hover:bg-gold/90" : "btn-ghost border-base-content/20"
                            }`}
                          >
                            <GiTwoCoins /> {cost}
                          </button>
                        ))}
                      </div>
                    )}
                    {errors.coinCost && <p role="alert" className="text-xs text-error">{errors.coinCost.message}</p>}
                  </div>
                </div>

                {/* Actions stay visible */}
                <div className="flex shrink-0 gap-2 border-t border-base-content/10 p-4">
                  <button type="button" onClick={() => setStep(1)} disabled={isPublishing} className="btn btn-ghost rounded-full gap-1">
                    <IoChevronBack /> Raw
                  </button>
                  <button
                    type="submit"
                    disabled={isPublishing}
                    className="btn flex-1 gap-2 rounded-full border-none bg-gold text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40"
                  >
                    {isPublishing ? (
                      <>
                        <span className="loading loading-spinner loading-sm" /> Publishing…
                      </>
                    ) : (
                      <>
                        <FaCloudUploadAlt className="text-xl" /> Publish chapter
                      </>
                    )}
                  </button>
                </div>
              </div>
            </aside>

            {renderEditor({
              value: translatedContent,
              onChange: setTranslatedContent,
              readOnly: isPublishing,
              placeholder: "",
              countLabel: "words",
              count: countWords(translatedContent),
            })}
          </div>
        </form>
      )}

      {/* Low quality warning (bottom sheet on phones) */}
      <dialog
        ref={warningModal}
        className="modal modal-bottom sm:modal-middle"
        onCancel={(e) => isPublishing && e.preventDefault()}
      >
        <div className={`modal-box rounded-t-3xl border sm:rounded-3xl ${isCritical ? "border-error/50" : "border-warning/50"}`}>
          <div className="mb-4 flex items-center gap-3">
            <FaExclamationTriangle className={`shrink-0 text-4xl ${isCritical ? "animate-pulse text-error" : "text-warning"}`} />
            <h3 className={`text-xl font-bold ${isCritical ? "text-error" : "text-warning"}`}>
              {isCritical ? "Critical quality alert" : "Manual review recommended"}
            </h3>
          </div>

          <p className="mb-6 text-sm text-base-content/70">
            {isCritical
              ? `This translation scored an abysmal ${qualityScore}/100. Publishing it without heavy manual editing will severely hurt the reader experience. Are you absolutely sure you want to proceed?`
              : `This translation scored ${qualityScore}/100. It may need more manual review to fix structure, missed vocabulary or hallucinations. Do you want to publish anyway?`}
          </p>

          <div className="modal-action">
            <form method="dialog">
              <button className="btn btn-ghost rounded-full" disabled={isPublishing}>
                Cancel &amp; review
              </button>
            </form>
            <button
              type="button"
              onClick={() => handlePublish(pendingPublishData)}
              disabled={isPublishing}
              className={`btn rounded-full border-none text-black ${isCritical ? "bg-error hover:bg-error/90" : "bg-warning hover:bg-warning/90"}`}
            >
              {isPublishing && <span className="loading loading-spinner loading-sm" />}
              Publish anyway
            </button>
          </div>
        </div>
        {!isPublishing && (
          <form method="dialog" className="modal-backdrop">
            <button aria-label="Close">close</button>
          </form>
        )}
      </dialog>

      {/* Vocab import (bottom sheet on phones) */}
      <dialog ref={vocabModal} onClose={resetVocabModal} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-t-3xl sm:rounded-3xl">
          <button type="button" onClick={closeVocabModal} className="btn btn-circle btn-ghost btn-sm absolute right-4 top-4" aria-label="Close">
            <RiCloseLine className="text-xl" />
          </button>

          <div className="mb-4 flex items-center gap-3 pr-8">
            <RiFileUploadFill className="shrink-0 text-3xl text-gold" />
            <div>
              <h3 className="text-lg font-bold">Import vocabulary</h3>
              <p className="text-xs text-base-content/60">Upload a .docx file to add the vocab terms for this book.</p>
            </div>
          </div>

          {uploadError && (
            <div role="alert" className="alert alert-error mb-4 rounded-2xl text-xs">
              <FaExclamationTriangle />
              <span>{uploadError}</span>
            </div>
          )}

          {uploadStats ? (
            <div className="space-y-4">
              <div role="status" className="alert alert-success rounded-2xl text-xs">
                <FaCheckCircle className="text-lg" />
                <div className="flex flex-col">
                  <span className="text-sm font-bold">Upload complete</span>
                  <span>Your vocab database has been updated.</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl border border-success/30 bg-base-200 p-3">
                  <div className="text-xl font-bold text-success">{uploadStats.created}</div>
                  <div className="text-[10px] uppercase text-base-content/50">Created</div>
                </div>
                <div className="rounded-2xl border border-info/30 bg-base-200 p-3">
                  <div className="text-xl font-bold text-info">{uploadStats.updated}</div>
                  <div className="text-[10px] uppercase text-base-content/50">Updated</div>
                </div>
                <div className="rounded-2xl border border-error/30 bg-base-200 p-3">
                  <div className="text-xl font-bold text-error">{uploadStats.skipped}</div>
                  <div className="text-[10px] uppercase text-base-content/50">Skipped</div>
                </div>
              </div>
              <button type="button" onClick={closeVocabModal} className="btn w-full rounded-full border-none bg-gold text-black hover:bg-gold/90">
                Close &amp; continue
              </button>
            </div>
          ) : (
            <form onSubmit={handleVocabUpload} className="space-y-4">
              <div className="form-control">
                <label htmlFor="vocabFile" className="mb-1.5 text-sm font-semibold">Select Word document (.docx)</label>
                <input
                  key={vocabInputKey}
                  id="vocabFile"
                  type="file"
                  accept=".docx"
                  onChange={(e) => setVocabFile(e.target.files[0] || null)}
                  className="file-input file-input-bordered w-full rounded-xl text-xs"
                  required
                />
                <p className="mt-2 text-xs text-base-content/50">
                  Format: <code className="rounded bg-base-200 p-1">{"<Chinese Term> translated/translates as <English Term>"}</code>
                </p>
              </div>
              <div className="modal-action">
                <button type="button" onClick={closeVocabModal} className="btn btn-ghost rounded-full">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!vocabFile || isUploadingVocab}
                  className="btn gap-2 rounded-full border-none bg-gold text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40"
                >
                  {isUploadingVocab ? <span className="loading loading-spinner loading-sm" /> : <FaCloudUploadAlt />}
                  {isUploadingVocab ? "Uploading…" : "Upload file"}
                </button>
              </div>
            </form>
          )}
        </div>
        <form method="dialog" className="modal-backdrop">
          <button aria-label="Close">close</button>
        </form>
      </dialog>
    </main>
  );
}

export default AgentConsole;