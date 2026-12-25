import { useState, useEffect, useCallback, useRef } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { FaChartLine, FaSlidersH, FaSave, FaPlus, FaTrash, FaInfoCircle } from "react-icons/fa";
import { GiTwoCoins } from "react-icons/gi";
import { PiSparkleFill } from "react-icons/pi";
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

const TONES = {
  cyan: { text: "text-cyan-400", border: "border-cyan-500/30", bar: "bg-cyan-400" },
  rose: { text: "text-rose-400", border: "border-rose-500/30", bar: "bg-rose-400" },
  gold: { text: "text-gold", border: "border-gold/30", bar: "bg-gold" },
  green: { text: "text-green-400", border: "border-green-500/30", bar: "bg-green-400" },
  plain: { text: "text-base-content", border: "border-base-content/10", bar: "bg-base-content" },
};

const COMPLETION_TIERS = [
  { key: "upTo50", label: "Up to 50 chapters" },
  { key: "from51To100", label: "51 – 100 chapters" },
  { key: "from101To200", label: "101 – 200 chapters" },
  { key: "above200", label: "Above 200 chapters" },
];

const REFERRAL_FIELDS = [
  { key: "referrerOnRegister", label: "Referrer on verified signup" },
  { key: "refereeOnRegister", label: "Referee on verified signup" },
  { key: "referrerOnFirstPurchase", label: "Referrer on 1st purchase" },
  { key: "refereeOnFirstPurchase", label: "Referee on 1st purchase" },
  { key: "monthlyRegistrationCap", label: "Monthly verified referral cap" },
];

const POINTS_FIELDS = [
  { key: "readPremiumChapter", label: "Read a qualified premium chapter" },
  { key: "completeNovel", label: "Complete a novel" },
  { key: "sevenDayStreak", label: "Complete a 7-day check-in streak" },
  { key: "referralRegister", label: "Verified referral signup" },
  { key: "referralFirstPurchase", label: "Referral's 1st coin purchase" },
];

const GLOSSARY_CATEGORIES = [...new Set(KPI_GLOSSARY.map((item) => item.category))];

const cardClass = "rounded-3xl border border-base-content/10 bg-base-200";
const inputClass = "input input-bordered rounded-xl focus:border-gold focus:outline-none";

const avatarFor = (user) =>
  user.avatar || `https://api.dicebear.com/9.x/bottts/svg?seed=${user.username}&backgroundColor=1f2937`;

