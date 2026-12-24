import { useState, useEffect, useCallback, useRef } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { FaRegCopy } from "react-icons/fa6";
import { IoCheckmarkDoneCircle } from "react-icons/io5";
import { GiTwoCoins } from "react-icons/gi";
import { PiSparkleFill } from "react-icons/pi";
import { MdVerified, MdEmail } from "react-icons/md";
import { Link } from "react-router-dom";

const LIMIT = 15;
const QUICK_AMOUNTS = [10, 20, 50, 100];

const WALLETS = [
  { value: "bonus", label: "Bonus", hint: "Expires end of next month", icon: <PiSparkleFill className="text-cyan-400" /> },
  { value: "purchased", label: "Purchased", hint: "Never expires", icon: <GiTwoCoins className="text-gold" /> },
];

const cardClass = "rounded-2xl border border-base-content/10 bg-base-200";

const shortDate = (date) =>
  new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

const avatarFor = (user) =>
  user.avatar || `https://api.dicebear.com/9.x/bottts/svg?seed=${user.username}&backgroundColor=1f2937`;

// 1 … 4 5 [6] 7 8 … 20
const getPageItems = (current, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const items = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) items.push("gap-start");
  for (let p = start; p <= end; p += 1) items.push(p);
  if (end < total - 1) items.push("gap-end");
  items.push(total);
  return items;
};

