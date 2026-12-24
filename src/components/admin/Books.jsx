import { useState, useEffect } from "react";
import api from "../../api/axios";
import { startCase } from "lodash";
import Tippy from "@tippyjs/react";
import { FaHeart, FaRegEye, FaRegEdit } from "react-icons/fa";
import { LuTrash2, LuCalendarClock } from "react-icons/lu";
import { Link, useSearchParams } from "react-router-dom";
import { BiBookContent } from "react-icons/bi";
import "tippy.js/dist/tippy.css";
import { useAuth } from "../../context/AuthContext";
import { getCountryFlagCode } from "../../helperFunction";

const LIMIT = 12; // Books per page

// Page numbers with ellipses, e.g. 1 … 4 5 6 … 20
function getPageItems(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const items = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) items.push("gap-" + p);
    items.push(p);
  });
  return items;
}

function BookCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-base-content/10 bg-base-200">
      <div className="skeleton aspect-[3/4] w-full rounded-none" />
      <div className="space-y-3 p-3">
        <div className="skeleton h-4 w-3/4" />
        <div className="skeleton h-3 w-1/2" />
        <div className="skeleton h-8 w-full rounded-full" />
      </div>
    </div>
  );
}

function Books() {
  const { auth } = useAuth();
  const [searchParams] = useSearchParams();
  const [books, setBooks] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, currentPage: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleteBookId, setDeleteBookId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Auto-unlock modal state
  const [selectedUnlockBook, setSelectedUnlockBook] = useState(null);
  const [isSavingUnlock, setIsSavingUnlock] = useState(false);
  const [unlockSettings, setUnlockSettings] = useState({ isEnabled: false, count: 1, time: "00:00" });

  // ?autoUnlock=true shows only books with auto-unlock configured
  const isAutoUnlockFilter = searchParams.get("autoUnlock") === "true";

  // Back to page 1 whenever the filter changes
  useEffect(() => {
    setPagination((prev) => ({ ...prev, currentPage: 1 }));
  }, [isAutoUnlockFilter]);

  useEffect(() => {
    const fetchBooks = async () => {
      setLoading(true);
      try {
        let url = `/books?page=${pagination.currentPage}&limit=${LIMIT}`;
        if (isAutoUnlockFilter) url += `&autoUnlock=true`;

        const response = await api.get(url);
        setBooks(response.data.data);
        setPagination({
          total: response.data.pagination.total,
          currentPage: response.data.pagination.currentPage,
          totalPages: response.data.pagination.totalPages,
        });
        setError(null);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load books.");
      } finally {
        setLoading(false);
      }
    };
    fetchBooks();
  }, [pagination.currentPage, isAutoUnlockFilter]);

  // Clear error after 5 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const handlePageChange = (page) => {
    if (page >= 1 && page <= pagination.totalPages) {
      setPagination((prev) => ({ ...prev, currentPage: page }));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const openDeleteModal = (book) => {
    setDeleteBookId(book._id);
    document.getElementById("delete-book-modal").showModal();
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await api.delete(`/admin/books/${deleteBookId}`, {
        headers: { Authorization: `Bearer ${auth?.token}` },
      });
      setBooks((prev) => prev.filter((book) => book._id !== deleteBookId));
      setPagination((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
      setError(null);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete book.");
    } finally {
      setIsDeleting(false);
      document.getElementById("delete-book-modal").close();
    }
  };

  const openUnlockModal = (book) => {
    setSelectedUnlockBook(book);
    setUnlockSettings({
      isEnabled: book.isAutoUnlockEnabled || false,
      count: book.autoUnlockCount || 1,
      time: book.autoUnlockTime || "00:00",
    });
    document.getElementById("auto-unlock-modal").showModal();
  };

  const handleSaveUnlockSettings = async () => {
    setIsSavingUnlock(true);
    const payload = { ...unlockSettings, count: Math.max(1, Number(unlockSettings.count) || 1) };
    try {
      await api.patch(`/books/${selectedUnlockBook._id}/toggle-auto-unlock`, payload, {
        headers: { Authorization: `Bearer ${auth?.token}` },
      });

      // Update local state so the card reflects the change without a refresh
      setBooks((prev) =>
        prev.map((b) =>
          b._id === selectedUnlockBook._id
            ? { ...b, isAutoUnlockEnabled: payload.isEnabled, autoUnlockCount: payload.count, autoUnlockTime: payload.time }
            : b
        )
      );
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update unlock settings.");
    } finally {
      setIsSavingUnlock(false);
      document.getElementById("auto-unlock-modal").close();
    }
  };

  const bookToDelete = books.find((b) => b._id === deleteBookId);

  return (
    <main className="p-4 md:p-6">
      {/* Error toast */}
      {error && (
        <div className="toast toast-top toast-center z-50 animate__animated animate__fadeInDown">
          <div role="alert" className="alert alert-error shadow-lg">
            <span>{error}</span>
            <button type="button" className="btn btn-ghost btn-xs" aria-label="Dismiss" onClick={() => setError(null)}>
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-erica text-3xl tracking-wide text-gold md:text-4xl">
            {isAutoUnlockFilter ? "Auto-unlocking books" : "All books"}
          </h1>
          <p className="mt-1 text-sm text-base-content/60">
            {loading ? "Loading…" : `${pagination.total.toLocaleString()} ${pagination.total === 1 ? "book" : "books"}`}
          </p>
        </div>

        <div className="join">
          <Link to="/admin/books" className={`btn btn-sm join-item ${!isAutoUnlockFilter ? "btn-active" : ""}`}>
            All
          </Link>
          <Link to="/admin/books?autoUnlock=true" className={`btn btn-sm join-item gap-1 ${isAutoUnlockFilter ? "btn-active" : ""}`}>
            <LuCalendarClock /> Auto-unlock
          </Link>
        </div>
      </header>

      {/* Books grid */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {loading ? (
          Array.from({ length: LIMIT }, (_, i) => <BookCardSkeleton key={i} />)
        ) : books.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center rounded-2xl border border-base-content/10 bg-base-200 p-12 text-center">
            <BiBookContent className="mb-3 text-5xl text-base-content/30" />
            <p className="text-lg font-semibold">No books found</p>
            {isAutoUnlockFilter && (
              <p className="mt-1 text-sm text-base-content/60">No books are configured for daily auto-unlock yet.</p>
            )}
          </div>
        ) : (
          books.map((book) => (
            <article
              key={book._id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-base-content/10 bg-base-200 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/50 hover:shadow-xl"
            >
              {/* Cover */}
              <Link to={`/admin/books/${book.slug || book._id}`} className="relative block aspect-[3/4] overflow-hidden bg-base-300">
                {book.bookImage ? (
                  <img
                    src={book.bookImage}
                    alt={book.title}
                    decoding="async"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-5xl text-base-content/20">
                    <BiBookContent />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/30" />

                {book.country && (
                  <img
                    src={`https://hatscripts.github.io/circle-flags/flags/${getCountryFlagCode(book.country)}.svg`}
                    alt={`${book.country} flag`}
                    className="absolute left-2 top-2 h-6 w-6 rounded-full shadow"
                    onError={(e) => {
                      e.currentTarget.src = "https://hatscripts.github.io/circle-flags/flags/un.svg";
                    }}
                  />
                )}

                {book.isAutoUnlockEnabled && (
                  <span
                    title={`Auto-unlock: ${book.autoUnlockCount || 1}/day at ${book.autoUnlockTime || "00:00"} EST`}
                    className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-success px-2 py-1 text-[10px] font-bold text-success-content shadow"
                  >
                    <LuCalendarClock /> Auto
                  </span>
                )}
              </Link>

              {/* Info */}
              <div className="flex flex-1 flex-col gap-3 p-3">
                <Tippy content={startCase(book.title)} placement="top" arrow={false}>
                  <Link to={`/admin/books/${book.slug || book._id}`} className="line-clamp-1 font-bold transition-colors hover:text-gold">
                    {startCase(book.title)}
                  </Link>
                </Tippy>

                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 text-gold" title="Likes">
                    <FaHeart /> {book.likeCount || 0}
                  </span>
                  <span className="flex items-center gap-1 text-base-content/60" title="Views">
                    <FaRegEye /> {book.views || 0}
                  </span>
                  <span className="flex items-center gap-1 text-cyan-500" title="Chapters">
                    <BiBookContent /> {book.chapters?.length || 0}
                  </span>
                </div>

                {/* Actions */}
                <div className="mt-auto grid grid-cols-3 gap-1.5">
                  <Link
                    to={`/admin/books/${book.slug || book._id}/edit`}
                    className="btn btn-sm btn-ghost rounded-full text-info hover:bg-info/15"
                    aria-label="Edit book"
                    title="Edit"
                  >
                    <FaRegEdit />
                  </Link>
                  <button
                    type="button"
                    className={`btn btn-sm btn-ghost rounded-full ${book.isAutoUnlockEnabled ? "text-success hover:bg-success/15" : "text-secondary hover:bg-secondary/15"}`}
                    onClick={() => openUnlockModal(book)}
                    aria-label="Auto-unlock settings"
                    title="Auto-unlock settings"
                  >
                    <LuCalendarClock />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost rounded-full text-error hover:bg-error/15"
                    onClick={() => openDeleteModal(book)}
                    aria-label="Delete book"
                    title="Delete"
                  >
                    <LuTrash2 />
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Pagination */}
      {!loading && pagination.totalPages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex justify-center">
          <div className="join">
            <button
              type="button"
              className="btn btn-sm join-item"
              onClick={() => handlePageChange(pagination.currentPage - 1)}
              disabled={pagination.currentPage === 1}
            >
              Previous
            </button>
            {getPageItems(pagination.currentPage, pagination.totalPages).map((item) =>
              typeof item === "string" ? (
                <button key={item} type="button" className="btn btn-sm btn-disabled join-item" tabIndex={-1}>
                  …
                </button>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={`btn btn-sm join-item ${pagination.currentPage === item ? "btn-active bg-gold text-black hover:bg-gold" : ""}`}
                  onClick={() => handlePageChange(item)}
                >
                  {item}
                </button>
              )
            )}
            <button
              type="button"
              className="btn btn-sm join-item"
              onClick={() => handlePageChange(pagination.currentPage + 1)}
              disabled={pagination.currentPage === pagination.totalPages}
            >
              Next
            </button>
          </div>
        </nav>
      )}

      {/* Delete modal */}
      <dialog id="delete-book-modal" className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-t-3xl sm:rounded-3xl">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-error/15 text-xl text-error">
            <LuTrash2 />
          </div>
          <h3 className="text-lg font-bold">Delete this book?</h3>
          <p className="py-3 text-sm text-base-content/70">
            {bookToDelete ? <b className="text-base-content">{startCase(bookToDelete.title)}</b> : "This book"} and all of its chapters will be permanently deleted. This can’t be undone.
          </p>
          <div className="modal-action">
            <button type="button" className="btn btn-ghost rounded-full" onClick={() => document.getElementById("delete-book-modal").close()} disabled={isDeleting}>
              Cancel
            </button>
            <button type="button" className="btn btn-error rounded-full" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? <span className="loading loading-spinner loading-sm" /> : "Delete book"}
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button type="submit">close</button>
        </form>
      </dialog>

      {/* Auto-unlock modal */}
      <dialog id="auto-unlock-modal" className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-t-3xl sm:rounded-3xl">
          <h3 className="font-erica text-2xl tracking-wide text-gold">Auto-unlock</h3>
          {selectedUnlockBook && (
            <p className="mb-5 mt-1 text-sm text-base-content/60">
              Daily chapter releases for <b className="text-base-content">{startCase(selectedUnlockBook.title)}</b>
            </p>
          )}

          <div className="space-y-4">
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-base-content/10 bg-base-200 p-4">
              <span>
                <span className="block font-semibold">Enable auto-unlock</span>
                <span className="mt-0.5 block text-xs text-base-content/60">Release chapters automatically on a schedule.</span>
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
                  <span className="label-text mb-1 font-medium">Chapters per day</span>
                  <input
                    type="number"
                    min="1"
                    className="input input-bordered rounded-xl focus:border-gold focus:outline-none"
                    value={unlockSettings.count}
                    onChange={(e) => setUnlockSettings({ ...unlockSettings, count: e.target.value })}
                  />
                </label>
                <label className="form-control">
                  <span className="label-text mb-1 font-medium">Release time (New York)</span>
                  <input
                    type="time"
                    className="input input-bordered rounded-xl focus:border-gold focus:outline-none [&::-webkit-calendar-picker-indicator]:invert"
                    value={unlockSettings.time}
                    onChange={(e) => setUnlockSettings({ ...unlockSettings, time: e.target.value })}
                  />
                </label>
              </div>
            )}
          </div>

          <div className="modal-action mt-6">
            <button type="button" className="btn btn-ghost rounded-full" onClick={() => document.getElementById("auto-unlock-modal").close()} disabled={isSavingUnlock}>
              Cancel
            </button>
            <button
              type="button"
              className="btn rounded-full border-none bg-gold px-8 text-black hover:bg-gold/90"
              onClick={handleSaveUnlockSettings}
              disabled={isSavingUnlock}
            >
              {isSavingUnlock ? <span className="loading loading-spinner loading-sm" /> : "Save"}
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button type="submit">close</button>
        </form>
      </dialog>
    </main>
  );
}

export default Books;