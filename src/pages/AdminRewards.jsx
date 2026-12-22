import { useState, useEffect, useCallback } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { FaChartLine, FaSlidersH, FaSave, FaPlus, FaTrash, FaInfoCircle } from "react-icons/fa";
import "animate.css";

const KPI_GLOSSARY = [
  {
    id: "issued-redeemed",
    title: "Issued vs Redeemed",
    category: "Bonus coins",
    summary: "How many free bonus coins you gave out this month, and how many readers actually spent.",
    points: [
      "Issued = free bonus coins given to readers this month.",
      "Redeemed = bonus coins readers used to unlock chapters.",
      "Burn rate = redeemed ÷ issued. If you issued 1,000 and readers spent 700, the burn rate is 70%.",
    ],
    tip: "A burn rate of about 60–85% is healthy. Below that, readers are saving coins instead of using them, and unused coins expire.",
  },
  {
    id: "outstanding-liability",
    title: "Outstanding Liability",
    category: "Bonus coins",
    summary: "The free bonus coins that readers are holding right now and could still spend on chapters.",
    points: [
      "This is today's total across all readers, not only the month you picked.",
      "Bonus coins expire at the end of the month after the one they were earned in.",
      "'Expired this month' = bonus coins that disappeared unused during the month you picked.",
    ],
    tip: "A big liability means lots of free chapter unlocks are waiting. A big expired number means readers aren't using the coins you give them.",
  },
  {
    id: "routine-budget",
    title: "Routine Budget / Earner",
    category: "Bonus coins",
    summary: "How many free coins a typical reader earns just from everyday activity.",
    points: [
      "Counts daily check-ins, reading milestones and finishing novels.",
      "Doesn't count referral bonuses or leaderboard prizes.",
      "'Earners' = readers who earned at least one routine coin this month.",
      "Average = the typical earner. Max single user = the biggest earner.",
    ],
    tip: "If the average keeps climbing, you're handing out more free coins each month. A max far above the average is worth a quick look.",
  },
  {
    id: "reward-conversion",
    title: "Reward → Paid Conversion",
    category: "Bonus coins",
    summary: "Out of the readers who got reward coins this month, how many also paid real money for coins.",
    points: [
      "Recipients = readers who got reward bonus coins this month.",
      "Buyers = those recipients who also bought coins with real money.",
      "The 30-coin welcome gift isn't counted, so this reflects your ongoing rewards only.",
    ],
    tip: "Higher is better. It means free rewards are turning readers into paying customers.",
  },
  {
    id: "revenue-arpu",
    title: "Monthly Revenue & ARPU",
    category: "Money, referrals & habits",
    summary: "How much money coin sales brought in this month, and how much that is per active reader.",
    points: [
      "Revenue = total USD from successful coin purchases this month.",
      "ARPU (average revenue per user) = revenue ÷ active readers.",
      "The card also shows how many purchased coins each active reader bought on average.",
    ],
    tip: "Revenue can rise just because you have more readers. ARPU shows whether each reader is actually spending more.",
  },
  {
    id: "referral-funnel",
    title: "Referral Funnel",
    category: "Money, referrals & habits",
    summary: "What happened to the friends your readers invited, step by step.",
    points: [
      "Step 1: a friend signs up using a referral link.",
      "Step 2: they verify their email. The referrer earns coins here, up to the monthly cap.",
      "Step 3: they make their first coin purchase. The referrer earns extra coins.",
      "The card shows verified signups out of total signups, then first purchases.",
    ],
    tip: "Many signups but few verified means people aren't confirming their email. Many verified but few purchases means invited friends read but don't buy.",
  },
  {
    id: "active-readers",
    title: "Active Readers & Completions",
    category: "Money, referrals & habits",
    summary: "How many readers were reading this month, and how many finished a whole novel.",
    points: [
      "Active reader sessions = book progress records updated this month.",
      "Novels completed = completion bonuses given out this month.",
      "A novel counts as finished when the reader gets through the last published chapter, scrolls at least 80% of it and spends at least 30 seconds on it.",
    ],
    tip: "This is the number to compare against when judging revenue and ARPU.",
  },
  {
    id: "streak-retention",
    title: "Check-In Streak Retention",
    category: "Money, referrals & habits",
    summary: "How many readers have built a daily check-in habit.",
    points: [
      "3+ day streak = readers currently on a streak of 3 or more days in a row.",
      "Reached 7-day streak = readers who completed a full 7-day cycle.",
      "Day 7 pays the most coins plus bonus leaderboard points, then the cycle starts again.",
    ],
    tip: "A growing 3+ day number means readers are coming back daily.",
  },
];

