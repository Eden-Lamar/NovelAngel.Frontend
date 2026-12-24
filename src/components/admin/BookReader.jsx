import { useState, useEffect, useRef } from "react";
import api from "../../api/axios";
import { startCase } from "lodash";
import { useParams, useSearchParams, Link, useNavigate } from "react-router-dom";
import { FaLock } from "react-icons/fa";
import { RiArrowLeftSLine, RiArrowRightSLine, RiSettings3Line, RiCloseLine } from "react-icons/ri";
import { GiTwoCoins } from "react-icons/gi";
import { GrDownload } from "react-icons/gr";
import { LuCalendarRange, LuClock } from "react-icons/lu";
import DOMPurify from "dompurify";
import "animate.css";
import { useAuth } from "../../context/AuthContext";

const DEFAULT_SETTINGS = {
  fontSize: 20,
  fontFamily: "serif",
  lineSpacing: 1.6,
  backgroundGradient: true,
  textAlignment: "left",
  letterSpacing: 0,
  wordSpacing: 0,
};

const SETTINGS_KEY = "admin-reader-settings";

// Saved reading settings (storage can be unavailable, so always guard it)
const loadSettings = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
    return saved ? { ...DEFAULT_SETTINGS, ...saved } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
};

const FONT_OPTIONS = [
  { value: "serif", label: "Serif" },
  { value: "sans-serif", label: "Sans" },
  { value: "monospace", label: "Mono" },
];

const ALIGN_OPTIONS = ["left", "center", "justify"];

const SLIDERS = [
  { key: "fontSize", label: "Text size", min: 12, max: 32, step: 1, unit: "px" },
  { key: "lineSpacing", label: "Line spacing", min: 1, max: 3, step: 0.1, unit: "" },
  { key: "letterSpacing", label: "Letter spacing", min: -2, max: 5, step: 0.5, unit: "px" },
  { key: "wordSpacing", label: "Word spacing", min: -2, max: 10, step: 0.5, unit: "px" },
];

const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

// Reading time from the visible text only (the content may be HTML)
const calculateReadingTime = (content) => {
  if (!content) return "0 min";
  const text = content.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim();
  if (!text) return "0 min";
  const minutes = Math.max(1, Math.ceil(text.split(/\s+/).length / 200));
  return minutes === 1 ? "1 min" : `${minutes} mins`;
};

// Detects the HTML produced by the editor
const isHtmlContent = (text) => Boolean(text) && /<p>|<br>|<div>|<ul>|<ol>|<strong>|<em>/i.test(text);

