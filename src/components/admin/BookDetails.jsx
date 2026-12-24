import { useState, useEffect, useRef } from "react";
import api from "../../api/axios";
import { startCase, truncate, capitalize } from "lodash";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  FaHeart, FaRegEye, FaBookOpen, FaLock, FaUnlock, FaEdit, FaBookmark, FaPinterest, FaCheck,
} from "react-icons/fa";
import { RiStickyNoteAddFill, RiFileEditFill } from "react-icons/ri";
import { GrDownload } from "react-icons/gr";
import { LuTrash2 } from "react-icons/lu";
import { GiTwoCoins, GiSpy } from "react-icons/gi";
import { PiSortAscendingBold, PiSortDescendingBold } from "react-icons/pi";
import { useAuth } from "../../context/AuthContext";
import { getCountryFlagCode } from "../../helperFunction";

const DESCRIPTION_PREVIEW = 570;
const cardClass = "rounded-3xl border border-base-content/10 bg-base-200";

// Tag colours. Full class names so Tailwind can see them; each tag always gets the same colour.
const TAG_COLORS = [
  "border-rose-400/40 bg-rose-400/15 text-rose-300",
  "border-amber-400/40 bg-amber-400/15 text-amber-300",
  "border-emerald-400/40 bg-emerald-400/15 text-emerald-300",
  "border-cyan-400/40 bg-cyan-400/15 text-cyan-300",
  "border-sky-400/40 bg-sky-400/15 text-sky-300",
  "border-violet-400/40 bg-violet-400/15 text-violet-300",
  "border-fuchsia-400/40 bg-fuchsia-400/15 text-fuchsia-300",
  "border-orange-400/40 bg-orange-400/15 text-orange-300",
];

const tagColor = (tag) => {
  let hash = 0;
  for (const ch of String(tag)) hash = (hash * 31 + ch.charCodeAt(0)) % 1000003;
  return TAG_COLORS[hash % TAG_COLORS.length];
};

const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });

