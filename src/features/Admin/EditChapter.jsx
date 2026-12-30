import { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import api from "../../api/axios";
import { FaLock, FaLockOpen, FaArrowLeft } from "react-icons/fa";
import { GiTwoCoins } from "react-icons/gi";
import { startCase } from "lodash";
import ReactQuill, { Quill } from "react-quill";
import "react-quill/dist/quill.snow.css";
import ScheduleDatePicker from "../../components/admin/ScheduleDatePicker";

// Register a custom CSS class attribute: the 'tight' format adds the class 'ql-tight'
const Parchment = Quill.import("parchment");
const TightClass = new Parchment.Attributor.Class("tight", "tight", {
  scope: Parchment.Scope.BLOCK,
});
Quill.register(TightClass, true);

// Quill toolbar (same as AddChapter)
const modules = {
  toolbar: [
    [{ header: [1, 2, false] }],
    ["bold", "italic", "underline", "strike"],
    ["blockquote", "code-block"],
    [{ list: "ordered" }, { list: "bullet" }],
    [{ tight: "spacing" }], // custom tight line spacing button
    ["clean"],
  ],
  clipboard: {
    // Stops Quill adding extra newlines when pasting to match visual spacing
    matchVisual: false,
  },
};

const formats = [
  "header",
  "bold", "italic", "underline", "strike",
  "list", "bullet", "blockquote", "code-block",
  "tight",
];

const COIN_OPTIONS = [10, 20, 30, 40, 50, 60];

const chapterSchema = yup.object().shape({
  title: yup.string().required("Title is required").min(3, "Too Short!").max(1000, "Too long"),
  content: yup.string().required("Content is required").min(20, "Content must be at least 20 characters"),
  isLocked: yup.boolean(),
  scheduledReleaseDate: yup.string().nullable().notRequired(),
  coinCost: yup.number().when("isLocked", {
    is: true,
    then: (schema) => schema.required("Coin cost is required for locked chapters").oneOf(COIN_OPTIONS),
    otherwise: (schema) => schema.notRequired().transform(() => 0),
  }),
});

// Dark, page-like skin for Quill. Scoped to .chapter-editor so other editors are unaffected.
const editorStyles = `
.chapter-editor .ql-toolbar.ql-snow { position: sticky; top: 0; z-index: 10; border: 0; border-bottom: 1px solid oklch(var(--bc) / 0.1); background: oklch(var(--b2)); border-radius: 1rem 1rem 0 0; padding: 10px 16px; }
.chapter-editor .ql-container.ql-snow { border: 0; font-size: 1.125rem; }
.chapter-editor .ql-editor { min-height: 60vh; max-width: 44rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; line-height: 1.8; color: oklch(var(--bc)); }
.chapter-editor .ql-editor.ql-blank::before { color: oklch(var(--bc) / 0.35); font-style: normal; left: 1.25rem; right: 1.25rem; }
.chapter-editor .ql-snow .ql-stroke { stroke: oklch(var(--bc) / 0.65); }
.chapter-editor .ql-snow .ql-fill { fill: oklch(var(--bc) / 0.65); }
.chapter-editor .ql-snow .ql-picker { color: oklch(var(--bc) / 0.65); }
.chapter-editor .ql-snow .ql-picker-options { background: oklch(var(--b3)); border-color: oklch(var(--bc) / 0.15); }
.chapter-editor .ql-snow.ql-toolbar button:hover .ql-stroke, .chapter-editor .ql-snow.ql-toolbar button.ql-active .ql-stroke, .chapter-editor .ql-snow .ql-picker-label:hover .ql-stroke { stroke: #E4883E; }
.chapter-editor .ql-snow.ql-toolbar button:hover .ql-fill, .chapter-editor .ql-snow.ql-toolbar button.ql-active .ql-fill { fill: #E4883E; }
.chapter-editor .ql-snow .ql-picker-label:hover, .chapter-editor .ql-snow .ql-picker-item:hover, .chapter-editor .ql-snow .ql-picker-item.ql-selected { color: #E4883E; }
.chapter-editor .ql-toolbar button.ql-tight { width: auto; font-size: 12px; font-weight: 600; color: oklch(var(--bc) / 0.65); }
.chapter-editor .ql-toolbar button.ql-tight::after { content: "Tight"; }
.chapter-editor .ql-toolbar button.ql-tight.ql-active { color: #E4883E; }
`;

// MongoDB date -> YYYY-MM-DDTHH:mm for the datetime-local input, strictly in UTC
const formatDateTimeLocal = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};

