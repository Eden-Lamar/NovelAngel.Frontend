import { useState, useEffect } from "react";
import { BsPeopleFill } from "react-icons/bs";
import { ImBooks } from "react-icons/im";
import { GrInProgress } from "react-icons/gr";
import { IoCheckmarkDoneCircle } from "react-icons/io5";
import { FaUnlock, FaTrophy, FaArrowRight } from "react-icons/fa";
import api from "../api/axios";
import { Link } from "react-router-dom";
import { startCase, truncate } from "lodash";
import { useAuth } from "../context/AuthContext";
import { getCountryFlagCode } from "../helperFunction";

// Static class names so Tailwind can see them
const TONES = {
  blue: "bg-blue-500/15 text-blue-400",
  amber: "bg-amber-500/15 text-amber-400",
  green: "bg-green-500/15 text-green-400",
  rose: "bg-rose-500/15 text-rose-400",
  violet: "bg-violet-500/15 text-violet-400",
  cyan: "bg-cyan-500/15 text-cyan-400",
};

const tileClass = "group flex flex-col justify-between rounded-3xl border border-base-content/10 bg-base-200 p-5";
const linkTileClass = `${tileClass} transition-all hover:-translate-y-0.5 hover:border-gold/50`;

function AdminDashboard() {
  const { auth } = useAuth();
  const [stats, setStats] = useState({
    totalBooks: 0,
    ongoingBooks: 0,
    completedBooks: 0,
    totalCustomers: 0,
    autoUnlockingBooks: 0,
  });
  const [books, setBooks] = useState([]);
  const [booksError, setBooksError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch stats and recent books. Each can fail without hiding the other.
  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      const [statsResult, booksResult] = await Promise.allSettled([
        api.get("/admin/dashboard", { headers: { Authorization: `Bearer ${auth?.token}` } }),
        api.get("/books?limit=6"),
      ]);

      if (statsResult.status === "fulfilled") {
        setStats(statsResult.value.data.data);
        setError(null);
      } else {
        setError(statsResult.reason?.response?.data?.error || "Failed to load dashboard stats.");
      }

      if (booksResult.status === "fulfilled") {
        setBooks(booksResult.value.data.data);
        setBooksError(null);
      } else {
        setBooksError(booksResult.reason?.response?.data?.message || "Failed to load books.");
      }
      setLoading(false);
    };
    fetchStats();
  }, [auth?.token]);

  // Clear error messages after 5 seconds
  useEffect(() => {
    if (error || booksError) {
      const timer = setTimeout(() => {
        setError(null);
        setBooksError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, booksError]);

  const tiles = [
    { label: "Books", value: stats.totalBooks, icon: <ImBooks />, tone: "blue", to: "/admin/books" },
    { label: "Ongoing", value: stats.ongoingBooks, icon: <GrInProgress />, tone: "amber" },
    { label: "Completed", value: stats.completedBooks, icon: <IoCheckmarkDoneCircle />, tone: "green" },
    { label: "Customers", value: stats.totalCustomers, icon: <BsPeopleFill />, tone: "rose", to: "/admin/customers" },
    { label: "Auto-unlocking", value: stats.autoUnlockingBooks, icon: <FaUnlock />, tone: "violet", to: "/admin/books?autoUnlock=true" },
  ];

  const tileBody = (tile) => (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-base-content/90">{tile.label}</span>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg ${TONES[tile.tone]}`}>{tile.icon}</span>
      </div>
      <div className="mt-6">
        {loading ? (
          <div className="skeleton h-10 w-16" />
        ) : (
          <p className="text-4xl font-extrabold tabular-nums">{error ? "—" : (tile.value ?? 0).toLocaleString()}</p>
        )}
      </div>
    </>
  );

  return (
    <main className="mx-auto max-w-6xl p-4 md:p-6">
      {/* Toasts */}
      {(error || booksError) && (
        <div className="toast toast-top toast-center z-50 animate__animated animate__fadeInDown">
          <div role="alert" className="alert alert-error shadow-lg">
            <span>{error || booksError}</span>
          </div>
        </div>
      )}

      <header className="mb-6">
        <h1 className="font-erica text-5xl tracking-wide text-gold">Dashboard</h1>
        <p className="mt-1 text-sm text-base-content/60">A quick look at your library and readers.</p>
      </header>

      {/* Stat tiles */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {tiles.map((tile) =>
          tile.to ? (
            <Link key={tile.label} to={tile.to} className={linkTileClass}>
              {tileBody(tile)}
            </Link>
          ) : (
            <div key={tile.label} className={tileClass}>
              {tileBody(tile)}
            </div>
          )
        )}

        <Link to="/admin/rewards" className={`${linkTileClass} col-span-2 lg:col-span-1`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-base-content/60">Rewards &amp; KPIs</span>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg ${TONES.cyan}`}>
              <FaTrophy />
            </span>
          </div>
          <p className="mt-6 flex items-center gap-2 text-lg font-bold text-gold">
            Manage economy &amp; rules
            <FaArrowRight className="text-sm transition-transform group-hover:translate-x-1" />
          </p>
        </Link>
      </section>

      {/* Recent books */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-erica text-2xl tracking-wide text-gold">Recent books</h2>
          <Link to="/admin/books" className="flex items-center gap-1.5 text-sm font-semibold text-base-content/70 hover:text-gold">
            View all <FaArrowRight className="text-xs" />
          </Link>
        </div>

        <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-3 md:mx-0 md:px-0">
          {loading ? (
            [...Array(6)].map((_, i) => <div key={i} className="skeleton aspect-[3/4] w-40 shrink-0 rounded-2xl sm:w-44" />)
          ) : books.length === 0 ? (
            <p className="py-10 text-base-content/50">{booksError ? "Couldn't load books." : "No books yet."}</p>
          ) : (
            books.map((book) => {
              const chapterCount = book.chapters?.length ?? 0;
              return (
                <Link
                  to={`/admin/books/${book.slug || book._id}`}
                  key={book._id}
                  className="group relative aspect-[3/4] w-40 shrink-0 snap-start overflow-hidden rounded-2xl shadow-xl sm:w-44"
                >
                  <img
                    src={book.bookImage}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

                  {book.country && (
                    <img
                      src={`https://hatscripts.github.io/circle-flags/flags/${getCountryFlagCode(book.country)}.svg`}
                      alt={`${book.country} flag`}
                      className="absolute right-2 top-2 h-6 w-6 rounded-full shadow"
                      onError={(e) => {
                        e.target.src = "https://hatscripts.github.io/circle-flags/flags/un.svg";
                      }}
                    />
                  )}

                  <div className="absolute inset-x-0 bottom-0 p-3">
                    <h3 className="line-clamp-2 text-sm font-bold leading-tight text-white transition-colors group-hover:text-gold">
                      {truncate(startCase(book.title), { length: 40 })}
                    </h3>
                    <p className="mt-0.5 text-xs text-white/70">
                      {chapterCount} {chapterCount === 1 ? "chapter" : "chapters"}
                    </p>
                  </div>
                </Link>
              );
            })
          )}

          {!loading && books.length > 0 && (
            <Link
              to="/admin/books"
              className="flex aspect-[3/4] w-40 shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-base-content/20 text-base-content/60 transition-colors hover:border-gold hover:text-gold sm:w-44"
            >
              <FaArrowRight />
              <span className="text-sm font-semibold">Show more</span>
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}

export default AdminDashboard;