const formatTime = (date) =>
  new Date(date).toLocaleTimeString("en-US", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" });

function BookDetails() {
  const { id } = useParams();
  const { auth } = useAuth();
  const navigate = useNavigate();

  const deleteModal = useRef(null);
  const unlockModal = useRef(null);
  const pinterestModal = useRef(null);

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [activeTab, setActiveTab] = useState("chapters");
  const [isLiked, setIsLiked] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [likeLoading, setLikeLoading] = useState(false);
  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Auto-unlock modal
  const [isSavingUnlock, setIsSavingUnlock] = useState(false);
  const [unlockSettings, setUnlockSettings] = useState({ isEnabled: false, count: 1, time: "00:00" });

  // true = newest first
  const [isSortDesc, setIsSortDesc] = useState(true);

  // Pinterest
  const [generatingPinterestId, setGeneratingPinterestId] = useState(null);
  const [isPublishingPinterest, setIsPublishingPinterest] = useState(false);
  const [pinterestPreview, setPinterestPreview] = useState({ chapterId: null, chapterNo: null, imageBase64: null, text: null });

  // Fetch book details and like/bookmark status
  useEffect(() => {
    const fetchBook = async () => {
      setLoading(true);
      try {
        const bookResponse = await api.get(`/books/${id}`);
        const fetchedBook = bookResponse.data.data;

        // Redirect to the slug URL if we arrived with an old ID
        if (fetchedBook.slug && id !== fetchedBook.slug) {
          navigate(`/admin/books/${fetchedBook.slug}`, { replace: true });
          return;
        }

        const realId = fetchedBook._id;
        const [likeResponse, bookmarkResponse] = await Promise.all([
          auth?.token
            ? api.get(`/books/${realId}/like-status`, { headers: { Authorization: `Bearer ${auth.token}` } })
            : Promise.resolve({ data: { isLiked: false } }),
          auth?.token
            ? api.get(`/books/${realId}/bookmark-status`, { headers: { Authorization: `Bearer ${auth.token}` } })
            : Promise.resolve({ data: { isBookmarked: false } }),
        ]);

        setBook(fetchedBook);
        setIsLiked(likeResponse.data.isLiked);
        setIsBookmarked(bookmarkResponse.data.isBookmarked);
        setError(null);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load book details.");
      } finally {
        setLoading(false);
      }
    };
    fetchBook();
  }, [id, auth?.token, navigate]);

  // Clear messages after a few seconds
  useEffect(() => {
    if (error || success) {
      const timer = setTimeout(() => {
        setError(null);
        setSuccess(null);
      }, error ? 10000 : 4000);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  const handleToggleLike = async () => {
    if (!auth?.token) {
      setError("Please log in to like this book.");
      navigate("/login", { state: { from: `/admin/books/${id}` } });
      return;
    }
    setLikeLoading(true);
    const prevIsLiked = isLiked;
    const prevCount = book.likeCount;
    // Optimistic update
    setIsLiked(!isLiked);
    setBook((prev) => ({ ...prev, likeCount: isLiked ? prev.likeCount - 1 : prev.likeCount + 1 }));
    try {
      await api.post(`/books/${book._id}/toggle-like`, {}, { headers: { Authorization: `Bearer ${auth?.token}` } });
      setError(null);
    } catch (err) {
      setIsLiked(prevIsLiked);
      setBook((prev) => ({ ...prev, likeCount: prevCount }));
      setError(err.response?.data?.error || "Failed to toggle like.");
    } finally {
      setLikeLoading(false);
    }
  };

  const handleToggleBookmark = async () => {
    if (!auth?.token) {
      setError("Please log in to bookmark this book.");
      navigate("/login", { state: { from: `/admin/books/${id}` } });
      return;
    }
    setBookmarkLoading(true);
    const prevIsBookmarked = isBookmarked;
    setIsBookmarked(!isBookmarked);
    try {
      await api.post(`/books/${book._id}/toggle-bookmark`, {}, { headers: { Authorization: `Bearer ${auth?.token}` } });
      setError(null);
    } catch (err) {
      setIsBookmarked(prevIsBookmarked);
      setError(err.response?.data?.error || "Failed to toggle bookmark.");
    } finally {
      setBookmarkLoading(false);
    }
  };

  const handleDelete = async () => {
    setDeleteLoading(true);
    try {
      await api.delete(`/admin/books/${book._id}`, { headers: { Authorization: `Bearer ${auth?.token}` } });
      setError(null);
      deleteModal.current?.close();
      navigate("/admin/books");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete book.");
      setDeleteLoading(false);
    }
  };

  const openUnlockModal = () => {
    setUnlockSettings({
      isEnabled: book.isAutoUnlockEnabled || false,
      count: book.autoUnlockCount || 1,
      time: book.autoUnlockTime || "00:00",
    });
    unlockModal.current?.showModal();
  };

  const handleSaveUnlockSettings = async () => {
    setIsSavingUnlock(true);
    const payload = { ...unlockSettings, count: Math.max(1, Number(unlockSettings.count) || 1) };
    try {
      await api.patch(`/books/${book._id}/toggle-auto-unlock`, payload, {
        headers: { Authorization: `Bearer ${auth?.token}` },
      });
      setBook((prev) => ({
        ...prev,
        isAutoUnlockEnabled: payload.isEnabled,
        autoUnlockCount: payload.count,
        autoUnlockTime: payload.time,
      }));
      unlockModal.current?.close();
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to toggle auto-unlock.");
    } finally {
      setIsSavingUnlock(false);
    }
  };

  const handleGeneratePinterestPreview = async (chapterId, chapterNo) => {
    setGeneratingPinterestId(chapterId);
    try {
      const response = await api.post(
        `/books/${book._id}/chapters/${chapterId}/pinterest`,
        { action: "preview" },
        { headers: { Authorization: `Bearer ${auth?.token}` } }
      );
      setPinterestPreview({
        chapterId,
        chapterNo,
        imageBase64: response.data.data.imageBase64,
        text: response.data.data.text,
      });
      pinterestModal.current?.showModal();
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to generate Pinterest preview.");
    } finally {
      setGeneratingPinterestId(null);
    }
  };

  const handlePublishToPinterest = async () => {
    setIsPublishingPinterest(true);
    try {
      await api.post(
        `/books/${book._id}/chapters/${pinterestPreview.chapterId}/pinterest`,
        { action: "publish", imageBase64: pinterestPreview.imageBase64, text: pinterestPreview.text },
        { headers: { Authorization: `Bearer ${auth?.token}` } }
      );
      pinterestModal.current?.close();
      setPinterestPreview({ chapterId: null, chapterNo: null, imageBase64: null, text: null });
      setSuccess("Published to Pinterest");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to publish to Pinterest.");
    } finally {
      setIsPublishingPinterest(false);
    }
  };

  const handleDownloadImage = () => {
    if (!pinterestPreview.imageBase64) return;
    const link = document.createElement("a");
    link.href = `data:image/jpeg;base64,${pinterestPreview.imageBase64}`;
    link.download = `${book?.title} chapter ${pinterestPreview.chapterNo} - Novel Angel.jpeg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const chapters = book?.chapters || [];
  const freeCount = chapters.filter((ch) => ch.isLocked === false).length;
  const sortedChapters = [...chapters].sort((a, b) => (isSortDesc ? b.chapterNo - a.chapterNo : a.chapterNo - b.chapterNo));
  const description = book?.description || "";
  const descriptionIsLong = description.length > DESCRIPTION_PREVIEW;
  const bookPath = book ? book.slug || book._id : id;

  const details = book
    ? [
        { label: "Author", value: startCase(book.author) },
        { label: "Released", value: new Date(book.createdAt).getUTCFullYear() },
        { label: "Chapters", value: chapters.length },
        { label: "Free chapters", value: freeCount },
        { label: "Category", value: startCase(book.category) },
        { label: "Uploaded by", value: startCase(book.uploadedBy?.username) },
      ]
    : [];

  return (
    <main className="mx-auto max-w-6xl p-4 md:p-6">
      {/* Toasts */}
      {(error || success) && (
        <div className="toast toast-top toast-center z-50 animate__animated animate__fadeInDown">
          {error && (
            <div role="alert" className="alert alert-error shadow-lg">
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div role="status" className="alert alert-success shadow-lg">
              <span>{success}</span>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[20rem_1fr] lg:items-start">
        {/* ───────── Left: cover, tags, facts ───────── */}
        <div className="space-y-4">
          {loading ? (
            <>
              <div className="skeleton aspect-[3/4] w-full rounded-3xl" />
              <div className="flex gap-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="skeleton h-6 w-16 rounded-full" />
                ))}
              </div>
              <div className="skeleton h-64 w-full rounded-3xl" />
            </>
          ) : book ? (
            <>
              <div className="relative mx-auto aspect-[3/4] w-full max-w-sm overflow-hidden rounded-3xl shadow-xl lg:max-w-none">
                <img src={book.bookImage} alt={book.title} decoding="async" className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />

                <span
                  className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold ${
                    book.status === "ongoing" ? "bg-yellow-500 text-black" : "bg-green-500 text-black"
                  }`}
                >
                  {capitalize(book.status)}
                </span>
                {book.isPublished === false && (
                  <span className="absolute right-3 top-3 rounded-full bg-info px-3 py-1 text-xs font-bold text-info-content">
                    Admin only
                  </span>
                )}

                <div className="absolute inset-x-0 bottom-0 flex justify-between p-4 text-sm font-semibold">
                  <span className="flex items-center gap-1.5 text-gold"><FaHeart /> {book.likeCount || 0}</span>
                  <span className="flex items-center gap-1.5 text-white/70"><FaRegEye /> {book.views || 0}</span>
                </div>
              </div>

              {book.tags?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {book.tags.map((tag) => (
                    <span key={tag} className={`rounded-full border px-3 py-1 text-xs font-semibold ${tagColor(tag)}`}>
                      {startCase(tag)}
                    </span>
                  ))}
                </div>
              )}

              <section className={`${cardClass} p-5`}>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
                  {details.map((item) => (
                    <div key={item.label} className="min-w-0">
                      <dt className="text-xs text-base-content/50">{item.label}</dt>
                      <dd className="truncate text-sm font-semibold">{item.value}</dd>
                    </div>
                  ))}
                  <div className="col-span-2 border-t border-base-content/10 pt-4">
                    <dt className="text-xs text-base-content/50">Daily auto-unlock</dt>
                    <dd className={`text-sm font-semibold ${book.isAutoUnlockEnabled ? "text-success" : "text-base-content/40"}`}>
                      {book.isAutoUnlockEnabled
                        ? `${book.autoUnlockCount || 1} chapter(s) daily at ${book.autoUnlockTime || "00:00"}`
                        : "Off"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex items-center gap-3">
                  {book.country && (
                    <img
                      src={`https://hatscripts.github.io/circle-flags/flags/${getCountryFlagCode(book.country)}.svg`}
                      alt={`${book.country} flag`}
                      className="h-8 w-8 shrink-0 rounded-full object-cover"
                      onError={(e) => {
                        e.target.src = "https://hatscripts.github.io/circle-flags/flags/un.svg";
                      }}
                    />
                  )}
                  <Link
                    to={`/admin/books/${bookPath}/read`}
                    className="btn flex-1 gap-2 rounded-full border-none bg-gold text-black hover:bg-gold/90"
                  >
                    <FaBookOpen /> Start reading
                  </Link>
                </div>

                {book.buyMeACoffeeLink && (
                  <a
                    href={book.buyMeACoffeeLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline btn-warning mt-3 w-full gap-2 rounded-full"
                  >
                    <GrDownload /> Buy complete ebook
                  </a>
                )}
              </section>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  className={`btn rounded-full gap-2 ${isBookmarked ? "btn-success" : "btn-outline"}`}
                  onClick={handleToggleBookmark}
                  disabled={bookmarkLoading || !auth?.token}
                  aria-pressed={isBookmarked}
                >
                  {bookmarkLoading ? <span className="loading loading-spinner loading-sm" /> : <FaBookmark />}
                  {isBookmarked ? "Bookmarked" : "Bookmark"}
                </button>
                <button
                  type="button"
                  className={`btn rounded-full gap-2 ${isLiked ? "btn-error" : "btn-outline"}`}
                  onClick={handleToggleLike}
                  disabled={likeLoading || !auth?.token}
                  aria-pressed={isLiked}
                >
                  {likeLoading ? <span className="loading loading-spinner loading-sm" /> : <FaHeart />}
                  {isLiked ? "Liked" : "Like"}
                </button>
              </div>
            </>
          ) : null}
        </div>

        {/* ───────── Right: title, actions, tabs ───────── */}
        <div className="min-w-0 space-y-6">
          {loading ? (
            <div className="space-y-4">
              <div className="skeleton h-10 w-3/4" />
              <div className="skeleton h-10 w-64 rounded-full" />
              <div className="skeleton h-72 w-full rounded-3xl" />
            </div>
          ) : book ? (
            <>
              <header className="space-y-4">
                <h1 className="break-words font-erica text-3xl capitalize leading-tight tracking-wide text-gold md:text-5xl">
                  {book.title}
                </h1>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={openUnlockModal}
                    className={`btn btn-sm gap-2 rounded-full ${book.isAutoUnlockEnabled ? "btn-success" : "btn-outline btn-warning"}`}
                  >
                    {book.isAutoUnlockEnabled ? <FaUnlock /> : <FaLock />}
                    Auto-unlock {book.isAutoUnlockEnabled ? "on" : "off"}
                  </button>
                  <Link to={`/admin/books/${bookPath}/edit`} className="btn btn-outline btn-sm gap-2 rounded-full">
                    <FaEdit /> Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => deleteModal.current?.showModal()}
                    className="btn btn-outline btn-error btn-sm gap-2 rounded-full"
                  >
                    <LuTrash2 /> Delete
                  </button>
                </div>
              </header>

              {/* Tabs */}
              <div role="tablist" aria-label="Book sections" className="grid w-full grid-cols-2 gap-1 rounded-full border border-base-content/10 bg-base-200 p-1 sm:w-80">
                {[
                  { id: "summary", label: "Summary" },
                  { id: "chapters", label: `Chapters (${chapters.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-full py-2 text-sm font-semibold transition-colors ${
                      activeTab === tab.id ? "bg-gold text-black shadow" : "text-base-content/60 hover:text-base-content"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Summary */}
              {activeTab === "summary" && (
                <section className={`${cardClass} p-5 md:p-6`}>
                  {description ? (
                    <>
                      <p className="whitespace-pre-wrap leading-relaxed text-base-content/80">
                        {showFullDescription ? description : truncate(description, { length: DESCRIPTION_PREVIEW })}
                      </p>
                      {descriptionIsLong && (
                        <button
                          type="button"
                          className="mt-3 text-sm font-semibold text-gold hover:underline"
                          onClick={() => setShowFullDescription((v) => !v)}
                        >
                          {showFullDescription ? "Show less" : "Show more"}
                        </button>
                      )}
                    </>
                  ) : (
                    <p className="text-base-content/50">No description yet.</p>
                  )}
                </section>
              )}

              {/* Chapters */}
              {activeTab === "chapters" && (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setIsSortDesc((v) => !v)}
                      className="btn btn-ghost btn-sm gap-2 rounded-full text-base-content/70"
                    >
                      {isSortDesc ? <PiSortDescendingBold className="text-lg" /> : <PiSortAscendingBold className="text-lg" />}
                      {isSortDesc ? "Newest first" : "Oldest first"}
                    </button>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/admin/books/${bookPath}/agent`}
                        className="btn btn-circle btn-outline btn-sm"
                        title="Agent console"
                        aria-label="Agent console"
                      >
                        <GiSpy className="text-lg" />
                      </Link>
                      <Link
                        to={`/admin/add-chapter/${bookPath}`}
                        className="btn btn-sm gap-2 rounded-full border-none bg-gold text-black hover:bg-gold/90"
                      >
                        <RiStickyNoteAddFill className="text-base" /> Add chapter
                      </Link>
                    </div>
                  </div>

                  {sortedChapters.length > 0 ? (
                    <ul className={`${cardClass} divide-y divide-base-content/10 overflow-hidden`}>
                      {sortedChapters.map((chapter) => (
                        <li key={chapter._id} className="flex items-center gap-3 p-3 transition-colors hover:bg-base-300/40 sm:gap-4 sm:p-4">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm ${
                              chapter.isLocked ? "bg-gold/15 text-gold" : "bg-success/15 text-success"
                            }`}
                            title={chapter.isLocked ? "Premium" : "Free"}
                          >
                            {chapter.isLocked ? <FaLock /> : <FaCheck />}
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="break-words font-semibold capitalize leading-snug">
                              <span className="text-base-content/50">{chapter.chapterNo}.</span> {chapter.title}
                            </p>
                            <p className="mt-0.5 text-xs text-base-content/50">
                              {chapter.isLocked && chapter.scheduledReleaseDate ? (
                                <>
                                  <span className="text-warning">Scheduled (NYC)</span>{" "}
                                  {formatDate(chapter.scheduledReleaseDate)} at {formatTime(chapter.scheduledReleaseDate)}
                                </>
                              ) : (
                                <>Released {formatDate(chapter.createdAt)}</>
                              )}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleGeneratePinterestPreview(chapter._id, chapter.chapterNo)}
                              disabled={generatingPinterestId === chapter._id}
                              className="btn glass btn-circle glass-shimmer-hover bg-red-500/40 hover:bg-red-500 btn-sm"
                              title="Generate Pinterest pin"
                              aria-label={`Pinterest pin for chapter ${chapter.chapterNo}`}
                            >
                              {generatingPinterestId === chapter._id ? (
                                <span className="loading loading-spinner loading-xs" />
                              ) : (
                                <FaPinterest className="text-lg text-gray-200" />
                              )}
                            </button>
                            <Link
                              to={`/admin/books/${bookPath}/chapters/${chapter._id}/edit`}
                              className="btn btn-circle btn-ghost btn-sm"
                              title="Edit chapter"
                              aria-label={`Edit chapter ${chapter.chapterNo}`}
                            >
                              <RiFileEditFill className="text-base" />
                            </Link>
                            <Link
                              to={`/admin/books/${bookPath}/read?chapterNo=${chapter.chapterNo}`}
                              className="btn btn-outline btn-sm min-w-[4.5rem] gap-1 rounded-full"
                              title="Read chapter"
                            >
                              {chapter.coinCost && chapter.isLocked ? (
                                <>
                                  <GiTwoCoins className="text-gold" /> {chapter.coinCost}
                                </>
                              ) : (
                                "Read"
                              )}
                            </Link>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className={`${cardClass} px-6 py-12 text-center text-base-content/50`}>No chapters uploaded yet.</div>
                  )}
                </section>
              )}
            </>
          ) : null}
        </div>
      </div>

      {/* ───────── Modals ───────── */}
      <dialog ref={deleteModal} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-t-3xl sm:rounded-3xl">
          <h3 className="font-erica capitalize text-3xl tracking-wide text-gold">Delete this book?</h3>
          <p className="py-4 text-base-content/70">
            This also deletes all of its chapters and vocab. This can&apos;t be undone.
          </p>
          <div className="modal-action">
            <button type="button" className="btn btn-ghost rounded-full" onClick={() => deleteModal.current?.close()} disabled={deleteLoading}>
              Cancel
            </button>
            <button type="button" className="btn btn-error rounded-full" onClick={handleDelete} disabled={deleteLoading}>
              {deleteLoading && <span className="loading loading-spinner loading-sm" />}
              {deleteLoading ? "Deleting..." : "Delete book"}
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button aria-label="Close">close</button></form>
      </dialog>

      <dialog ref={unlockModal} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-t-3xl sm:rounded-3xl">
          <h3 className="font-erica text-xl tracking-wide text-gold">Auto-unlock</h3>
          {book && (
            <p className="mt-1 text-sm text-base-content/60">
              Daily releases for <span className="font-semibold text-base-content">{book.title}</span>
            </p>
          )}

          <div className="mt-5 space-y-5">
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-base-content/10 bg-base-200 p-4">
              <span>
                <span className="block font-semibold">Enable auto-unlock</span>
                <span className="block text-xs text-base-content/50">Release chapters on a schedule.</span>
              </span>
              <input
                type="checkbox"
                className="toggle toggle-success"
                checked={unlockSettings.isEnabled}
                onChange={(e) => setUnlockSettings({ ...unlockSettings, isEnabled: e.target.checked })}
              />
            </label>

            {unlockSettings.isEnabled && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="form-control">
                  <span className="mb-1.5 text-sm font-semibold">Chapters per day</span>
                  <input
                    type="number"
                    min="1"
                    className="input input-bordered rounded-xl focus:border-gold focus:outline-none"
                    value={unlockSettings.count}
                    onChange={(e) => setUnlockSettings({ ...unlockSettings, count: e.target.value })}
                  />
                </label>
                <label className="form-control">
                  <span className="mb-1.5 text-sm font-semibold">Release time (NYC)</span>
                  <input
                    type="time"
                    className="input input-bordered rounded-xl focus:border-gold focus:outline-none"
                    value={unlockSettings.time}
                    onChange={(e) => setUnlockSettings({ ...unlockSettings, time: e.target.value })}
                  />
                </label>
              </div>
            )}
          </div>

          <div className="modal-action">
            <button type="button" className="btn btn-ghost rounded-full" onClick={() => unlockModal.current?.close()} disabled={isSavingUnlock}>
              Cancel
            </button>
            <button
              type="button"
              className="btn w-28 rounded-full border-none bg-gold text-black hover:bg-gold/90"
              onClick={handleSaveUnlockSettings}
              disabled={isSavingUnlock}
            >
              {isSavingUnlock ? <span className="loading loading-spinner loading-sm" /> : "Save"}
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button aria-label="Close">close</button></form>
      </dialog>

      <dialog ref={pinterestModal} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box max-w-md rounded-t-3xl sm:rounded-3xl">
          <h3 className="flex items-center gap-2 font-erica text-xl tracking-wide text-red-400">
            <FaPinterest /> Pinterest preview
          </h3>

          <div className="mt-4 flex justify-center rounded-2xl border border-base-content/10 bg-base-200 p-3">
            {pinterestPreview.imageBase64 ? (
              <img
                src={`data:image/jpeg;base64,${pinterestPreview.imageBase64}`}
                alt="Pinterest pin preview"
                className="max-h-[60vh] rounded-xl object-contain shadow-xl"
              />
            ) : (
              <div className="skeleton h-72 w-full" />
            )}
          </div>

          <div className="modal-action flex-wrap justify-center gap-2 sm:justify-end">
            <button type="button" className="btn btn-ghost rounded-full" onClick={() => pinterestModal.current?.close()} disabled={isPublishingPinterest}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-outline rounded-full gap-2"
              onClick={handleDownloadImage}
              disabled={isPublishingPinterest || !pinterestPreview.imageBase64}
            >
              <GrDownload /> Download
            </button>
            <button
              type="button"
              className="btn rounded-full border-none bg-red-600 text-white hover:bg-red-700 gap-2"
              onClick={handlePublishToPinterest}
              disabled={isPublishingPinterest}
            >
              {isPublishingPinterest ? <span className="loading loading-spinner loading-sm" /> : <FaPinterest />}
              Publish pin
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button aria-label="Close">close</button></form>
      </dialog>
    </main>
  );
}

export default BookDetails;