function AdminRewards() {
  const { auth } = useAuth();
  const infoModal = useRef(null);
  const breakdownModal = useRef(null);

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
  const [configLoading, setConfigLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [selectedReaderBreakdown, setSelectedReaderBreakdown] = useState(null);
  const [breakdownLoading, setBreakdownLoading] = useState(false);

  const openInfoModal = (metricId = null) => {
    setHighlightedMetricId(metricId);
    infoModal.current?.showModal();
    if (metricId) {
      setTimeout(() => {
        document.getElementById(`glossary-${metricId}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 80);
    }
  };

  // Metrics and leaderboard depend on the month
  const fetchMonthData = useCallback(async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${auth?.token}` };
      const [metricsRes, lbRes] = await Promise.all([
        api.get(`/rewards/metrics?month=${selectedMonth}`, { headers }),
        api.get(`/rewards/leaderboard?month=${selectedMonth}&limit=10`, { headers }),
      ]);
      setMetrics(metricsRes.data.data);
      setLeaderboard(lbRes.data.data);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load rewards data.");
    } finally {
      setLoading(false);
    }
  }, [auth?.token, selectedMonth]);

  // The rules don't depend on the month, so changing month must not wipe unsaved edits
  const fetchConfig = useCallback(async () => {
    setConfigLoading(true);
    try {
      const res = await api.get("/rewards/config", { headers: { Authorization: `Bearer ${auth?.token}` } });
      setConfig(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load reward rules.");
    } finally {
      setConfigLoading(false);
    }
  }, [auth?.token]);

  useEffect(() => {
    if (auth?.token) fetchMonthData();
  }, [auth?.token, fetchMonthData]);

  useEffect(() => {
    if (auth?.token) fetchConfig();
  }, [auth?.token, fetchConfig]);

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
      setSuccessMsg(res.data.message || "Reward configuration updated.");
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
    setConfig({ ...config, [section]: { ...config[section], [key]: Number(val) || 0 } });
  };

  const updateMilestone = (idx, field, val) => {
    const updated = [...(config.readingMilestones || [])];
    updated[idx] = { ...updated[idx], [field]: Number(val) || 0 };
    setConfig({ ...config, readingMilestones: updated });
  };

  const addMilestone = () => {
    setConfig({
      ...config,
      readingMilestones: [...(config.readingMilestones || []), { chaptersRequired: 250, rewardCoins: 150 }],
    });
  };

  const removeMilestone = (idx) => {
    setConfig({ ...config, readingMilestones: config.readingMilestones.filter((_, i) => i !== idx) });
  };

  const openReaderBreakdown = async (userId) => {
    setBreakdownLoading(true);
    setSelectedReaderBreakdown(null);
    breakdownModal.current?.showModal();
    try {
      const res = await api.get(`/rewards/users/${userId}/breakdown?month=${selectedMonth}`, {
        headers: { Authorization: `Bearer ${auth?.token}` },
      });
      setSelectedReaderBreakdown(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load reader breakdown.");
      breakdownModal.current?.close();
    } finally {
      setBreakdownLoading(false);
    }
  };

  const issued = metrics?.bonusEconomy?.bonusCoinsIssued ?? 0;
  const redeemed = metrics?.bonusEconomy?.bonusCoinsRedeemed ?? 0;
  const burnRatePercent = issued > 0 ? ((redeemed / issued) * 100).toFixed(1) : "0.0";
  const routine = metrics?.bonusEconomy?.routineEngagementBudgetCheck;
  const conversion = metrics?.monetizationAndConversion;
  const referrals = metrics?.referrals;
  const engagement = metrics?.engagementAndRetention;

  const economyCards = [
    {
      id: "issued-redeemed",
      label: "Issued vs redeemed",
      tone: "cyan",
      value: issued.toLocaleString(),
      suffix: `issued · ${redeemed.toLocaleString()} spent`,
      note: `Burn rate ${burnRatePercent}% · ${metrics?.bonusEconomy?.premiumChaptersUnlockedWithBonus ?? 0} chapters unlocked`,
      bar: Math.min(100, Number(burnRatePercent)),
    },
    {
      id: "outstanding-liability",
      label: "Outstanding liability",
      tone: "rose",
      value: (metrics?.bonusEconomy?.outstandingBonusCoinBalance ?? 0).toLocaleString(),
      suffix: "active coins",
      note: `Expired this month: ${(metrics?.bonusEconomy?.bonusCoinsExpired ?? 0).toLocaleString()}`,
    },
    {
      id: "routine-budget",
      label: "Routine budget / earner",
      tone: "gold",
      value: routine?.avgRoutineCoinsPerEarner ?? 0,
      suffix: "avg coins",
      note: `Max single user: ${routine?.maxRoutineCoinsBySingleUser ?? 0} (${routine?.routineEarnersCount ?? 0} earners)`,
    },
    {
      id: "reward-conversion",
      label: "Reward → paid conversion",
      tone: "green",
      value: `${conversion?.rewardToPaidConversionRatePercent ?? 0}%`,
      note: `${conversion?.convertingRecipientsCount ?? 0} buyers / ${conversion?.rewardRecipientsCount ?? 0} recipients`,
    },
  ];

  const growthCards = [
    {
      id: "revenue-arpu",
      label: "Monthly revenue & ARPU",
      tone: "gold",
      value: `$${(conversion?.totalRevenueUSD ?? 0).toLocaleString()}`,
      note: `$${conversion?.revenuePerActiveReaderUSD ?? 0} / active reader (${conversion?.purchasedCoinsPerActiveReader ?? 0} coins)`,
    },
    {
      id: "referral-funnel",
      label: "Referral funnel",
      tone: "cyan",
      value: referrals?.verifiedRegistrations ?? 0,
      suffix: `/ ${referrals?.totalReferralsInitiated ?? 0} signups`,
      note: `1st purchases: ${referrals?.firstPurchases ?? 0} (${referrals?.referralToPurchaseRatePercent ?? 0}%)`,
    },
    {
      id: "active-readers",
      label: "Active readers & completions",
      tone: "plain",
      value: (engagement?.monthlyActiveReaders ?? 0).toLocaleString(),
      note: `Novels completed: ${engagement?.novelCompletionsRewarded ?? 0}`,
    },
    {
      id: "streak-retention",
      label: "Check-in streak retention",
      tone: "plain",
      value: engagement?.usersWithActiveStreak3Plus ?? 0,
      suffix: "3+ day streak",
      note: `Reached 7-day streak: ${engagement?.usersReached7DayStreak ?? 0}`,
    },
  ];

  // One KPI card. A plain function (not a component) so it can read the shared helpers above.
  const renderKpiCard = (card) => {
    const tone = TONES[card.tone];
    return (
      <div key={card.id} className={`${cardClass} flex flex-col p-5 ${tone.border}`}>
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-base-content/60">{card.label}</span>
          <button
            type="button"
            onClick={() => openInfoModal(card.id)}
            className="text-base-content/40 transition-colors hover:text-gold"
            title={`Explain ${card.label}`}
            aria-label={`Explain ${card.label}`}
          >
            <FaInfoCircle />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-2">
          <span className={`text-3xl font-extrabold tabular-nums ${tone.text}`}>{card.value}</span>
          {card.suffix && <span className="text-xs text-base-content/50">{card.suffix}</span>}
        </div>
        {card.bar !== undefined && (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-base-300">
            <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${card.bar}%` }} />
          </div>
        )}
        <p className="mt-3 text-xs text-base-content/60">{card.note}</p>
      </div>
    );
  };

  // A label + number input row used across the rules cards
  const renderRuleRow = (label, value, onChange) => (
    <div key={label} className="flex items-center justify-between gap-4">
      <span className="text-sm text-base-content/80">{label}</span>
      <input type="number" min="0" className={`${inputClass} input-sm w-28 text-right`} value={value} onChange={onChange} />
    </div>
  );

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

      {/* Header + month picker */}
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-erica text-4xl tracking-wide text-gold md:text-5xl">Rewards &amp; KPIs</h1>
            <button
              type="button"
              onClick={() => openInfoModal(null)}
              className="btn btn-circle btn-ghost btn-sm text-gold"
              title="What do these metrics mean?"
              aria-label="Open the KPI guide"
            >
              <FaInfoCircle className="text-lg" />
            </button>
          </div>
          <p className="mt-1 max-w-xl text-sm text-base-content/60">
            Platform-wide bonus coin health, conversions and the live reward rules.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs text-base-content/60">
          Reporting month
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            className={`${inputClass} input-sm`}
          />
        </label>
      </header>

      {/* Tabs */}
      <div role="tablist" aria-label="Rewards sections" className="mb-6 grid grid-cols-2 gap-1 rounded-full border border-base-content/10 bg-base-200 p-1 sm:inline-grid sm:w-96">
        {[
          { id: "kpis", label: "KPI metrics", icon: <FaChartLine /> },
          { id: "config", label: "Reward rules", icon: <FaSlidersH /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center justify-center gap-2 rounded-full py-2 text-sm font-semibold transition-colors ${
              activeTab === tab.id ? "bg-gold text-black shadow" : "text-base-content/60 hover:text-base-content"
            }`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* ───────── KPI metrics ───────── */}
      {activeTab === "kpis" &&
        (loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="skeleton h-36 rounded-3xl" />
            ))}
          </div>
        ) : metrics ? (
          <div className="space-y-8">
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-base-content/60">
                  Bonus coin economy · {metrics.month}
                </h2>
                <button type="button" onClick={() => openInfoModal(null)} className="flex items-center gap-1 text-xs font-semibold text-gold hover:underline">
                  <FaInfoCircle /> Definitions
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{economyCards.map(renderKpiCard)}</div>
            </section>

            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-base-content/60">
                Monetization, referrals &amp; retention
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{growthCards.map(renderKpiCard)}</div>
            </section>

            {/* Leaderboard */}
            <section className="overflow-hidden rounded-3xl border border-base-content/10 bg-base-200">
              <div className="flex flex-col gap-1 border-b border-base-content/10 p-5 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-erica text-xl tracking-wide text-gold">Leaderboard · {leaderboard?.month}</h2>
                <span className="text-xs text-base-content/60">
                  {metrics.leaderboard?.participantsCount ?? 0} participants · top 5 hold {metrics.leaderboard?.top5PointsSharePercent ?? 0}% of points
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="table w-full">
                  <thead>
                    <tr className="border-base-content/10 text-xs uppercase text-base-content/50">
                      <th className="pl-5">Rank</th>
                      <th>Reader</th>
                      <th>Points</th>
                      <th>Premium read</th>
                      <th className="pr-5">Projected prize</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(leaderboard?.rankings || []).length === 0 ? (
                      <tr>
                        <td colSpan="5" className="py-12 text-center text-base-content/50">
                          No leaderboard activity recorded for {selectedMonth}.
                        </td>
                      </tr>
                    ) : (
                      leaderboard.rankings.map((r) => (
                        <tr
                          key={r.userId}
                          onClick={() => openReaderBreakdown(r.userId)}
                          onKeyDown={(e) => e.key === "Enter" && openReaderBreakdown(r.userId)}
                          tabIndex={0}
                          className="cursor-pointer border-base-content/10 transition-colors hover:bg-base-300/40 focus:bg-base-300/40 focus:outline-none"
                          title="View points and bonus coin breakdown"
                        >
                          <td className="pl-5">
                            <span
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                                r.rank <= 3 ? "bg-gold/20 text-gold" : "bg-base-300 text-base-content/60"
                              }`}
                            >
                              {r.rank}
                            </span>
                          </td>
                          <td>
                            <div className="flex items-center gap-3">
                              <img src={avatarFor(r)} alt="" className="h-9 w-9 shrink-0 rounded-full border border-base-content/10 bg-base-300 object-cover" />
                              <span className="font-semibold">{r.username}</span>
                            </div>
                          </td>
                          <td className="font-bold tabular-nums text-violet-400">{r.points.toLocaleString()} <span className="text-xs font-normal text-base-content/50">pts</span></td>
                          <td className="tabular-nums">{r.uniquePremiumChaptersRead}</td>
                          <td className="pr-5">
                            {r.prizeCoins > 0 ? (
                              <span className="inline-flex items-center gap-1.5 font-bold text-cyan-400">
                                <PiSparkleFill /> {r.prizeCoins.toLocaleString()}
                              </span>
                            ) : (
                              <span className="text-base-content/30">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : null)}

      {/* ───────── Reward rules ───────── */}
      {activeTab === "config" &&
        (configLoading ? (
          <div className="space-y-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="skeleton h-40 rounded-3xl" />
            ))}
          </div>
        ) : config ? (
          <form onSubmit={handleSaveConfig} className="space-y-6">
            <section className={`${cardClass} space-y-5 p-5 md:p-6`}>
              <h2 className="text-lg font-bold">Wallet cap &amp; 7-day check-in</h2>

              <label className="form-control max-w-xs">
                <span className="mb-1.5 text-sm font-semibold">Max chapter cost eligible for bonus coins</span>
                <input
                  type="number"
                  min="1"
                  className={`${inputClass} input-sm`}
                  value={config.bonusChapterMaxCost}
                  onChange={(e) => setConfig({ ...config, bonusChapterMaxCost: Number(e.target.value) || 0 })}
                />
              </label>

              <div>
                <p className="mb-2 text-sm font-semibold">Daily check-in rewards (days 1 to 7)</p>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {(config.checkInSchedule || []).map((val, idx) => (
                    <label key={idx} className="space-y-1">
                      <span className="block text-center text-xs text-base-content/50">Day {idx + 1}</span>
                      <input
                        type="number"
                        min="0"
                        className={`${inputClass} input-sm w-full text-center`}
                        value={val}
                        onChange={(e) => updateScheduleDay(idx, e.target.value)}
                      />
                    </label>
                  ))}
                </div>
              </div>
            </section>

            <section className={`${cardClass} space-y-4 p-5 md:p-6`}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Per-novel reading milestones</h2>
                <button type="button" onClick={addMilestone} className="btn btn-sm gap-1.5 rounded-full border-none bg-gold text-black hover:bg-gold/90">
                  <FaPlus /> Add tier
                </button>
              </div>

              {(config.readingMilestones || []).length === 0 ? (
                <p className="text-sm text-base-content/50">No milestones yet.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {config.readingMilestones.map((m, idx) => (
                    <div key={idx} className="flex items-end gap-2 rounded-2xl border border-base-content/10 bg-base-100 p-3">
                      <label className="flex-1">
                        <span className="mb-1 block text-[11px] text-base-content/50">Chapters</span>
                        <input
                          type="number"
                          min="1"
                          className={`${inputClass} input-sm w-full`}
                          value={m.chaptersRequired}
                          onChange={(e) => updateMilestone(idx, "chaptersRequired", e.target.value)}
                        />
                      </label>
                      <label className="flex-1">
                        <span className="mb-1 flex items-center gap-1 text-[11px] text-base-content/50">
                          <PiSparkleFill className="text-cyan-400" /> Bonus coins
                        </span>
                        <input
                          type="number"
                          min="1"
                          className={`${inputClass} input-sm w-full`}
                          value={m.rewardCoins}
                          onChange={(e) => updateMilestone(idx, "rewardCoins", e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => removeMilestone(idx)}
                        className="btn btn-circle btn-ghost btn-sm text-error"
                        title="Remove milestone"
                        aria-label="Remove milestone"
                      >
                        <FaTrash />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className={`${cardClass} space-y-3 p-5 md:p-6`}>
                <h2 className="text-lg font-bold">Novel completion tiers</h2>
                {COMPLETION_TIERS.map((t) =>
                  renderRuleRow(t.label, config.novelCompletionTiers?.[t.key] ?? 0, (e) => updateNested("novelCompletionTiers", t.key, e.target.value))
                )}
              </section>

              <section className={`${cardClass} space-y-3 p-5 md:p-6`}>
                <h2 className="text-lg font-bold">Referral rewards &amp; cap</h2>
                {REFERRAL_FIELDS.map((r) =>
                  renderRuleRow(r.label, config.referralRewards?.[r.key] ?? 0, (e) => updateNested("referralRewards", r.key, e.target.value))
                )}
              </section>

              <section className={`${cardClass} space-y-3 p-5 md:p-6`}>
                <h2 className="text-lg font-bold">Leaderboard points</h2>
                {POINTS_FIELDS.map((lp) =>
                  renderRuleRow(lp.label, config.leaderboardPoints?.[lp.key] ?? 0, (e) => updateNested("leaderboardPoints", lp.key, e.target.value))
                )}
              </section>

              <section className={`${cardClass} space-y-3 p-5 md:p-6`}>
                <h2 className="text-lg font-bold">Monthly top-5 prizes (coins)</h2>
                {(config.leaderboardPrizes || []).map((prize, idx) =>
                  renderRuleRow(`Rank #${idx + 1}`, prize, (e) => updatePrizeRank(idx, e.target.value))
                )}
              </section>
            </div>

            <div className="sticky bottom-4 z-10 flex justify-end">
              <button
                type="submit"
                disabled={savingConfig}
                className="btn gap-2 rounded-full border-none bg-gold px-8 text-black shadow-xl hover:bg-gold/90"
              >
                {savingConfig ? <span className="loading loading-spinner loading-sm" /> : <FaSave />}
                Save reward rules
              </button>
            </div>
          </form>
        ) : null)}

      {/* ───────── KPI guide ───────── */}
      <dialog ref={infoModal} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box max-w-2xl rounded-t-3xl p-0 sm:rounded-3xl">
          <div className="flex items-start justify-between gap-3 border-b border-base-content/10 px-5 py-4">
            <div>
              <h3 className="flex items-center gap-2 font-erica text-xl tracking-wide text-gold">
                <FaInfoCircle /> KPI guide
              </h3>
              <p className="mt-0.5 text-xs text-base-content/60">
                Every figure covers all readers, for the reporting month you picked.
              </p>
            </div>
            <form method="dialog">
              <button className="btn btn-circle btn-ghost btn-sm" aria-label="Close">✕</button>
            </form>
          </div>

          <div className="max-h-[65vh] space-y-6 overflow-y-auto p-5">
            {GLOSSARY_CATEGORIES.map((category) => (
              <div key={category} className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-base-content/50">{category}</h4>
                {KPI_GLOSSARY.filter((item) => item.category === category).map((item) => (
                  <div
                    key={item.id}
                    id={`glossary-${item.id}`}
                    className={`rounded-2xl border p-4 transition-colors ${
                      highlightedMetricId === item.id ? "border-gold bg-gold/10" : "border-base-content/10 bg-base-200"
                    }`}
                  >
                    <h5 className="font-bold">{item.title}</h5>
                    <p className="mt-1 text-sm text-base-content/80">{item.summary}</p>
                    <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-base-content/70">
                      {item.points.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                    <p className="mt-3 rounded-xl bg-base-300/60 p-3 text-xs">
                      <b className="text-gold">What to watch:</b> {item.tip}
                    </p>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="flex justify-end border-t border-base-content/10 px-5 py-3">
            <form method="dialog">
              <button className="btn btn-sm rounded-full border-none bg-gold text-black hover:bg-gold/90">Got it</button>
            </form>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button aria-label="Close">close</button></form>
      </dialog>

      {/* ───────── Reader breakdown ───────── */}
      <dialog ref={breakdownModal} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box max-w-2xl rounded-t-3xl p-0 sm:rounded-3xl">
          <div className="flex items-center justify-between border-b border-base-content/10 px-5 py-4">
            <h3 className="font-erica text-xl tracking-wide text-gold">Reader breakdown · {selectedMonth}</h3>
            <form method="dialog">
              <button className="btn btn-circle btn-ghost btn-sm" aria-label="Close">✕</button>
            </form>
          </div>

          {breakdownLoading ? (
            <div className="flex justify-center py-20">
              <span className="loading loading-spinner loading-lg text-gold" />
            </div>
          ) : selectedReaderBreakdown ? (
            <div className="max-h-[70vh] space-y-6 overflow-y-auto p-5">
              {/* Reader */}
              <div className={`${cardClass} flex items-center gap-4 p-4`}>
                <img src={avatarFor(selectedReaderBreakdown.user)} alt="" className="h-12 w-12 shrink-0 rounded-full border border-base-content/10 object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{selectedReaderBreakdown.user.username}</p>
                  <p className="truncate text-xs text-base-content/60">{selectedReaderBreakdown.user.email}</p>
                </div>
                <div className="space-y-0.5 text-right text-sm font-bold">
                  <p className="flex items-center justify-end gap-1.5 text-cyan-400">
                    {selectedReaderBreakdown.user.bonusCoins.toLocaleString()} <PiSparkleFill />
                  </p>
                  <p className="flex items-center justify-end gap-1.5 text-gold">
                    {selectedReaderBreakdown.user.purchasedCoins.toLocaleString()} <GiTwoCoins />
                  </p>
                </div>
              </div>

              {/* Summary */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className={`${cardClass} p-3`}>
                  <p className="text-xs text-base-content/50">Total points</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-violet-400">{selectedReaderBreakdown.leaderboard.points}</p>
                </div>
                <div className={`${cardClass} p-3`}>
                  <p className="text-xs text-base-content/50">Chapters read</p>
                  <p className="mt-1 text-xl font-bold tabular-nums">{selectedReaderBreakdown.leaderboard.uniquePremiumChaptersRead}</p>
                </div>
                <div className={`${cardClass} p-3`}>
                  <p className="text-xs text-base-content/50">Bonus earned</p>
                  <p className="mt-1 flex items-center justify-center gap-1 text-xl font-bold tabular-nums text-cyan-400">
                    <PiSparkleFill className="text-base" /> {selectedReaderBreakdown.bonusCoins.totalEarnedInMonth}
                  </p>
                </div>
              </div>

              {/* Points breakdown */}
              <div>
                <h4 className="mb-2 text-sm font-semibold">Leaderboard points</h4>
                {(selectedReaderBreakdown.leaderboard.pointsByActivity || []).length === 0 ? (
                  <p className="text-sm text-base-content/50">No leaderboard points earned in {selectedMonth}.</p>
                ) : (
                  <ul className="space-y-2">
                    {selectedReaderBreakdown.leaderboard.pointsByActivity.map((item) => (
                      <li key={item.activity} className="flex items-center justify-between gap-3 rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 text-sm">
                        <span>
                          <span className="font-medium">{item.label}</span>
                          {item.count !== null && (
                            <span className="ml-2 text-xs text-base-content/50">({item.count} × {item.pointsPerEvent} pts)</span>
                          )}
                        </span>
                        <span className="shrink-0 font-bold text-violet-400">{item.totalPoints} pts</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Books */}
              <div>
                <h4 className="mb-2 text-sm font-semibold">Books &amp; chapters read</h4>
                {(selectedReaderBreakdown.readingDetails || []).length === 0 ? (
                  <p className="text-sm text-base-content/50">No qualified premium chapters recorded.</p>
                ) : (
                  <div className="space-y-3">
                    {selectedReaderBreakdown.readingDetails.map((book) => (
                      <div key={book.bookId} className={`${cardClass} space-y-3 p-3`}>
                        <div className="flex items-center gap-3">
                          {book.bookImage && <img src={book.bookImage} alt="" className="h-12 w-9 shrink-0 rounded-lg object-cover" />}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{book.title}</p>
                            <p className="text-xs text-base-content/50">
                              {book.chaptersCount} {book.chaptersCount === 1 ? "chapter" : "chapters"} recorded
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {book.chapters.map((ch) => (
                            <span
                              key={ch._id}
                              title={`${ch.title} (${ch.isLocked ? `Locked • ${ch.coinCost} coins` : "Free"})`}
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                                ch.isLocked
                                  ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                                  : "border-sky-500/40 bg-sky-500/10 text-sky-300"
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

              {/* Bonus by source */}
              <div>
                <h4 className="mb-2 text-sm font-semibold">Bonus coins by source</h4>
                {selectedReaderBreakdown.bonusCoins.bySource.length === 0 ? (
                  <p className="text-sm text-base-content/50">No bonus coins earned in {selectedMonth}.</p>
                ) : (
                  <ul className="space-y-2">
                    {selectedReaderBreakdown.bonusCoins.bySource.map((s) => (
                      <li key={s.source} className="flex items-center justify-between gap-3 rounded-xl border border-base-content/10 bg-base-200 p-3 text-sm">
                        <span>
                          <span className="font-medium capitalize">{s.source.replaceAll("_", " ")}</span>
                          <span className="ml-2 text-xs text-base-content/50">({s.count} {s.count === 1 ? "time" : "times"})</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1 font-bold text-cyan-400">
                          +{s.totalCoins} <PiSparkleFill />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Credit log */}
              {selectedReaderBreakdown.bonusCoins.recentEntries.length > 0 && (
                <div>
                  <h4 className="mb-2 text-sm font-semibold">Recent credit log</h4>
                  <ul className={`${cardClass} divide-y divide-base-content/10 overflow-hidden`}>
                    {selectedReaderBreakdown.bonusCoins.recentEntries.map((entry) => (
                      <li key={entry._id} className="flex items-center justify-between gap-3 p-3 text-xs">
                        <div className="min-w-0">
                          <p className="truncate text-sm">{entry.description || entry.source}</p>
                          <p className="mt-0.5 text-base-content/50">{new Date(entry.createdAt).toLocaleString()}</p>
                        </div>
                        <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-cyan-400">
                          +{entry.amount} <PiSparkleFill />
                        </span>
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
    </main>
  );
}

export default AdminRewards;