function BookReader() {
  const { auth } = useAuth();
  const navigate = useNavigate();
  const { bookId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentChapterParam = searchParams.get("chapterNo") || searchParams.get("chapterId");

  const unlockModal = useRef(null);

  const [realBookId, setRealBookId] = useState(null);
  const [chapterData, setChapterData] = useState(null);
  const [bookChapters, setBookChapters] = useState([]);
  const [bookLink, setBookLink] = useState(null);
  const [currentChapterIndex, setCurrentChapterIndex] = useState(-1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [unlockLoading, setUnlockLoading] = useState(false);
  const [unlockError, setUnlockError] = useState(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [readingSettings, setReadingSettings] = useState(loadSettings);

  // Fetch book and chapter details
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const bookResponse = await api.get(`/books/${bookId}`, {
          headers: { Authorization: `Bearer ${auth?.token}` },
        });
        const fetchedBook = bookResponse.data.data;

        // Redirect to the slug URL if we arrived with an old ID, keeping the chapter query
        if (fetchedBook.slug && bookId !== fetchedBook.slug) {
          const currentParams = searchParams.toString();
          navigate(`/admin/books/${fetchedBook.slug}/read${currentParams ? `?${currentParams}` : ""}`, { replace: true });
          return;
        }

        const actualId = fetchedBook._id;
        setRealBookId(actualId);
        setBookChapters(fetchedBook.chapters);
        setBookLink(fetchedBook.buyMeACoffeeLink);

        if (currentChapterParam) {
          const chapterResponse = await api.get(`/books/${actualId}/chapters/${currentChapterParam}`, {
            headers: { Authorization: `Bearer ${auth?.token}` },
          });
          setChapterData(chapterResponse.data.data);

          // Match by chapter number or by _id
          const index = fetchedBook.chapters.findIndex(
            (ch) => ch.chapterNo.toString() === currentChapterParam.toString() || ch._id === currentChapterParam
          );
          setCurrentChapterIndex(index !== -1 ? index : 0);
        } else {
          // Default to the first chapter
          const firstChapter = fetchedBook.chapters[0];
          if (firstChapter) {
            const chapterResponse = await api.get(`/books/${actualId}/chapters/${firstChapter.chapterNo}`, {
              headers: { Authorization: `Bearer ${auth?.token}` },
            });
            setChapterData(chapterResponse.data.data);
            setCurrentChapterIndex(0);
            setSearchParams({ chapterNo: firstChapter.chapterNo });
          }
        }
        setError(null);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load chapter.");
        console.error("Error fetching data:", err.response);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [bookId, currentChapterParam, setSearchParams, auth?.token, navigate, searchParams]);

  // Clear messages after 5 seconds
  useEffect(() => {
    if (error || unlockError) {
      const timer = setTimeout(() => {
        setError(null);
        setUnlockError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, unlockError]);

  // Remember reading settings between visits
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(readingSettings));
    } catch {
      // storage unavailable: settings just last for this visit
    }
  }, [readingSettings]);

  // Returns true when the chapter was unlocked
  const handleUnlockChapter = async () => {
    setUnlockLoading(true);
    setUnlockError(null);
    try {
      const actualChapterId = chapterData.chapter._id;
      await api.post(
        `/books/${realBookId}/chapters/${actualChapterId}/unlock`,
        {},
        { headers: { Authorization: `Bearer ${auth?.token}` } }
      );
      // Refetch so the chapter comes back unlocked
      const chapterResponse = await api.get(`/books/${realBookId}/chapters/${currentChapterParam}`, {
        headers: { Authorization: `Bearer ${auth?.token}` },
      });
      setChapterData(chapterResponse.data.data);
      unlockModal.current?.close();
      return true;
    } catch (err) {
      unlockModal.current?.close();
      setUnlockError(err.response?.data?.message || "Failed to unlock chapter.");
      console.error("Error unlocking chapter:", err.response);
      return false;
    } finally {
      setUnlockLoading(false);
    }
  };

  const handleNavigation = (direction) => {
    const newIndex = direction === "next" ? currentChapterIndex + 1 : currentChapterIndex - 1;
    if (newIndex >= 0 && newIndex < bookChapters.length) {
      setSearchParams({ chapterNo: bookChapters[newIndex].chapterNo });
      window.scrollTo({ top: 0 });
    }
  };

  const updateSetting = (key, value) => setReadingSettings((prev) => ({ ...prev, [key]: value }));

  const contentStyles = {
    fontSize: `${readingSettings.fontSize}px`,
    fontFamily: readingSettings.fontFamily,
    lineHeight: readingSettings.lineSpacing,
    textAlign: readingSettings.textAlignment,
    letterSpacing: `${readingSettings.letterSpacing}px`,
    wordSpacing: `${readingSettings.wordSpacing}px`,
    userSelect: "none",
  };

  const chapter = chapterData?.chapter;
  const message = error || unlockError;

  const navButtons = [
    { id: "prev", disabled: currentChapterIndex <= 0 },
    { id: "next", disabled: currentChapterIndex >= bookChapters.length - 1 },
  ];

  return (
    <main className="mx-auto max-w-5xl p-4 md:p-6">
      {/* Toast */}
      {message && (
        <div className="toast toast-top toast-center z-50 animate__animated animate__fadeInDown">
          <div role="alert" className="alert alert-error shadow-lg">
            <span>{message}</span>
          </div>
        </div>
      )}

      {/* Top bar */}
      {loading ? (
        <div className="mb-6 flex items-center justify-between">
          <div className="skeleton h-8 w-1/2" />
          <div className="skeleton h-9 w-9 rounded-full" />
        </div>
      ) : chapter ? (
        <header className="mb-6 flex items-center justify-between gap-3">
          <Link to={`/admin/books/${bookId}`} className="group flex min-w-0 items-center gap-1">
            <RiArrowLeftSLine className="shrink-0 text-2xl text-gold transition-transform group-hover:-translate-x-0.5" />
            <span className="truncate font-erica text-xl capitalize tracking-wide text-gold md:text-2xl">{chapterData.bookTitle}</span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            {bookChapters.length > 1 && (
              <select
                aria-label="Jump to chapter"
                value={chapter.chapterNo}
                onChange={(e) => setSearchParams({ chapterNo: e.target.value })}
                className="select select-bordered select-sm max-w-[9rem] rounded-full"
              >
                {bookChapters.map((ch) => (
                  <option key={ch._id} value={ch.chapterNo}>
                    Chapter {ch.chapterNo}
                  </option>
                ))}
              </select>
            )}
            {!chapter.isLocked && (
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="btn btn-circle btn-ghost btn-sm text-gold"
                title="Reading settings"
                aria-label="Reading settings"
              >
                <RiSettings3Line className="text-xl" />
              </button>
            )}
          </div>
        </header>
      ) : null}

      {/* Reading page */}
      <article
        className={`rounded-3xl border border-base-content/10 p-5 sm:p-8 lg:p-12 ${
          readingSettings.backgroundGradient ? "bg-custom-striped" : "bg-base-200"
        }`}
      >
        {loading ? (
          <div className="space-y-3">
            <div className="skeleton h-5 w-24" />
            <div className="skeleton h-9 w-3/4" />
            <div className="skeleton h-4 w-1/2" />
            <div className="skeleton mt-6 h-40 w-full" />
          </div>
        ) : chapter ? (
          <>
            <p className="font-erica text-2xl tracking-wide text-gold">Chapter {chapter.chapterNo}</p>
            <h1 className="mt-1 break-words text-3xl font-extrabold capitalize leading-tight tracking-tight sm:text-4xl">
              {chapter.title}
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-base-content/60">
              <span className="flex items-center gap-1.5"><LuCalendarRange /> {formatDate(chapter.createdAt)}</span>
              <span className="flex items-center gap-1.5"><LuClock /> {calculateReadingTime(chapter.content)} read</span>
            </p>

            <div className="my-6 h-px bg-base-content/10" />

            {chapter.isLocked ? (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gold/15 text-2xl text-gold">
                  <FaLock />
                </span>
                <h2 className="text-2xl font-bold">Chapter locked</h2>
                <p className="text-base-content/60">Unlock it with coins to keep reading.</p>
                <button
                  type="button"
                  className="btn mt-2 gap-2 rounded-full border-none bg-gold px-8 text-black hover:bg-gold/90"
                  onClick={() => unlockModal.current?.showModal()}
                  disabled={unlockLoading}
                >
                  Unlock for <GiTwoCoins className="text-lg" /> {chapter.coinCost}
                </button>
              </div>
            ) : isHtmlContent(chapter.content) ? (
              <div
                draggable="false"
                className="chapter-content"
                style={contentStyles}
                onContextMenu={(e) => e.preventDefault()}
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(chapter.content) }}
              />
            ) : (
              // Older plain-text chapters: whitespace-pre-wrap keeps their line breaks
              <div
                draggable="false"
                className="block whitespace-pre-wrap"
                style={contentStyles}
                onContextMenu={(e) => e.preventDefault()}
              >
                {chapter.content}
              </div>
            )}

            {bookLink && (
              <a
                href={bookLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-warning glass-shimmer-effect mt-10 flex h-auto w-full flex-col gap-2 rounded-2xl py-3 font-bold sm:flex-row"
              >
                <GrDownload className="text-lg" />
                <span>Tired of waiting?</span>
                <span>Buy the complete ebook now!</span>
              </a>
            )}

            <nav className="mt-8 grid grid-cols-2 gap-3" aria-label="Chapter navigation">
              {navButtons.map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  className={`btn rounded-full ${nav.id === "next" ? "border-none bg-gold text-black hover:bg-gold/90 disabled:bg-base-300 disabled:text-base-content/40" : "btn-outline"}`}
                  onClick={() => handleNavigation(nav.id)}
                  disabled={nav.disabled}
                >
                  {nav.id === "prev" && <RiArrowLeftSLine className="text-xl" />}
                  {nav.id === "prev" ? "Previous" : "Next"}
                  {nav.id === "next" && <RiArrowRightSLine className="text-xl" />}
                </button>
              ))}
            </nav>
          </>
        ) : (
          !error && <p className="py-10 text-center text-base-content/50">No chapters yet.</p>
        )}
      </article>

      {/* Reading settings: bottom sheet on phones, side drawer on larger screens */}
      {isSettingsOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/60" onClick={() => setIsSettingsOpen(false)} />
          <aside
            role="dialog"
            aria-label="Reading settings"
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] flex-col rounded-t-3xl border border-base-content/10 bg-base-100 shadow-2xl sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-96 sm:rounded-none sm:rounded-l-3xl"
          >
            <div className="flex items-center justify-between border-b border-base-content/10 p-4">
              <h2 className="font-erica text-xl tracking-wide text-gold">Reading settings</h2>
              <button type="button" onClick={() => setIsSettingsOpen(false)} className="btn btn-circle btn-ghost btn-sm" aria-label="Close settings">
                <RiCloseLine className="text-xl" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              {/* Font */}
              <div>
                <p className="mb-2 text-sm font-semibold">Font</p>
                <div className="grid grid-cols-3 gap-2">
                  {FONT_OPTIONS.map((font) => (
                    <button
                      key={font.value}
                      type="button"
                      onClick={() => updateSetting("fontFamily", font.value)}
                      aria-pressed={readingSettings.fontFamily === font.value}
                      className={`rounded-xl border py-2 text-sm font-semibold transition-colors ${
                        readingSettings.fontFamily === font.value
                          ? "border-gold bg-gold/15 text-gold"
                          : "border-base-content/15 text-base-content/60 hover:border-gold/50"
                      }`}
                    >
                      {font.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sliders */}
              {SLIDERS.map((slider) => (
                <div key={slider.key}>
                  <div className="mb-2 flex items-center justify-between">
                    <label htmlFor={slider.key} className="text-sm font-semibold">{slider.label}</label>
                    <span className="text-sm tabular-nums text-gold">{readingSettings[slider.key]}{slider.unit}</span>
                  </div>
                  <input
                    id={slider.key}
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    step={slider.step}
                    value={readingSettings[slider.key]}
                    onChange={(e) => updateSetting(slider.key, parseFloat(e.target.value))}
                    className="range range-warning range-sm w-full"
                  />
                </div>
              ))}

              {/* Alignment */}
              <div>
                <p className="mb-2 text-sm font-semibold">Alignment</p>
                <div className="grid grid-cols-3 gap-2">
                  {ALIGN_OPTIONS.map((align) => (
                    <button
                      key={align}
                      type="button"
                      onClick={() => updateSetting("textAlignment", align)}
                      aria-pressed={readingSettings.textAlignment === align}
                      className={`rounded-xl border py-2 text-sm font-semibold transition-colors ${
                        readingSettings.textAlignment === align
                          ? "border-gold bg-gold/15 text-gold"
                          : "border-base-content/15 text-base-content/60 hover:border-gold/50"
                      }`}
                    >
                      {startCase(align)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Background */}
              <label className="flex cursor-pointer items-center justify-between gap-4">
                <span>
                  <span className="block text-sm font-semibold">Striped background</span>
                  <span className="block text-xs text-base-content/50">Gradient behind the text</span>
                </span>
                <input
                  type="checkbox"
                  className="toggle toggle-warning"
                  checked={readingSettings.backgroundGradient}
                  onChange={(e) => updateSetting("backgroundGradient", e.target.checked)}
                />
              </label>
            </div>

            <div className="border-t border-base-content/10 p-4">
              <button type="button" className="btn btn-ghost btn-sm w-full rounded-full" onClick={() => setReadingSettings(DEFAULT_SETTINGS)}>
                Reset to defaults
              </button>
            </div>
          </aside>
        </>
      )}

      {/* Unlock confirmation: bottom sheet on phones. Stays open (with a spinner) until the chapter loads. */}
      <dialog
        ref={unlockModal}
        className="modal modal-bottom sm:modal-middle"
        onCancel={(e) => unlockLoading && e.preventDefault()}
      >
        <div className="modal-box rounded-t-3xl sm:rounded-3xl">
          <h3 className="font-erica text-xl tracking-wide text-gold">Unlock this chapter?</h3>
          <p className="py-3 text-base-content/70">
            This costs{" "}
            <span className="inline-flex items-center gap-1 font-bold text-gold">
              <GiTwoCoins /> {chapter?.coinCost}
            </span>{" "}
            coins.
          </p>
          <div className="modal-action">
            <button type="button" className="btn btn-ghost rounded-full" onClick={() => unlockModal.current?.close()} disabled={unlockLoading}>
              Cancel
            </button>
            <button
              type="button"
              className="btn min-w-32 rounded-full border-none bg-gold text-black hover:bg-gold/90"
              onClick={handleUnlockChapter}
              disabled={unlockLoading}
            >
              {unlockLoading ? <span className="loading loading-spinner loading-sm" /> : "Unlock"}
            </button>
          </div>
        </div>
        {!unlockLoading && (
          <form method="dialog" className="modal-backdrop">
            <button aria-label="Close">close</button>
          </form>
        )}
      </dialog>
    </main>
  );
}

export default BookReader;