function Customers() {
  const { auth } = useAuth();
  const analyticsModal = useRef(null);
  const adjustModal = useRef(null);

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [pagination, setPagination] = useState({ total: 0, currentPage: 1, totalPages: 1 });
  const [copiedId, setCopiedId] = useState(null);

  // Credit coins
  const [selectedUser, setSelectedUser] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ walletType: "bonus", amount: 20, reason: "" });
  const [adjusting, setAdjusting] = useState(false);

  // Customer analytics
  const [analytics, setAnalytics] = useState(null);
  const [analyticsId, setAnalyticsId] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get(`/user/customers?page=${pagination.currentPage}&limit=${LIMIT}`, {
        headers: { Authorization: `Bearer ${auth?.token}` },
      });
      setCustomers(response.data.data);
      setPagination({
        total: response.data.pagination.total,
        currentPage: response.data.pagination.currentPage,
        totalPages: response.data.pagination.totalPages,
      });
      setError(null);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load customers.");
    } finally {
      setLoading(false);
    }
  }, [pagination.currentPage, auth?.token]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  // Clear messages after a few seconds
  useEffect(() => {
    if (error || successMsg) {
      const timer = setTimeout(() => {
        setError(null);
        setSuccessMsg(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, successMsg]);

  const handlePageChange = (page) => {
    if (page >= 1 && page <= pagination.totalPages) {
      setPagination((prev) => ({ ...prev, currentPage: page }));
    }
  };

  const handleCopy = async (e, text, id) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setError("Couldn't copy to the clipboard.");
    }
  };

  const openAdjustModal = (customer) => {
    setSelectedUser(customer);
    setAdjustForm({ walletType: "bonus", amount: 20, reason: "" });
    adjustModal.current?.showModal();
  };

  const openAnalyticsModal = async (customerId) => {
    setAnalyticsLoading(true);
    setAnalytics(null);
    setAnalyticsId(customerId);
    analyticsModal.current?.showModal();
    try {
      const res = await api.get(`/user/customers/${customerId}/analytics`, {
        headers: { Authorization: `Bearer ${auth?.token}` },
      });
      setAnalytics(res.data.data);
    } catch (err) {
      analyticsModal.current?.close();
      setError(err.response?.data?.message || "Failed to load customer analytics.");
    } finally {
      setAnalyticsLoading(false);
    }
  };

  // The analytics user may not carry its _id, so fall back to the id we opened it with
  const creditFromAnalytics = () => {
    analyticsModal.current?.close();
    openAdjustModal({ ...analytics.user, _id: analytics.user._id || analyticsId });
  };

  const handleAdjustCoins = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setAdjusting(true);
    setError(null);
    try {
      const res = await api.post(
        "/rewards/adjust-balance",
        {
          userId: selectedUser._id,
          walletType: adjustForm.walletType,
          amount: Number(adjustForm.amount),
          reason: adjustForm.reason,
        },
        { headers: { Authorization: `Bearer ${auth?.token}` } }
      );
      setSuccessMsg(res.data.message || `Credited coins to ${selectedUser.username}.`);
      adjustModal.current?.close();
      await fetchCustomers();
    } catch (err) {
      adjustModal.current?.close();
      setError(err.response?.data?.message || "Failed to credit user coins.");
    } finally {
      setAdjusting(false);
    }
  };

  // Small copy button used for username and email
  const copyButton = (customer, field) => {
    const id = `${customer._id}-${field}`;
    return (
      <button
        type="button"
        onClick={(e) => handleCopy(e, customer[field], id)}
        className="shrink-0 text-base-content/40 transition-colors hover:text-base-content"
        aria-label={`Copy ${field}`}
      >
        {copiedId === id ? <IoCheckmarkDoneCircle className="text-success" /> : <FaRegCopy />}
      </button>
    );
  };

  return (
    <main className="mx-auto max-w-6xl p-4 md:p-6">
      {/* Toasts */}
      {(error || successMsg) && (
        <div className="toast toast-top toast-center z-[1000] animate__animated animate__fadeInDown">
          {error && (
            <div role="alert" className="alert alert-error shadow-lg">
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div role="status" className="alert alert-success shadow-lg">
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      )}

      <header className="mb-6">
        <h1 className="font-erica text-3xl tracking-wide text-gold md:text-4xl">Customers</h1>
        <p className="mt-1 text-sm text-base-content/60">
          {pagination.total.toLocaleString()} registered {pagination.total === 1 ? "user" : "users"}
        </p>
      </header>

      <section className="overflow-hidden rounded-3xl border border-base-content/10 bg-base-200">
        <div className="overflow-x-auto">
          <table className="table w-full">
            <thead>
              <tr className="border-base-content/10 text-xs uppercase text-base-content/50">
                <th className="pl-5">Customer</th>
                <th>
                  <span className="flex items-center gap-1.5"><GiTwoCoins className="text-gold" /> Purchased</span>
                </th>
                <th>
                  <span className="flex items-center gap-1.5"><PiSparkleFill className="text-cyan-400" /> Bonus</span>
                </th>
                <th>Unlocked</th>
                <th className="hidden md:table-cell">Joined</th>
                <th className="pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(6)].map((_, i) => (
                  <tr key={i} className="border-base-content/10">
                    <td className="pl-5">
                      <div className="flex items-center gap-3">
                        <div className="skeleton h-11 w-11 shrink-0 rounded-2xl" />
                        <div className="space-y-2">
                          <div className="skeleton h-4 w-24" />
                          <div className="skeleton h-3 w-40" />
                        </div>
                      </div>
                    </td>
                    <td><div className="skeleton h-4 w-12" /></td>
                    <td><div className="skeleton h-4 w-12" /></td>
                    <td><div className="skeleton h-4 w-10" /></td>
                    <td className="hidden md:table-cell"><div className="skeleton h-4 w-24" /></td>
                    <td className="pr-5"><div className="skeleton ml-auto h-8 w-20 rounded-full" /></td>
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-14 text-center text-base-content/50">No customers found.</td>
                </tr>
              ) : (
                customers.map((customer) => (
                  <tr
                    key={customer._id}
                    onClick={() => openAnalyticsModal(customer._id)}
                    onKeyDown={(e) => e.key === "Enter" && openAnalyticsModal(customer._id)}
                    tabIndex={0}
                    className="cursor-pointer border-base-content/10 transition-colors hover:bg-base-300/40 focus:bg-base-300/40 focus:outline-none"
                    title="View customer analytics"
                  >
                    <td className="pl-5">
                      <div className="flex items-center gap-3">
                        <img
                          src={avatarFor(customer)}
                          alt=""
                          className="h-11 w-11 shrink-0 rounded-2xl border border-base-content/10 bg-base-300 object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <span className="truncate">{customer.username}</span>
                            {copyButton(customer, "username")}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-base-content/60">
                            <span className="max-w-[12rem] truncate sm:max-w-none">{customer.email}</span>
                            {customer.isEmailVerified && <MdVerified className="shrink-0 text-sm text-info" title="Email verified" />}
                            {copyButton(customer, "email")}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="font-bold tabular-nums text-gold">{(customer.coinBalance || 0).toLocaleString()}</td>
                    <td className="font-bold tabular-nums text-cyan-400">{(customer.bonusCoinBalance || 0).toLocaleString()}</td>
                    <td className="tabular-nums">{customer.unlockedChapters?.length || 0}</td>
                    <td className="hidden whitespace-nowrap text-sm text-base-content/60 md:table-cell">{shortDate(customer.createdAt)}</td>
                    <td className="whitespace-nowrap pr-5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/admin/send-email?to=${encodeURIComponent(customer.email)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="btn glass btn-circle btn-sm"
                          title={`Email ${customer.username}`}
                          aria-label={`Email ${customer.username}`}
                        >
                          <MdEmail className="text-base text-cyan-400" />
                        </Link>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openAdjustModal(customer);
                          }}
                          className="btn glass btn-circle btn-sm"
                          title={`Credit coins to ${customer.username}`}
                          aria-label={`Credit coins to ${customer.username}`}
                        >
                          <GiTwoCoins className="text-base text-gold" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Pagination */}
      {!loading && pagination.totalPages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            className="btn btn-sm rounded-full"
            onClick={() => handlePageChange(pagination.currentPage - 1)}
            disabled={pagination.currentPage === 1}
          >
            Prev
          </button>
          {getPageItems(pagination.currentPage, pagination.totalPages).map((item) =>
            typeof item === "string" ? (
              <span key={item} className="px-1 text-base-content/40">…</span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => handlePageChange(item)}
                aria-current={pagination.currentPage === item ? "page" : undefined}
                className={`btn btn-sm btn-circle ${
                  pagination.currentPage === item ? "border-none bg-gold text-black hover:bg-gold/90" : "btn-ghost"
                }`}
              >
                {item}
              </button>
            )
          )}
          <button
            type="button"
            className="btn btn-sm rounded-full"
            onClick={() => handlePageChange(pagination.currentPage + 1)}
            disabled={pagination.currentPage === pagination.totalPages}
          >
            Next
          </button>
        </nav>
      )}

      {/* ───────── Customer analytics ───────── */}
      <dialog ref={analyticsModal} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box max-w-3xl rounded-t-3xl p-0 sm:rounded-3xl">
          <div className="flex items-center justify-between border-b border-base-content/10 px-5 py-4">
            <h3 className="font-erica text-3xl tracking-wide text-gold">Customer analytics</h3>
            <form method="dialog">
              <button className="btn btn-circle btn-ghost btn-sm" aria-label="Close">✕</button>
            </form>
          </div>

          {analyticsLoading ? (
            <div className="flex justify-center py-20">
              <span className="loading loading-spinner loading-lg text-gold" />
            </div>
          ) : analytics ? (
            <div className="max-h-[72vh] space-y-5 overflow-y-auto p-5">
              {/* Profile */}
              <div className={`${cardClass} flex flex-col gap-4 p-4 sm:flex-row sm:items-center`}>
                <img
                  src={avatarFor(analytics.user)}
                  alt=""
                  className="h-16 w-16 shrink-0 rounded-2xl border border-base-content/10 bg-base-300 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-lg font-bold">
                    <span className="truncate">{analytics.user.username}</span>
                    {analytics.user.isEmailVerified && <MdVerified className="shrink-0 text-info" title="Verified" />}
                  </p>
                  <p className="truncate text-sm text-base-content/60">{analytics.user.email}</p>
                  <p className="mt-0.5 text-xs text-base-content/50">
                    Joined {new Date(analytics.user.createdAt).toLocaleDateString()} · Referral code{" "}
                    <span className="font-mono text-base-content/80">{analytics.user.referralCode || "—"}</span>
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link
                    to={`/admin/send-email?to=${encodeURIComponent(analytics.user.email)}`}
                    className="btn btn-outline btn-sm gap-1.5 rounded-full"
                  >
                    <MdEmail /> Email
                  </Link>
                  <button
                    type="button"
                    onClick={creditFromAnalytics}
                    className="btn btn-sm gap-1.5 rounded-full border-none bg-gold text-black hover:bg-gold/90"
                  >
                    <GiTwoCoins /> Credit
                  </button>
                </div>
              </div>

              {/* KPIs */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className={`${cardClass} p-3`}>
                  <p className="text-[11px] uppercase text-base-content/50">Lifetime spend</p>
                  <p className="mt-1 text-xl font-bold text-success">${(analytics.monetization.totalSpentUSD || 0).toLocaleString()}</p>
                  <p className="text-[11px] text-base-content/50">{analytics.monetization.purchaseCount} purchases</p>
                </div>
                <div className={`${cardClass} min-w-0 overflow-hidden p-3`}>
                  <p className="text-[11px] uppercase text-base-content/50">Wallets</p>
                  <div className="mt-1.5 space-y-1 text-sm">
                    <p className="flex items-center justify-between gap-2">
                      <GiTwoCoins className="shrink-0 text-gold" title="Purchased" />
                      <span className="truncate font-bold tabular-nums text-gold">{analytics.user.coinBalance.toLocaleString()}</span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <PiSparkleFill className="shrink-0 text-cyan-400" title="Bonus" />
                      <span className="truncate font-bold tabular-nums text-cyan-400">{analytics.user.bonusCoinBalance.toLocaleString()}</span>
                    </p>
                  </div>
                </div>
                <div className={`${cardClass} p-3`}>
                  <p className="text-[11px] uppercase text-base-content/50">Check-in streak</p>
                  <p className="mt-1 text-xl font-bold">{analytics.user.currentStreak}d</p>
                  <p className="text-[11px] text-base-content/50">Best: {analytics.user.highestStreak}d</p>
                </div>
                <div className={`${cardClass} p-3`}>
                  <p className="text-[11px] uppercase text-base-content/50">Unlocked</p>
                  <p className="mt-1 text-xl font-bold">{analytics.user.unlockedChaptersCount}</p>
                  <p className="text-[11px] text-base-content/50">{analytics.referralsMade} referred users</p>
                </div>
              </div>

              {/* Bonus economy */}
              <div className="grid grid-cols-3 gap-3 text-center text-xs">
                <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2.5">
                  <span className="block text-base-content/60">Bonus earned</span>
                  <strong className="text-sm text-cyan-400">+{analytics.monetization.bonusEarned}</strong>
                </div>
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5">
                  <span className="block text-base-content/60">Bonus spent</span>
                  <strong className="text-sm text-rose-400">{analytics.monetization.bonusSpent}</strong>
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5">
                  <span className="block text-base-content/60">Purchased spent</span>
                  <strong className="text-sm text-gold">{analytics.monetization.purchasedSpent}</strong>
                </div>
              </div>

              {/* Books reading */}
              <div>
                <h4 className="mb-2 text-sm font-semibold">Books reading ({analytics.booksReading.length})</h4>
                {analytics.booksReading.length === 0 ? (
                  <p className={`${cardClass} p-3 text-sm text-base-content/50`}>No reading progress recorded yet.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {analytics.booksReading.map((book) => (
                      <div key={book.bookId} className={`${cardClass} flex items-center gap-3 p-3`}>
                        {book.bookImage && <img src={book.bookImage} alt="" className="h-14 w-10 shrink-0 rounded-lg object-cover" />}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{book.title}</p>
                          <p className="mt-0.5 text-xs text-cyan-400">{book.qualifiedPremiumChaptersCount} premium ch. read</p>
                          <p className="mt-0.5 text-[11px] text-base-content/50">
                            Last read {book.lastReadAt ? new Date(book.lastReadAt).toLocaleDateString() : "—"}
                            {book.completionRewardClaimed && <span className="ml-2 font-semibold text-success">✓ Completed</span>}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent transactions */}
              {analytics.recentTransactions.length > 0 && (
                <div>
                  <h4 className="mb-2 text-sm font-semibold">Recent transactions</h4>
                  <ul className={`${cardClass} divide-y divide-base-content/10 overflow-hidden`}>
                    {analytics.recentTransactions.map((tx) => (
                      <li key={tx._id} className="flex items-center justify-between gap-3 p-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-semibold">${tx.amount} · {tx.coins} coins</p>
                          <p className="text-xs text-base-content/50">{new Date(tx.createdAt).toLocaleString()}</p>
                        </div>
                        <span className={`badge badge-sm ${tx.status === "successful" ? "badge-success" : "badge-ghost"}`}>{tx.status}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : null}
        </div>
        <form method="dialog" className="modal-backdrop"><button aria-label="Close">close</button></form>
      </dialog>

      {/* ───────── Credit coins ───────── */}
      <dialog
        ref={adjustModal}
        className="modal modal-bottom sm:modal-middle"
        onCancel={(e) => adjusting && e.preventDefault()}
      >
        <form onSubmit={handleAdjustCoins} className="modal-box space-y-5 rounded-t-3xl sm:rounded-3xl">
          <div>
            <h3 className="font-erica text-xl tracking-wide text-gold">Credit coins</h3>
            {selectedUser && (
              <p className="mt-1 text-sm text-base-content/70">
                <span className="font-semibold">{selectedUser.username}</span> currently has{" "}
                <span className="font-bold text-gold">{selectedUser.coinBalance || 0}</span> purchased and{" "}
                <span className="font-bold text-cyan-400">{selectedUser.bonusCoinBalance || 0}</span> bonus coins.
              </p>
            )}
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold">Wallet</p>
            <div className="grid grid-cols-2 gap-2">
              {WALLETS.map((wallet) => (
                <button
                  key={wallet.value}
                  type="button"
                  onClick={() => setAdjustForm({ ...adjustForm, walletType: wallet.value })}
                  aria-pressed={adjustForm.walletType === wallet.value}
                  className={`rounded-2xl border p-3 text-left transition-colors ${
                    adjustForm.walletType === wallet.value ? "border-gold bg-gold/10" : "border-base-content/15 hover:border-gold/50"
                  }`}
                >
                  <span className="flex items-center gap-2 font-semibold">{wallet.icon} {wallet.label}</span>
                  <span className="mt-0.5 block text-xs text-base-content/50">{wallet.hint}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="credit-amount" className="mb-2 block text-sm font-semibold">Coins to credit</label>
            <input
              id="credit-amount"
              type="number"
              min="1"
              required
              className="input input-bordered w-full rounded-xl focus:border-gold focus:outline-none"
              value={adjustForm.amount}
              onChange={(e) => setAdjustForm({ ...adjustForm, amount: e.target.value })}
            />
            <div className="mt-2 flex gap-2">
              {QUICK_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setAdjustForm({ ...adjustForm, amount })}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    Number(adjustForm.amount) === amount ? "border-gold bg-gold/15 text-gold" : "border-base-content/15 text-base-content/60 hover:border-gold/50"
                  }`}
                >
                  {amount}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="credit-reason" className="mb-2 block text-sm font-semibold">Reason (required, kept for audit)</label>
            <input
              id="credit-reason"
              type="text"
              required
              placeholder="e.g. Support compensation or contest bonus"
              className="input input-bordered w-full rounded-xl focus:border-gold focus:outline-none"
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
            />
          </div>

          <div className="modal-action">
            <button type="button" onClick={() => adjustModal.current?.close()} className="btn btn-ghost rounded-full" disabled={adjusting}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={adjusting || Number(adjustForm.amount) <= 0}
              className="btn min-w-32 rounded-full border-none bg-gold text-black hover:bg-gold/90"
            >
              {adjusting ? <span className="loading loading-spinner loading-sm" /> : "Credit coins"}
            </button>
          </div>
        </form>
        {!adjusting && (
          <form method="dialog" className="modal-backdrop"><button aria-label="Close">close</button></form>
        )}
      </dialog>
    </main>
  );
}

export default Customers;