function AdminRewards() {
  const { auth } = useAuth();
  const [activeTab, setActiveTab] = useState("kpis"); // 'kpis' | 'config'
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  });

  const [metrics, setMetrics] = useState(null);
  const [config, setConfig] = useState(null);
  const [leaderboard, setLeaderboard] = useState(null);
  const [highlightedMetricId, setHighlightedMetricId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [selectedReaderBreakdown, setSelectedReaderBreakdown] = useState(null);
  const [breakdownLoading, setBreakdownLoading] = useState(false);

  const openInfoModal = (metricId = null) => {
    setHighlightedMetricId(metricId);
    const modal = document.getElementById("kpi-info-modal");
    if (modal) {
      modal.showModal();
      if (metricId) {
        setTimeout(() => {
          const targetEl = document.getElementById(`glossary-${metricId}`);
          targetEl?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 80);
      }
    }
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${auth?.token}` };
      const [metricsRes, configRes, lbRes] = await Promise.all([
        api.get(`/rewards/metrics?month=${selectedMonth}`, { headers }),
        api.get("/rewards/config", { headers }),
        api.get(`/rewards/leaderboard?month=${selectedMonth}&limit=10`, { headers }),
      ]);

      setMetrics(metricsRes.data.data);
      setConfig(configRes.data.data);
      setLeaderboard(lbRes.data.data);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load rewards data.");
    } finally {
      setLoading(false);
    }
  }, [auth?.token, selectedMonth]);

  useEffect(() => {
    if (auth?.token) fetchAll();
  }, [auth?.token, fetchAll]);

  useEffect(() => {
    if (error || successMsg) {
      const t = setTimeout(() => {
        setError(null);
        setSuccessMsg(null);
      }, 5000);
      return () => clearTimeout(t);
    }
  }, [error, successMsg]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    setError(null);
    try {
      const res = await api.patch("/rewards/config", config, {
        headers: { Authorization: `Bearer ${auth?.token}` },
      });
      setConfig(res.data.data);
      setSuccessMsg(res.data.message || "Reward configuration updated successfully!");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save reward config.");
    } finally {
      setSavingConfig(false);
    }
  };

  const updateScheduleDay = (idx, val) => {
    const updated = [...(config.checkInSchedule || [])];
    updated[idx] = Number(val) || 0;
    setConfig({ ...config, checkInSchedule: updated });
  };

  const updatePrizeRank = (idx, val) => {
    const updated = [...(config.leaderboardPrizes || [])];
    updated[idx] = Number(val) || 0;
    setConfig({ ...config, leaderboardPrizes: updated });
  };

  const updateNested = (section, key, val) => {
    setConfig({
      ...config,
      [section]: {
        ...config[section],
        [key]: Number(val) || 0,
      },
    });
  };

  const updateMilestone = (idx, field, val) => {
    const updated = [...(config.readingMilestones || [])];
    updated[idx] = { ...updated[idx], [field]: Number(val) || 0 };
    setConfig({ ...config, readingMilestones: updated });
  };

  const addMilestone = () => {
    setConfig({
      ...config,
      readingMilestones: [
        ...(config.readingMilestones || []),
        { chaptersRequired: 250, rewardCoins: 150 },
      ],
    });
  };

  const removeMilestone = (idx) => {
    setConfig({
      ...config,
      readingMilestones: config.readingMilestones.filter((_, i) => i !== idx),
    });
  };

  const openReaderBreakdown = async (userId) => {
    setBreakdownLoading(true);
    setSelectedReaderBreakdown(null);
    document.getElementById("reader-breakdown-modal")?.showModal();
    try {
      const res = await api.get(
        `/rewards/users/${userId}/breakdown?month=${selectedMonth}`,
        { headers: { Authorization: `Bearer ${auth?.token}` } }
      );
      setSelectedReaderBreakdown(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load reader breakdown.");
      document.getElementById("reader-breakdown-modal")?.close();
    } finally {
      setBreakdownLoading(false);
    }
  };

  const issued = metrics?.bonusEconomy?.bonusCoinsIssued ?? 0;
  const redeemed = metrics?.bonusEconomy?.bonusCoinsRedeemed ?? 0;
  const burnRatePercent = issued > 0 ? ((redeemed / issued) * 100).toFixed(1) : "0.0";

  return (
    <main className="main-container p-4">
      {/* Header + Month Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-bold text-[#E4883E]">REWARDS & KPI ANALYTICS</h3>
            <button
              type="button"
              onClick={() => openInfoModal(null)}
              className="btn btn-ghost btn-circle btn-xs text-cyan-400 hover:text-white"
              title="What do these metrics mean?"
              aria-label="Open KPI metrics guide"
            >
              <FaInfoCircle className="text-base" />
            </button>
          </div>
          <p className="text-gray-400 text-sm mt-1">
            Platform-wide analytics across all users for bonus coin economy health, conversions, and live rules.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-400">Reporting Month:</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="input input-bordered input-sm bg-gray-800 text-white border-gray-700 [&::-webkit-calendar-picker-indicator]:filter-[invert(1)]"
          />
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="alert alert-error mb-4 animate__animated animate__fadeInDown">
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="alert alert-success mb-4 animate__animated animate__fadeInDown">
          <span>{successMsg}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="tabs tabs-boxed mb-6">
        <button
          className={`tab gap-2 text-base ${activeTab === "kpis" ? "bg-cyan-500 text-black font-semibold" : ""}`}
          onClick={() => setActiveTab("kpis")}
        >
          <FaChartLine /> KPI Metrics
        </button>
        <button
          className={`tab gap-2 text-base ${activeTab === "config" ? "bg-cyan-500 text-black font-semibold" : ""}`}
          onClick={() => setActiveTab("config")}
        >
          <FaSlidersH /> Reward Rules & Config
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {Array(8)
            .fill()
            .map((_, i) => (
              <div key={i} className="skeleton h-28 rounded-xl"></div>
            ))}
        </div>
      ) : activeTab === "kpis" && metrics ? (
        <div className="space-y-6">
          {/* Row 1: Bonus Coin Economy */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm uppercase tracking-wider text-gray-400 font-semibold">
                Bonus Coin Economy For All Users ({metrics.month})
              </h4>
              <button
                type="button"
                onClick={() => openInfoModal(null)}
                className="text-xs text-cyan-400 hover:underline flex items-center gap-1"
              >
                <FaInfoCircle /> Metric Definitions
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="card p-4 bg-custom-striped border border-cyan-500/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400 uppercase">Issued vs Redeemed</span>
                  <button
                    type="button"
                    onClick={() => openInfoModal("issued-redeemed")}
                    className="text-gray-400 hover:text-cyan-400 transition-colors"
                    title="Explain Issued vs Redeemed"
                  >
                    <FaInfoCircle className="text-sm" />
                  </button>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-cyan-400">
                    {issued.toLocaleString()}
                  </span>
                  <span className="text-xs text-gray-400">
                    issued / {redeemed.toLocaleString()} spent
                  </span>
                </div>
                <span className="text-xs text-green-400 mt-1">
                  Burn rate: {burnRatePercent}% ({metrics.bonusEconomy?.premiumChaptersUnlockedWithBonus ?? 0} chapters unlocked)
                </span>
              </div>

              <div className="card p-4 bg-custom-striped border border-rose-500/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400 uppercase">Outstanding Liability</span>
                  <button
                    type="button"
                    onClick={() => openInfoModal("outstanding-liability")}
                    className="text-gray-400 hover:text-rose-400 transition-colors"
                    title="Explain Outstanding Liability"
                  >
                    <FaInfoCircle className="text-sm" />
                  </button>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-rose-400">
                    {(metrics.bonusEconomy?.outstandingBonusCoinBalance ?? 0).toLocaleString()}
                  </span>
                  <span className="text-xs text-gray-400">active coins</span>
                </div>
                <span className="text-xs text-gray-400 mt-1">
                  Expired this month: {(metrics.bonusEconomy?.bonusCoinsExpired ?? 0).toLocaleString()}
                </span>
              </div>

              <div className="card p-4 bg-custom-striped border border-amber-500/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400 uppercase">Routine Budget / Earner</span>
                  <button
                    type="button"
                    onClick={() => openInfoModal("routine-budget")}
                    className="text-gray-400 hover:text-[#E4883E] transition-colors"
                    title="Explain Routine Budget / Earner"
                  >
                    <FaInfoCircle className="text-sm" />
                  </button>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-[#E4883E]">
                    {metrics.bonusEconomy?.routineEngagementBudgetCheck?.avgRoutineCoinsPerEarner ?? 0}
                  </span>
                  <span className="text-xs text-gray-400">avg coins</span>
                </div>
                <span className="text-xs text-gray-400 mt-1">
                  Max single user: {metrics.bonusEconomy?.routineEngagementBudgetCheck?.maxRoutineCoinsBySingleUser ?? 0} ({metrics.bonusEconomy?.routineEngagementBudgetCheck?.routineEarnersCount ?? 0} earners)
                </span>
              </div>

              <div className="card p-4 bg-custom-striped border border-green-500/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400 uppercase">Reward → Paid Conversion</span>
                  <button
                    type="button"
                    onClick={() => openInfoModal("reward-conversion")}
                    className="text-gray-400 hover:text-green-400 transition-colors"
                    title="Explain Reward to Paid Conversion"
                  >
                    <FaInfoCircle className="text-sm" />
                  </button>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-green-400">
                    {metrics.monetizationAndConversion?.rewardToPaidConversionRatePercent ?? 0}%
                  </span>
                </div>
                <span className="text-xs text-gray-400 mt-1">
                  {metrics.monetizationAndConversion?.convertingRecipientsCount ?? 0} buyers / {metrics.monetizationAndConversion?.rewardRecipientsCount ?? 0} recipients
                </span>
              </div>
            </div>
          </div>

          {/* Row 2: Monetization, Referrals & Retention */}
          <div>
            <h4 className="text-sm uppercase tracking-wider text-gray-400 font-semibold mb-3">
              Monetization, Referrals & Retention For All Users
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="card p-4 bg-gray-900 border border-gray-700">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400 uppercase">Monthly Revenue & ARPU</span>
                  <button
                    type="button"
                    onClick={() => openInfoModal("revenue-arpu")}
                    className="text-gray-400 hover:text-[#E4883E] transition-colors"
                    title="Explain Monthly Revenue & ARPU"
                  >
                    <FaInfoCircle className="text-sm" />
                  </button>
                </div>
                <p className="text-2xl font-bold text-[#E4883E] mt-2">
                  ${(metrics.monetizationAndConversion?.totalRevenueUSD ?? 0).toLocaleString()}
                </p>
                <span className="text-xs text-gray-400 mt-1">
                  ${metrics.monetizationAndConversion?.revenuePerActiveReaderUSD ?? 0} / active reader ({metrics.monetizationAndConversion?.purchasedCoinsPerActiveReader ?? 0} coins)
                </span>
              </div>

              <div className="card p-4 bg-gray-900 border border-gray-700">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400 uppercase">Referral Funnel</span>
                  <button
                    type="button"
                    onClick={() => openInfoModal("referral-funnel")}
                    className="text-gray-400 hover:text-cyan-400 transition-colors"
                    title="Explain Referral Funnel"
                  >
                    <FaInfoCircle className="text-sm" />
                  </button>
                </div>
                <p className="text-2xl font-bold text-cyan-400 mt-2">
                  {metrics.referrals?.verifiedRegistrations ?? 0}{" "}
                  <span className="text-sm font-normal text-gray-400">
                    / {metrics.referrals?.totalReferralsInitiated ?? 0} signups
                  </span>
                </p>
                <span className="text-xs text-gray-400 mt-1">
                  1st Purchases: {metrics.referrals?.firstPurchases ?? 0} ({metrics.referrals?.referralToPurchaseRatePercent ?? 0}%)
                </span>
              </div>

              <div className="card p-4 bg-gray-900 border border-gray-700">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400 uppercase">Active Readers & Completions</span>
                  <button
                    type="button"
                    onClick={() => openInfoModal("active-readers")}
                    className="text-gray-400 hover:text-white transition-colors"
                    title="Explain Active Readers & Completions"
                  >
                    <FaInfoCircle className="text-sm" />
                  </button>
                </div>
                <p className="text-2xl font-bold text-white mt-2">
                  {(metrics.engagementAndRetention?.monthlyActiveReaders ?? 0).toLocaleString()}
                </p>
                <span className="text-xs text-gray-400 mt-1">
                  Novels completed: {metrics.engagementAndRetention?.novelCompletionsRewarded ?? 0}
                </span>
              </div>

              <div className="card p-4 bg-gray-900 border border-gray-700">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400 uppercase">Check-In Streak Retention</span>
                  <button
                    type="button"
                    onClick={() => openInfoModal("streak-retention")}
                    className="text-gray-400 hover:text-white transition-colors"
                    title="Explain Check-In Streak Retention"
                  >
                    <FaInfoCircle className="text-sm" />
                  </button>
                </div>
                <p className="text-2xl font-bold text-white mt-2">
                  {metrics.engagementAndRetention?.usersWithActiveStreak3Plus ?? 0}{" "}
                  <span className="text-sm font-normal text-gray-400">3+ day streak</span>
                </p>
                <span className="text-xs text-gray-400 mt-1">
                  Reached 7-day streak: {metrics.engagementAndRetention?.usersReached7DayStreak ?? 0}
                </span>
              </div>
            </div>
          </div>

          {/* Row 3: Live Monthly Top-10 Leaderboard */}
          <div className="bg-base-100 rounded-xl border border-gray-700 overflow-hidden">
            <div className="p-4 border-b border-gray-700 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
              <h4 className="font-bold text-lg text-[#E4883E]">
                Leaderboard Rankings ({leaderboard?.month})
              </h4>
              <span className="text-xs text-gray-400">
                Participants: {metrics.leaderboard?.participantsCount ?? 0} • Top-5 Share: {metrics.leaderboard?.top5PointsSharePercent ?? 0}% of points
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="table w-full">
                <thead className="bg-gray-800 text-gray-300 text-xs uppercase">
                  <tr>
                    <th>Rank</th>
                    <th>Reader</th>
                    <th>Points</th>
                    <th>Premium Chapters Read</th>
                    <th>Projected Prize</th>
                  </tr>
                </thead>
                <tbody className="text-white bg-custom-striped">
                  {(leaderboard?.rankings || []).length === 0 ? (
                    <tr>
                      <td colSpan="5" className="text-center py-6 text-gray-400">
                        No leaderboard activity recorded for {selectedMonth}.
                      </td>
                    </tr>
                  ) : (
                    leaderboard.rankings.map((r) => {
                      const fallbackAvatar = `https://api.dicebear.com/9.x/bottts/svg?seed=${r.username}&backgroundColor=1f2937`;
                      return (
                        <tr
                          key={r.userId}
                          onClick={() => openReaderBreakdown(r.userId)}
                          className="border-b border-gray-700/50 hover:bg-cyan-500/10 cursor-pointer transition-colors"
                          title="Click to view points & bonus coin breakdown"
                        >
                          <td className="font-bold text-[#E4883E]">#{r.rank}</td>
                          <td>
                            <div className="flex items-center gap-3">
                              <img
                                src={r.avatar || fallbackAvatar}
                                alt={r.username}
                                className="w-8 h-8 rounded-full object-cover border border-gray-600 bg-gray-800 flex-shrink-0"
                              />
                              <span className="font-medium hover:text-cyan-400 transition-colors">
                                {r.username}
                              </span>
                            </div>
                          </td>
                          <td className="text-cyan-400 font-semibold">{r.points.toLocaleString()}</td>
                          <td>{r.uniquePremiumChaptersRead}</td>
                          <td className="text-green-400 font-semibold">
                            {r.prizeCoins > 0 ? `${r.prizeCoins.toLocaleString()} Bonus Coins` : "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : activeTab === "config" && config ? (
        <form onSubmit={handleSaveConfig} className="space-y-6">
          {/* General Rules & 7-Day Check-in */}
          <div className="p-5 rounded-xl bg-custom-striped border border-gray-700 space-y-4">
            <h4 className="text-lg font-bold text-[#E4883E]">
              Wallet Cap & 7-Day Check-In Schedule
            </h4>

            <div className="max-w-xs">
              <label className="label text-xs text-gray-300">
                Max Chapter Coin Cost Eligible for Bonus Coins
              </label>
              <input
                type="number"
                min="1"
                className="input input-bordered input-sm w-full bg-gray-800 text-white"
                value={config.bonusChapterMaxCost}
                onChange={(e) =>
                  setConfig({ ...config, bonusChapterMaxCost: Number(e.target.value) || 0 })
                }
              />
            </div>

            <div>
              <label className="label text-xs text-gray-300">
                Daily Check-In Rewards (Days 1 to 7)
              </label>
              <div className="grid grid-cols-7 gap-2">
                {(config.checkInSchedule || []).map((val, idx) => (
                  <div key={idx} className="space-y-1">
                    <span className="text-xs text-gray-400 block text-center">Day {idx + 1}</span>
                    <input
                      type="number"
                      min="0"
                      className="input input-bordered input-sm w-full text-center bg-gray-800 text-white"
                      value={val}
                      onChange={(e) => updateScheduleDay(idx, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Per-Novel Reading Milestones */}
          <div className="p-5 rounded-xl bg-custom-striped border border-gray-700 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-lg font-bold text-[#E4883E]">Per-Novel Reading Milestones</h4>
              <button
                type="button"
                onClick={addMilestone}
                className="btn btn-outline btn-info btn-xs flex items-center gap-1"
              >
                <FaPlus /> Add Tier
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(config.readingMilestones || []).map((m, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 bg-gray-800 p-3 rounded-lg border border-gray-700"
                >
                  <div className="flex-1">
                    <span className="text-[11px] text-gray-400 block">Chapters</span>
                    <input
                      type="number"
                      min="1"
                      className="input input-bordered input-xs w-full bg-gray-900 text-white"
                      value={m.chaptersRequired}
                      onChange={(e) => updateMilestone(idx, "chaptersRequired", e.target.value)}
                    />
                  </div>
                  <div className="flex-1">
                    <span className="text-[11px] text-gray-400 block">Bonus Coins</span>
                    <input
                      type="number"
                      min="1"
                      className="input input-bordered input-xs w-full bg-gray-900 text-white"
                      value={m.rewardCoins}
                      onChange={(e) => updateMilestone(idx, "rewardCoins", e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeMilestone(idx)}
                    className="btn btn-ghost btn-xs text-red-400 mt-4"
                    title="Remove milestone"
                  >
                    <FaTrash />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Novel Completion & Referral Rewards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl bg-custom-striped border border-gray-700 space-y-3">
              <h4 className="text-lg font-bold text-[#E4883E]">Novel Completion Tiers</h4>
              {[
                { key: "upTo50", label: "Up to 50 Chapters" },
                { key: "from51To100", label: "51 – 100 Chapters" },
                { key: "from101To200", label: "101 – 200 Chapters" },
                { key: "above200", label: "Above 200 Chapters" },
              ].map((t) => (
                <div key={t.key} className="flex items-center justify-between gap-4">
                  <span className="text-sm text-gray-300">{t.label}</span>
                  <input
                    type="number"
                    min="0"
                    className="input input-bordered input-sm w-28 bg-gray-800 text-white text-right"
                    value={config.novelCompletionTiers?.[t.key] ?? 0}
                    onChange={(e) => updateNested("novelCompletionTiers", t.key, e.target.value)}
                  />
                </div>
              ))}
            </div>

            <div className="p-5 rounded-xl bg-custom-striped border border-gray-700 space-y-3">
              <h4 className="text-lg font-bold text-[#E4883E]">Referral Rewards & Cap</h4>
              {[
                { key: "referrerOnRegister", label: "Referrer on Verified Signup" },
                { key: "refereeOnRegister", label: "Referee on Verified Signup" },
                { key: "referrerOnFirstPurchase", label: "Referrer on 1st Purchase" },
                { key: "refereeOnFirstPurchase", label: "Referee on 1st Purchase" },
                { key: "monthlyRegistrationCap", label: "Monthly Verified Referral Cap" },
              ].map((r) => (
                <div key={r.key} className="flex items-center justify-between gap-4">
                  <span className="text-sm text-gray-300">{r.label}</span>
                  <input
                    type="number"
                    min="0"
                    className="input input-bordered input-sm w-28 bg-gray-800 text-white text-right"
                    value={config.referralRewards?.[r.key] ?? 0}
                    onChange={(e) => updateNested("referralRewards", r.key, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Leaderboard Points & Top-5 Prizes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl bg-custom-striped border border-gray-700 space-y-3">
              <h4 className="text-lg font-bold text-[#E4883E]">Leaderboard Points Rules</h4>
              {[
                { key: "readPremiumChapter", label: "Read Qualified Premium Chapter" },
                { key: "completeNovel", label: "Complete a Novel" },
                { key: "sevenDayStreak", label: "Complete 7-Day Check-In Streak" },
                { key: "referralRegister", label: "Verified Referral Signup" },
                { key: "referralFirstPurchase", label: "Referral 1st Coin Purchase" },
              ].map((lp) => (
                <div key={lp.key} className="flex items-center justify-between gap-4">
                  <span className="text-sm text-gray-300">{lp.label}</span>
                  <input
                    type="number"
                    min="0"
                    className="input input-bordered input-sm w-28 bg-gray-800 text-white text-right"
                    value={config.leaderboardPoints?.[lp.key] ?? 0}
                    onChange={(e) => updateNested("leaderboardPoints", lp.key, e.target.value)}
                  />
                </div>
              ))}
            </div>

            <div className="p-5 rounded-xl bg-custom-striped border border-gray-700 space-y-3">
              <h4 className="text-lg font-bold text-[#E4883E]">Monthly Top-5 Prize Pool (Coins)</h4>
              {(config.leaderboardPrizes || []).map((prize, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4">
                  <span className="text-sm text-gray-300">Rank #{idx + 1} Prize</span>
                  <input
                    type="number"
                    min="0"
                    className="input input-bordered input-sm w-28 bg-gray-800 text-white text-right"
                    value={prize}
                    onChange={(e) => updatePrizeRank(idx, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingConfig}
              className="btn bg-[#E4883E] text-black hover:bg-yellow-500 border-none px-8"
            >
              {savingConfig ? (
                <span className="loading loading-spinner loading-sm"></span>
              ) : (
                <>
                  <FaSave className="mr-2" /> Save Reward Configuration
                </>
              )}
            </button>
          </div>
        </form>
      ) : null}

      {/* KPI Metrics Glossary Modal */}
      <dialog id="kpi-info-modal" className="modal">
        <div className="modal-box max-w-2xl bg-gray-900 border border-gray-700">
          <div className="flex items-center justify-between pb-3 border-b border-gray-800">
            <div>
              <h3 className="font-bold text-lg text-[#E4883E] flex items-center gap-2">
                <FaInfoCircle className="text-cyan-400" /> KPI Metrics Guide
              </h3>
              <p className="text-xs text-gray-400 mt-0.5">
                All figures are aggregated platform-wide across every registered reader for the selected reporting month.
              </p>
            </div>
            <form method="dialog">
              <button className="btn btn-sm btn-circle btn-ghost text-gray-400">✕</button>
            </form>
          </div>

          <div className="py-4 space-y-3 max-h-[65vh] overflow-y-auto pr-1">
            {KPI_GLOSSARY.map((item) => {
              const isHighlighted = highlightedMetricId === item.id;
              return (
                <div
                  key={item.id}
                  id={`glossary-${item.id}`}
                  className={`p-4 rounded-xl border transition-colors ${
                    isHighlighted ? "bg-cyan-500/10 border-cyan-400" : "bg-gray-800/70 border-gray-700/80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-sm text-white">{item.title}</h4>
                    <span className="badge badge-sm badge-primary badge-outline">{item.category}</span>
                  </div>
                  <p className="text-sm text-gray-100 mt-2">{item.summary}</p>
                  <ul className="mt-2 space-y-1 text-xs text-gray-300 list-disc pl-4">
                    {item.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-cyan-300">
                    <b>What to watch:</b> {item.tip}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="modal-action mt-2">
            <form method="dialog">
              <button className="btn btn-sm btn-outline btn-info">Got it</button>
            </form>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>close</button>
        </form>
      </dialog>

      {/* Reader Points & Bonus Coins Breakdown Modal */}
      <dialog id="reader-breakdown-modal" className="modal">
        <div className="modal-box max-w-2xl bg-gray-900 border border-gray-700">
          <div className="flex items-center justify-between pb-3 border-b border-gray-800">
            <h3 className="font-bold text-lg text-gold">
              Reader Breakdown ({selectedMonth})
            </h3>
            <form method="dialog">
              <button className="btn btn-sm btn-circle btn-ghost text-gray-400">✕</button>
            </form>
          </div>

          {breakdownLoading ? (
            <div className="py-12 flex justify-center">
              <span className="loading loading-spinner loading-lg text-cyan-400"></span>
            </div>
          ) : selectedReaderBreakdown ? (
            <div className="py-4 space-y-5 max-h-[70vh] overflow-y-auto pr-1">
              {/* User Header */}
              <div className="flex items-center gap-4 p-3 rounded-xl bg-gray-800/70 border border-gray-700">
                <img
                  src={
                    selectedReaderBreakdown.user.avatar ||
                    `https://api.dicebear.com/9.x/bottts/svg?seed=${selectedReaderBreakdown.user.username}&backgroundColor=1f2937`
                  }
                  alt={selectedReaderBreakdown.user.username}
                  className="w-12 h-12 rounded-full object-cover border border-gray-600"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-white truncate">
                    {selectedReaderBreakdown.user.username}
                  </p>
                  <p className="text-xs text-gray-400 truncate">
                    {selectedReaderBreakdown.user.email}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="text-cyan-400 font-semibold">
                    {selectedReaderBreakdown.user.bonusCoins} Bonus
                  </p>
                  <p className="text-gold font-semibold">
                    {selectedReaderBreakdown.user.purchasedCoins} Purchased
                  </p>
                </div>
              </div>

              {/* Points Summary */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-gray-800 border border-gray-700">
                  <p className="text-xs text-gray-400">Total Points</p>
                  <p className="text-xl font-bold text-cyan-400 mt-1">
                    {selectedReaderBreakdown.leaderboard.points}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-gray-800 border border-gray-700">
                  <p className="text-xs text-gray-400">Chapters Read</p>
                  <p className="text-xl font-bold text-white mt-1">
                    {selectedReaderBreakdown.leaderboard.uniquePremiumChaptersRead}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-gray-800 border border-gray-700">
                  <p className="text-xs text-gray-400">Bonus Earned</p>
                  <p className="text-xl font-bold text-green-400 mt-1">
                    +{selectedReaderBreakdown.bonusCoins.totalEarnedInMonth}
                  </p>
                </div>
              </div>

              {/* Leaderboard Points Breakdown */}
              <div>
                <h4 className="text-sm font-semibold text-gray-300 mb-2">
                  Leaderboard Points Breakdown
                </h4>
                {(selectedReaderBreakdown.leaderboard.pointsByActivity || []).length === 0 ? (
                  <p className="text-xs text-gray-500">
                    No leaderboard points earned in {selectedMonth}.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedReaderBreakdown.leaderboard.pointsByActivity.map((item) => (
                      <div
                        key={item.activity}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-sm"
                      >
                        <div>
                          <span className="font-medium text-white">{item.label}</span>
                          {item.count !== null && (
                            <span className="text-xs text-gray-400 ml-2">
                              ({item.count} × {item.pointsPerEvent} pts)
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-cyan-400">
                          +{item.totalPoints} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Books & Chapters Read */}
              <div>
                <h4 className="text-sm font-semibold text-gray-300 mb-2">
                  Books & Chapters Read
                </h4>
                {(selectedReaderBreakdown.readingDetails || []).length === 0 ? (
                  <p className="text-xs text-gray-500">
                    No qualified premium chapters recorded.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {selectedReaderBreakdown.readingDetails.map((book) => (
                      <div
                        key={book.bookId}
                        className="p-3 rounded-xl bg-gray-800/60 border border-gray-700/80 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {book.bookImage && (
                              <img
                                src={book.bookImage}
                                alt={book.title}
                                className="w-8 h-11 rounded object-cover flex-shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate">
                                {book.title}
                              </p>
                              <p className="text-[11px] text-gray-400">
                                {book.chaptersCount}{' '}
                                {book.chaptersCount === 1 ? 'chapter' : 'chapters'} recorded
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {book.chapters.map((ch) => (
                            <span
                              key={ch._id}
                              title={`${ch.title} (${ch.isLocked ? `Locked • ${ch.coinCost} coins` : 'Free'})`}
                              className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                                ch.isLocked
                                  ? 'bg-rose-500/10 text-rose-300 border-rose-500/40' // Locked chapters styled in rose color
                                  : 'bg-blue-500/10 text-blue-300 border-blue-500/40' // Unlocked chapters styled in blue color
                              }`}
                            >
                              Ch. {ch.chapterNo}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bonus Coins by Source */}
              <div>
                <h4 className="text-sm font-semibold text-gray-300 mb-2">
                  Bonus Coins Earned by Source
                </h4>
                {selectedReaderBreakdown.bonusCoins.bySource.length === 0 ? (
                  <p className="text-xs text-gray-500">No bonus coins earned in {selectedMonth}.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedReaderBreakdown.bonusCoins.bySource.map((s) => (
                      <div
                        key={s.source}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-gray-800/60 border border-gray-700/60 text-sm"
                      >
                        <div>
                          <span className="font-medium text-white">
                            {s.source.replaceAll("_", " ")}
                          </span>
                          <span className="text-xs text-gray-400 ml-2">
                            ({s.count} {s.count === 1 ? "time" : "times"})
                          </span>
                        </div>
                        <span className="font-bold text-green-400">+{s.totalCoins} coins</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Bonus Credit Log */}
              {selectedReaderBreakdown.bonusCoins.recentEntries.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-300 mb-2">
                    Recent Credit Log
                  </h4>
                  <div className="divide-y divide-gray-800 border border-gray-800 rounded-lg overflow-hidden">
                    {selectedReaderBreakdown.bonusCoins.recentEntries.map((entry) => (
                      <div
                        key={entry._id}
                        className="p-2.5 flex items-center justify-between gap-3 bg-gray-800/30 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-gray-200 truncate">
                            {entry.description || entry.source}
                          </p>
                          <p className="text-gray-500 mt-0.5">
                            {new Date(entry.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <span className="font-bold text-green-400 whitespace-nowrap">
                          +{entry.amount}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}

          <div className="modal-action mt-2">
            <form method="dialog">
              <button className="btn btn-sm btn-outline">Close</button>
            </form>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>close</button>
        </form>
      </dialog>

    </main>
  );
}

export default AdminRewards;