// Plain text (e.g. from a scraper) -> paragraphs. Content that is already HTML is returned as is.
const formatContentForEditor = (content) => {
  if (!content) return "";
  if (/<[a-z][\s\S]*>/i.test(content)) return content;
  return content
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      return trimmed ? `<p>${trimmed}</p>` : "<p><br></p>";
    })
    .join("");
};

function EditChapter() {
  const { bookId, chapterId } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false); // saving
  const [fetchLoading, setFetchLoading] = useState(true); // initial data
  const [fetchError, setFetchError] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [chapterNo, setChapterNo] = useState(null);
  const [book, setBook] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    control,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(chapterSchema),
    defaultValues: {
      title: "",
      content: "",
      isLocked: false,
      scheduledReleaseDate: "",
      coinCost: 0,
    },
  });

  const isLocked = watch("isLocked");
  const coinCost = watch("coinCost");
  const plainText = (watch("content") || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim();
  const wordCount = plainText ? plainText.split(/\s+/).length : 0;
  const formDisabled = fetchLoading || !!fetchError;
  const backTo = `/admin/books/${book?.slug || bookId}`;

  // Fetch the chapter
  useEffect(() => {
    const fetchChapterData = async () => {
      setFetchLoading(true);
      try {
        const response = await api.get(`/admin/chapters/${chapterId}`);
        const chapterData = response.data.data;

        setChapterNo(chapterData.chapterNo);
        if (chapterData.book) setBook(chapterData.book);

        reset({
          title: chapterData.title,
          content: formatContentForEditor(chapterData.content),
          isLocked: chapterData.isLocked,
          scheduledReleaseDate: formatDateTimeLocal(chapterData.scheduledReleaseDate),
          coinCost: chapterData.coinCost || 0,
        });
        setFetchError(null);
      } catch (err) {
        console.error(err.message);
        setFetchError("Failed to load chapter details.");
      } finally {
        setFetchLoading(false);
      }
    };
    fetchChapterData();
  }, [chapterId, reset]);

  // Locking a free chapter: start from a valid price instead of 0
  useEffect(() => {
    if (isLocked && !COIN_OPTIONS.includes(Number(coinCost))) {
      setValue("coinCost", 10);
    }
  }, [isLocked, coinCost, setValue]);

  const onSubmit = async (data) => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await api.put(`/admin/chapters/${chapterId}`, {
        title: data.title,
        content: data.content, // HTML string from react-quill
        isLocked: data.isLocked,
        coinCost: data.isLocked ? data.coinCost : 0,
        scheduledReleaseDate: data.isLocked && data.scheduledReleaseDate ? `${data.scheduledReleaseDate}Z` : null,
      });
      setSuccess("Chapter updated 🤘🏼");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update chapter.");
    } finally {
      setLoading(false);
    }
  };

  // After a save, go back to the book shortly
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => navigate(backTo), 1500);
    return () => clearTimeout(timer);
  }, [success, navigate, backTo]);

  // Clear save errors after 5 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  // Current New York time, used as the earliest allowed release time
  const nyTime = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
  const pad = (n) => String(n).padStart(2, "0");
  const minDateTime = `${nyTime.getFullYear()}-${pad(nyTime.getMonth() + 1)}-${pad(nyTime.getDate())}T${pad(nyTime.getHours())}:${pad(nyTime.getMinutes())}`;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="p-4 md:p-6">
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
            </div>
          )}
        </div>
      )}

      {fetchError && (
        <div role="alert" className="alert alert-error mb-6">
          <span>{fetchError}</span>
          <Link to={backTo} className="btn btn-sm">Back to book</Link>
        </div>
      )}

      {/* Which chapter we're editing */}
      <header className="mb-6">
        {fetchLoading ? (
          <div className="skeleton h-20 w-72 rounded-xl" />
        ) : (
          <div className="flex items-center gap-4">
            <Link to={backTo} aria-label="Back to book" className="btn btn-circle btn-ghost btn-sm shrink-0">
              <FaArrowLeft />
            </Link>
            {book?.bookImage && (
              <img src={book.bookImage} alt="" className="h-20 w-16 shrink-0 rounded-xl object-cover shadow-lg" />
            )}
            <div className="min-w-0">
              <p className="font-erica text-4xl tracking-wide text-gold">
                {chapterNo ? `Editing chapter ${chapterNo}` : "Editing chapter"}
              </p>
              {book?.title && (
                <h1 className="line-clamp-2 text-2xl font-bold leading-tight">{startCase(book.title)}</h1>
              )}
            </div>
          </div>
        )}
      </header>

      <div className="grid gap-6 xl:grid-cols-[22rem_1fr] xl:items-start">
        {/* Side panel: title, then settings, then actions. Stays in view on wide screens. */}
        <aside className="xl:sticky xl:top-4">
          <div className="flex flex-col overflow-y-auto rounded-2xl border border-base-content/10 bg-base-200 xl:max-h-[calc(100vh-2rem)]">
            {/* 1. Title */}
            <div className="shrink-0 p-5">
              <label htmlFor="title" className="mb-2 block text-sm font-semibold">
                {chapterNo ? `Chapter ${chapterNo} title` : "Chapter title"}
              </label>
              <input
                id="title"
                type="text"
                placeholder="Give it a name"
                {...register("title")}
                disabled={formDisabled}
                className="input input-bordered w-full rounded-xl focus:border-gold focus:outline-none"
              />
              {errors.title && <p role="alert" className="mt-1 text-xs text-error">{errors.title.message}</p>}
            </div>

            {/* 2. Premium settings */}
            <div className="shrink-0 space-y-4 border-t border-base-content/10 p-5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  {isLocked ? <FaLock className="text-gold" /> : <FaLockOpen className="text-success" />}
                  Premium chapter
                </span>
                <input type="checkbox" {...register("isLocked")} className="toggle toggle-warning" disabled={formDisabled} />
              </label>
              <p className="text-xs text-base-content/50">
                {isLocked ? "Readers spend coins to unlock this chapter." : "Free for everyone to read."}
              </p>

              {isLocked && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {COIN_OPTIONS.map((cost) => (
                      <button
                        key={cost}
                        type="button"
                        onClick={() => setValue("coinCost", cost, { shouldValidate: true })}
                        disabled={formDisabled}
                        aria-pressed={coinCost === cost}
                        aria-label={`Set coin cost to ${cost}`}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-sm font-bold transition-colors ${
                          coinCost === cost ? "border-gold bg-gold/15 text-gold" : "border-base-content/15 text-base-content/60 hover:border-gold/50"
                        }`}
                      >
                        <GiTwoCoins /> {cost}
                      </button>
                    ))}
                  </div>
                  {errors.coinCost && <p role="alert" className="text-xs text-error">{errors.coinCost.message}</p>}

                  <ScheduleDatePicker
                    register={register}
                    name="scheduledReleaseDate"
                    min={minDateTime}
                    disabled={formDisabled}
                    error={errors.scheduledReleaseDate}
                  />
                </>
              )}
            </div>

            {/* 3. Actions */}
            <div className="flex shrink-0 gap-3 border-t border-base-content/10 p-5">
              <button type="button" onClick={() => navigate(backTo)} className="btn btn-ghost rounded-xl" disabled={loading}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn flex-1 rounded-xl border-none bg-gold text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40"
                disabled={loading || formDisabled || !!success}
              >
                {loading && <span className="loading loading-spinner loading-sm" />}
                Save changes
              </button>
            </div>
          </div>
        </aside>

        {/* Writing page */}
        <div className="min-w-0">
          <div className="rounded-2xl border border-base-content/10 bg-base-200">
            {fetchLoading ? (
              <div className="space-y-3 p-8">
                <div className="skeleton h-5 w-2/3" />
                <div className="skeleton h-5 w-full" />
                <div className="skeleton h-5 w-5/6" />
                <div className="skeleton h-5 w-full" />
                <div className="skeleton h-5 w-1/2" />
              </div>
            ) : (
              <Controller
                name="content"
                control={control}
                render={({ field }) => (
                  <ReactQuill
                    theme="snow"
                    value={field.value}
                    onChange={field.onChange}
                    modules={modules}
                    formats={formats}
                    placeholder="Write or paste your chapter here…"
                    readOnly={formDisabled}
                    className="chapter-editor"
                  />
                )}
              />
            )}
            <div className="flex justify-between border-t border-base-content/10 px-4 py-2 text-xs text-base-content/50">
              <span>{wordCount.toLocaleString()} words</span>
              <span>{wordCount ? `${Math.ceil(wordCount / 200)} min read` : ""}</span>
            </div>
          </div>
          {errors.content && <p role="alert" className="mt-2 text-sm text-error">{errors.content.message}</p>}
        </div>
      </div>
    </form>
  );
}

export default EditChapter;