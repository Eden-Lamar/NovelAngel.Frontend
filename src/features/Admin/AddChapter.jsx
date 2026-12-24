import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import api from "../../api/axios";
import { FaLock, FaLockOpen, FaArrowLeft } from "react-icons/fa";
import { GiTwoCoins } from "react-icons/gi";
import { startCase, capitalize } from "lodash";
import ReactQuill, { Quill } from "react-quill";
import "react-quill/dist/quill.snow.css";
import ScheduleDatePicker from "../../components/admin/ScheduleDatePicker";

// Register a custom CSS class attribute: the 'tight' format adds the class 'ql-tight'
const Parchment = Quill.import("parchment");
const TightClass = new Parchment.Attributor.Class("tight", "tight", {
  scope: Parchment.Scope.BLOCK,
});
Quill.register(TightClass, true);

// Quill toolbar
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

function AddChapter() {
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
      coinCost: 10,
    },
  });

  const { bookId } = useParams();
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);
  const [book, setBook] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [chapterCount, setChapterCount] = useState(0);
  const [fetchError, setFetchError] = useState(null);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [realBookId, setRealBookId] = useState(null);

  const isLocked = watch("isLocked");
  const coinCost = watch("coinCost");
  const plainText = (watch("content") || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim();
  const wordCount = plainText ? plainText.split(/\s+/).length : 0;
  const formDisabled = fetchLoading || !!fetchError;
  const nextChapterNo = chapterCount + 1;
  const isFreeSlot = Boolean(book) && nextChapterNo <= book.freeChapters;

  // Fetch book details (including chapters)
  useEffect(() => {
    const fetchBookData = async () => {
      setFetchLoading(true);
      try {
        const response = await api.get(`/books/${bookId}`, {
          headers: { "Cache-Control": "no-cache" },
        });
        if (!response.data.data) {
          throw new Error("Book data not found in response");
        }
        const fetched = response.data.data;
        setBook(fetched);
        setRealBookId(fetched._id);
        setChapters(fetched.chapters);
        setChapterCount(fetched.chapters.length);
        setFetchError(null);

        // New chapter is locked by default once the free chapters are used up
        const nextIsLocked = fetched.chapters.length + 1 > fetched.freeChapters;
        reset({
          title: "",
          content: "",
          isLocked: nextIsLocked,
          scheduledReleaseDate: "",
          coinCost: nextIsLocked ? 10 : 0,
        });
      } catch (err) {
        setFetchError(
          err.response?.status === 404
            ? "Book not found. Please check the book ID."
            : err.message || "Failed to load book details."
        );
      } finally {
        setFetchLoading(false);
      }
    };
    fetchBookData();
  }, [bookId, reset]);

  const onSubmit = async (data) => {
    if (!book) {
      setError("Cannot create chapter: Book details not loaded.");
      return;
    }
    setLoading(true);
    try {
      const response = await api.post(`/admin/books/${realBookId || bookId}/chapters`, {
        title: data.title,
        content: data.content, // HTML string from react-quill
        isLocked: data.isLocked,
        coinCost: data.isLocked ? data.coinCost : 0,
        scheduledReleaseDate: data.isLocked && data.scheduledReleaseDate ? `${data.scheduledReleaseDate}Z` : null,
      });
      setSuccess("Chapter created successfully!");
      setError(null);
      setChapters((prev) => [...prev, response.data.data].sort((a, b) => a.chapterNo - b.chapterNo));

      // Reset for the following chapter (chapterCount + 2 is its number)
      const followingIsLocked = chapterCount + 2 > book.freeChapters;
      reset({
        title: "",
        content: "",
        scheduledReleaseDate: "",
        isLocked: followingIsLocked,
        coinCost: followingIsLocked ? 10 : 0,
      });
      setChapterCount((prev) => prev + 1);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create chapter. Please try again.");
      setSuccess(null);
    } finally {
      setLoading(false);
    }
  };

  // Clear messages after 5 seconds
  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess(null);
        setError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [success, error]);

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

      {!fetchLoading && fetchError && (
        <div role="alert" className="alert alert-error mb-6">
          <span>{fetchError}</span>
        </div>
      )}

      {/* Which book we're writing for */}
      <header className="mb-6">
        {book ? (
          <div className="flex items-center gap-4">
            <Link to={`/admin/books/${book.slug || bookId}`} aria-label="Back to book" className="btn btn-circle btn-ghost btn-sm shrink-0">
              <FaArrowLeft />
            </Link>
            <img src={book.bookImage} alt="" className="h-20 w-16 shrink-0 rounded-xl object-cover shadow-lg" />
            <div className="min-w-0">
              <p className="font-erica text-4xl tracking-wide text-gold">Adding chapter {nextChapterNo}</p>
              <h1 className="line-clamp-2 text-2xl font-bold leading-tight">{startCase(book.title)}</h1>
              {book.isPublished === false && (
                <span className="mt-1 inline-block rounded-full bg-info px-2.5 py-0.5 text-[11px] font-bold text-info-content">Admin only</span>
              )}
            </div>
          </div>
        ) : (
          fetchLoading && <div className="skeleton h-20 w-72 rounded-xl" />
        )}
      </header>

      <div className="grid gap-6 xl:grid-cols-[22rem_1fr] xl:items-start">
        {/* Side panel: title, then chapters, then everything else. Stays in view on wide screens. */}
        <aside className="xl:sticky xl:top-4">
          <div className="flex flex-col overflow-y-auto rounded-2xl border border-base-content/10 bg-base-200 xl:max-h-[calc(100vh-2rem)]">
            {/* 1. Title */}
            <div className="shrink-0 p-5">
              <label htmlFor="title" className="mb-2 block text-sm font-semibold">Chapter {nextChapterNo} title</label>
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

            {/* 2. Chapters (scrolls inside the panel, so the rest never leaves the screen) */}
            <section className="flex flex-1 flex-col border-t border-base-content/10 xl:min-h-[8rem]">
              <h2 className="shrink-0 px-5 pb-1 pt-4 text-sm font-semibold">
                Previous chapters <span className="font-normal text-base-content/50">({chapters.length})</span>
              </h2>
              {chapters.length > 0 ? (
                <ul className="max-h-44 flex-1 overflow-y-auto pb-2 xl:max-h-none">
                  {[...chapters].reverse().map((chapter) => (
                    <li key={chapter._id} className="flex items-center gap-3 px-5 py-1.5 text-sm">
                      <span className="w-7 shrink-0 text-base-content/40">{chapter.chapterNo}</span>
                      <span className="min-w-0 flex-1 truncate">{capitalize(chapter.title)}</span>
                      {chapter.isLocked ? (
                        <FaLock className="shrink-0 text-xs text-gold" title="Premium" />
                      ) : (
                        <FaLockOpen className="shrink-0 text-xs text-success" title="Free" />
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 pb-4 pt-2 text-sm text-base-content/50">No chapters yet</p>
              )}
            </section>

            {/* 3. Everything else */}
            <div className="shrink-0 space-y-4 border-t border-base-content/10 p-5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  {isLocked ? <FaLock className="text-gold" /> : <FaLockOpen className="text-success" />}
                  Premium chapter
                </span>
                <input type="checkbox" {...register("isLocked")} className="toggle toggle-warning" disabled={formDisabled || isFreeSlot} />
              </label>

              {isFreeSlot && (
                <p className="text-xs text-base-content/50">The first {book.freeChapters} chapters of this book are free.</p>
              )}
              {errors.isLocked && <p role="alert" className="text-xs text-error">{errors.isLocked.message}</p>}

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

              <button
                type="submit"
                className="btn w-full rounded-xl border-none bg-gold text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40"
                disabled={loading || formDisabled}
              >
                {loading && <span className="loading loading-spinner loading-sm" />}
                Add chapter {nextChapterNo}
              </button>
            </div>
          </div>
        </aside>

        {/* Writing page */}
        <div className="min-w-0">
          <div className="rounded-2xl border border-base-content/10 bg-base-200">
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

export default AddChapter;