import { useState, useEffect, useRef } from "react";
import { BsPeopleFill } from "react-icons/bs";
import { ImBooks } from "react-icons/im";
import { GrInProgress } from "react-icons/gr";
import { IoCheckmarkDoneCircle } from "react-icons/io5";
import {
  FaUnlock,
  FaTrophy,
  FaArrowRight,
  FaArrowUp,
  FaArrowDown,
  FaMinus,
  FaUserPlus,
  FaDollarSign,
  FaHeart,
  FaEye,
  FaRedoAlt,
} from "react-icons/fa";
import { GiTwoCoins } from "react-icons/gi";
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


const RANGES = [7, 30, 90];

// Chart colours follow the metric, never its position. Hues are the stock categorical slots (dark mode).
const METRICS = [
  { key: "signups", label: "New readers", kind: "int", color: "#338ced", icon: <FaUserPlus /> },
  { key: "revenue", label: "Revenue", kind: "money", color: "#00a888", icon: <FaDollarSign /> },
  { key: "unlocks", label: "Unlocks", kind: "int", color: "#e76624", icon: <FaUnlock /> },
  { key: "coins", label: "Coins spent", kind: "int", color: "#d28e05", icon: <GiTwoCoins /> },
];

const TOP_TABS = [
  { key: "coins", label: "Coins earned", caption: "coins", color: "#d28e05", icon: <GiTwoCoins />, scoped: true },
  { key: "likes", label: "Most liked", caption: "likes", color: "#e24d8b", icon: <FaHeart />, scoped: false },
  { key: "views", label: "Most viewed", caption: "views", color: "#338ced", icon: <FaEye />, scoped: false },
];

const FEED_TYPES = {
  signup: { icon: <FaUserPlus />, color: "#338ced" },
  purchase: { icon: <GiTwoCoins />, color: "#00a888" },
  unlock: { icon: <FaUnlock />, color: "#e76624" },
};

const CHART_HEIGHT = 240;

const fmtInt = (n) => Math.round(n || 0).toLocaleString();
const fmtCompact = (n) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n || 0);
const fmtMoney = (n) =>
  n >= 10000 ? `$${fmtCompact(n)}` : `$${(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const fmtValue = (kind, n) => (kind === "money" ? fmtMoney(n) : fmtInt(n));
const fmtAxis = (kind, n) => {
  const body = n >= 10000 ? fmtCompact(n) : n.toLocaleString();
  return kind === "money" ? `$${body}` : body;
};

// 'YYYY-MM-DD' -> 'Dec 5'
const shortDate = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const timeAgo = (iso) => {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

// Round the top of the axis to a clean number, with four even steps
const niceScale = (max, integer) => {
  if (max <= 0) return { top: 4, ticks: [0, 1, 2, 3, 4] };
  const raw = max / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / magnitude;
  let step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * magnitude;
  if (integer && step < 1) step = 1;
  return { top: step * 4, ticks: [0, 1, 2, 3, 4].map((i) => i * step) };
};

// Change vs the previous period, as an icon + sign + number (never colour alone)
const renderDelta = (current, previous) => {
  if (!previous && !current) return <span className="text-xs text-base-content/40">No activity</span>;
  if (!previous) {
    return (
      <span className="flex items-center gap-1 text-xs font-semibold text-success">
        <FaArrowUp className="text-[10px]" /> New
      </span>
    );
  }
  const pct = ((current - previous) / previous) * 100;
  const shown = Math.abs(pct) > 999 ? ">999" : Math.abs(pct).toFixed(0);
  if (Math.round(pct) === 0) {
    return (
      <span className="flex items-center gap-1 text-xs font-semibold text-base-content/50">
        <FaMinus className="text-[10px]" /> 0%
      </span>
    );
  }
  return pct > 0 ? (
    <span className="flex items-center gap-1 text-xs font-semibold text-success">
      <FaArrowUp className="text-[10px]" /> +{shown}%
    </span>
  ) : (
    <span className="flex items-center gap-1 text-xs font-semibold text-error">
      <FaArrowDown className="text-[10px]" /> -{shown}%
    </span>
  );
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

  // Performance (everything in this block is scoped by `range`)
  const [range, setRange] = useState(30);
  const [metric, setMetric] = useState("signups");
  const [topTab, setTopTab] = useState("coins");
  const [analytics, setAnalytics] = useState(null);
  const [topBooks, setTopBooks] = useState(null);
  const [perfLoading, setPerfLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState(null);
  const [topBooksError, setTopBooksError] = useState(null);
  const [hoverIdx, setHoverIdx] = useState(null);
  const [chartWidth, setChartWidth] = useState(640);
  const chartRef = useRef(null);

  // Readers & activity (not scoped by range)
  const [activity, setActivity] = useState(null);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState(null);

  // Bumped by the Retry buttons
  const [reloadKey, setReloadKey] = useState(0);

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

  // Performance data. The previous result stays on screen (dimmed) while a new range loads.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setPerfLoading(true);
      const headers = { Authorization: `Bearer ${auth?.token}` };
      const [analyticsResult, topResult] = await Promise.allSettled([
        api.get(`/admin/dashboard/analytics?range=${range}`, { headers }),
        api.get(`/admin/dashboard/top-books?range=${range}`, { headers }),
      ]);
      if (cancelled) return;

      if (analyticsResult.status === "fulfilled") {
        setAnalytics(analyticsResult.value.data.data);
        setAnalyticsError(null);
      } else {
        setAnalyticsError(analyticsResult.reason?.response?.data?.error || "Couldn't load performance data.");
      }

      if (topResult.status === "fulfilled") {
        setTopBooks(topResult.value.data.data);
        setTopBooksError(null);
      } else {
        setTopBooksError(topResult.reason?.response?.data?.error || "Couldn't load top books.");
      }
      setPerfLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [range, reloadKey, auth?.token]);

  // Active readers and the activity feed refresh every minute
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setActivityLoading(true);
      try {
        const res = await api.get("/admin/dashboard/activity", { headers: { Authorization: `Bearer ${auth?.token}` } });
        if (cancelled) return;
        setActivity(res.data.data);
        setActivityError(null);
      } catch (err) {
        if (!cancelled) setActivityError(err.response?.data?.error || "Couldn't load activity.");
      } finally {
        if (!cancelled) setActivityLoading(false);
      }
    };
    load();
    const timer = setInterval(load, 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [auth?.token, reloadKey]);

  // The chart draws at its container's real pixel width so text stays crisp on phones
  useEffect(() => {
    const el = chartRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setChartWidth(Math.max(280, Math.floor(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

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
        <span className="text-xs font-semibold uppercase tracking-wide text-base-content/60">{tile.label}</span>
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

  // ---------- Performance helpers (plain functions that return JSX) ----------
  const activeMetric = METRICS.find((m) => m.key === metric);
  const activeTab = TOP_TABS.find((t) => t.key === topTab);

  const renderRangeTabs = () => (
    <div role="group" aria-label="Date range" className="inline-flex rounded-full border border-base-content/10 bg-base-200 p-1">
      {RANGES.map((r) => (
        <button
          key={r}
          type="button"
          aria-pressed={range === r}
          onClick={() => {
            setRange(r);
            setHoverIdx(null);
          }}
          className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
            range === r ? "bg-gold text-black" : "text-base-content/60 hover:text-base-content"
          }`}
        >
          {r} days
        </button>
      ))}
    </div>
  );

  // The four KPI tiles double as the chart's metric switch
  const renderKpis = () => (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {METRICS.map((m) => {
        const active = m.key === metric;
        const current = analytics?.totals?.[m.key];
        const previous = analytics?.previousTotals?.[m.key];
        return (
          <button
            key={m.key}
            type="button"
            aria-pressed={active}
            onClick={() => setMetric(m.key)}
            className={`rounded-3xl border bg-base-200 p-4 text-left transition-all hover:-translate-y-0.5 ${
              active ? "" : "border-base-content/10"
            }`}
            style={active ? { borderColor: m.color } : undefined}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-base-content/60">{m.label}</span>
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base"
                style={{ backgroundColor: `${m.color}26`, color: m.color }}
              >
                {m.icon}
              </span>
            </div>
            {analytics ? (
              <>
                <p className="mt-4 text-2xl font-extrabold sm:text-3xl">{fmtValue(m.kind, current)}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2">
                  {renderDelta(current, previous)}
                  <span className="text-[11px] text-base-content/40">vs previous {range} days</span>
                </p>
              </>
            ) : (
              <>
                <div className="skeleton mt-4 h-9 w-20" />
                <div className="skeleton mt-2 h-4 w-28" />
              </>
            )}
          </button>
        );
      })}
    </div>
  );

  const renderRetry = (message) => (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">
      <span>{message}</span>
      <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="btn btn-xs rounded-full">
        Retry
      </button>
    </div>
  );

  // Area + line chart for the selected metric, with a hover/keyboard crosshair and tooltip
  const renderChart = () => {
    const series = analytics?.series || [];
    const n = series.length;

    if (!n) {
      return analyticsError ? renderRetry(analyticsError) : <div className="skeleton h-60 w-full rounded-2xl" />;
    }

    const padL = 46;
    const padR = 14;
    const padT = 14;
    const padB = 26;
    const plotW = chartWidth - padL - padR;
    const plotH = CHART_HEIGHT - padT - padB;
    const color = activeMetric.color;

    const values = series.map((d) => d[metric]);
    const { top: yMax, ticks } = niceScale(Math.max(0, ...values), activeMetric.kind === "int");
    const x = (i) => padL + (n > 1 ? (i * plotW) / (n - 1) : plotW / 2);
    const y = (v) => padT + plotH - (v / yMax) * plotH;

    const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
    const area = `${line} L${x(n - 1).toFixed(1)} ${padT + plotH} L${x(0).toFixed(1)} ${padT + plotH} Z`;

    const labelCount = chartWidth < 460 ? 3 : 5;
    const labelIdx = [...new Set(Array.from({ length: labelCount }, (_, i) => Math.round((i * (n - 1)) / (labelCount - 1))))];

    const handleMove = (e) => {
      const box = e.currentTarget.ownerSVGElement.getBoundingClientRect();
      const idx = Math.round((e.clientX - box.left - padL) / (plotW / Math.max(n - 1, 1)));
      setHoverIdx(Math.min(n - 1, Math.max(0, idx)));
    };

    const handleKey = (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setHoverIdx((i) => (i === null ? n - 1 : Math.min(n - 1, i + 1)));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setHoverIdx((i) => (i === null ? n - 1 : Math.max(0, i - 1)));
      } else if (e.key === "Escape") {
        setHoverIdx(null);
      }
    };

    const hover = hoverIdx !== null && hoverIdx < n ? series[hoverIdx] : null;
    const dotIdx = hover ? hoverIdx : n - 1;
    const tipX = hover ? Math.min(Math.max(x(hoverIdx), 84), chartWidth - 84) : 0;

    return (
      <div
        tabIndex={0}
        role="group"
        aria-label={`${activeMetric.label} per day for the last ${range} days. Use the left and right arrow keys to read each day.`}
        onKeyDown={handleKey}
        onFocus={() => setHoverIdx((i) => (i === null ? n - 1 : i))}
        onBlur={() => setHoverIdx(null)}
        className="relative rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
      >
        <svg width={chartWidth} height={CHART_HEIGHT} className="block" aria-hidden="true">
          {/* gridlines + y labels */}
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={padL}
                x2={chartWidth - padR}
                y1={y(t)}
                y2={y(t)}
                strokeWidth={1}
                shapeRendering="crispEdges"
                className={t === 0 ? "stroke-base-content/25" : "stroke-base-content/10"}
              />
              <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={11} className="fill-base-content/60">
                {fmtAxis(activeMetric.kind, t)}
              </text>
            </g>
          ))}

          {/* x labels */}
          {labelIdx.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={CHART_HEIGHT - 6}
              fontSize={11}
              textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
              className="fill-base-content/60"
            >
              {shortDate(series[i].date)}
            </text>
          ))}

          {/* data */}
          <path d={area} fill={color} fillOpacity={0.1} />
          <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

          {/* crosshair */}
          {hover && (
            <line x1={x(hoverIdx)} x2={x(hoverIdx)} y1={padT} y2={padT + plotH} strokeWidth={1} className="stroke-base-content/30" />
          )}

          {/* end dot (or the hovered dot) with a surface ring */}
          <circle cx={x(dotIdx)} cy={y(values[dotIdx])} r={4} fill={color} strokeWidth={2} className="stroke-base-200" />

          {/* pointer layer, bigger than the line so it is easy to hit */}
          <rect
            x={padL}
            y={padT}
            width={plotW}
            height={plotH}
            fill="transparent"
            onPointerMove={handleMove}
            onPointerDown={handleMove}
            onPointerLeave={() => setHoverIdx(null)}
          />
        </svg>

        {hover && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-xl border border-base-content/10 bg-base-300/95 px-3 py-2 text-xs shadow-xl backdrop-blur"
            style={{ left: tipX, top: 0 }}
          >
            <p className="text-base-content/60">{shortDate(hover.date)}</p>
            <p className="mt-1 flex items-center gap-2">
              <span className="inline-block h-0.5 w-3 rounded-full" style={{ backgroundColor: color }} />
              <span className="text-sm font-bold">{fmtValue(activeMetric.kind, hover[metric])}</span>
              <span className="text-base-content/60">{activeMetric.label.toLowerCase()}</span>
            </p>
            {metric === "revenue" && (
              <p className="mt-1 text-base-content/50">
                {hover.purchases} purchase{hover.purchases === 1 ? "" : "s"}
              </p>
            )}
            {metric === "coins" && <p className="mt-1 text-base-content/50">{fmtInt(hover.paidCoins)} were purchased coins</p>}
          </div>
        )}
      </div>
    );
  };

  // Every number on the chart, readable without hovering
  const renderDataTable = () => (
    <details className="mt-3">
      <summary className="cursor-pointer text-xs font-semibold text-base-content/60 hover:text-gold">View data as a table</summary>
      <div className="mt-2 max-h-56 overflow-auto rounded-2xl border border-base-content/10">
        <table className="table table-xs">
          <thead>
            <tr>
              <th>Date</th>
              <th className="text-right">New readers</th>
              <th className="text-right">Revenue</th>
              <th className="text-right">Unlocks</th>
              <th className="text-right">Coins spent</th>
            </tr>
          </thead>
          <tbody>
            {[...(analytics?.series || [])].reverse().map((d) => (
              <tr key={d.date}>
                <td>{shortDate(d.date)}</td>
                <td className="text-right tabular-nums">{fmtInt(d.signups)}</td>
                <td className="text-right tabular-nums">{fmtMoney(d.revenue)}</td>
                <td className="text-right tabular-nums">{fmtInt(d.unlocks)}</td>
                <td className="text-right tabular-nums">{fmtInt(d.coins)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );

  const renderTopBooks = () => {
    const rows = !topBooks ? [] : topTab === "coins" ? topBooks.byCoins : topTab === "likes" ? topBooks.byLikes : topBooks.byViews;
    const valueOf = (row) => (topTab === "coins" ? row.coins : topTab === "likes" ? row.likes : row.views);
    const maxValue = Math.max(1, ...rows.map(valueOf));

    return (
      <div className="min-w-0 rounded-3xl border border-base-content/10 bg-base-200 p-4 md:p-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">Top books</h3>
          <div role="group" aria-label="Rank books by" className="flex gap-1">
            {TOP_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={topTab === t.key}
                onClick={() => setTopTab(t.key)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  topTab === t.key ? "bg-gold text-black" : "text-base-content/60 hover:text-base-content"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <p className="mb-4 text-xs text-base-content/50">{activeTab.scoped ? `Last ${range} days` : "All time"}</p>

        {topBooksError && !topBooks ? (
          renderRetry(topBooksError)
        ) : !topBooks ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="skeleton h-12 w-full rounded-xl" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-base-content/50">
            {topTab === "coins" ? "No chapters were unlocked in this period yet." : "Nothing to rank yet."}
          </p>
        ) : (
          <ol className="space-y-3">
            {rows.map((row, i) => (
              <li key={row.bookId}>
                <Link to={`/admin/books/${row.slug || row.bookId}`} className="group flex items-center gap-3">
                  <span className="w-4 shrink-0 text-center text-xs font-bold text-base-content/40">{i + 1}</span>
                  <img src={row.bookImage} alt="" loading="lazy" className="h-12 w-9 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-sm font-semibold transition-colors group-hover:text-gold">{startCase(row.title)}</p>
                      <p className="flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums">
                        <span className="text-xs" style={{ color: activeTab.color }}>{activeTab.icon}</span>
                        {fmtInt(valueOf(row))}
                      </p>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-base-content/10">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.max(3, (valueOf(row) / maxValue) * 100)}%`, backgroundColor: activeTab.color }}
                      />
                    </div>
                    {topTab === "coins" && (
                      <p className="mt-1 text-[11px] text-base-content/50">
                        {fmtInt(row.unlocks)} unlock{row.unlocks === 1 ? "" : "s"}
                      </p>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
    );
  };

  const renderTopChapters = () => {
    const rows = topBooks?.topChapters || [];
    return (
      <div className="min-w-0 rounded-3xl border border-base-content/10 bg-base-200 p-4 md:p-5">
        <h3 className="text-sm font-bold">Top chapters</h3>
        <p className="mb-4 text-xs text-base-content/50">Most coins earned, last {range} days</p>

        {topBooksError && !topBooks ? (
          renderRetry(topBooksError)
        ) : !topBooks ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="skeleton h-12 w-full rounded-xl" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-base-content/50">No chapters were unlocked in this period yet.</p>
        ) : (
          <ol className="space-y-1">
            {rows.map((row, i) => (
              <li key={row.chapterId}>
                <Link
                  to={row.bookSlug ? `/admin/books/${row.bookSlug}` : "/admin/books"}
                  className="group flex items-center gap-3 rounded-xl px-1 py-2 transition-colors hover:bg-base-content/5"
                >
                  <span className="w-4 shrink-0 text-center text-xs font-bold text-base-content/40">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold transition-colors group-hover:text-gold">
                      Chapter {row.chapterNo} · {startCase(row.title)}
                    </p>
                    <p className="truncate text-xs text-base-content/50">{startCase(row.bookTitle || "Unknown book")}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="flex items-center justify-end gap-1 text-sm font-bold tabular-nums">
                      <GiTwoCoins className="text-xs" style={{ color: TOP_TABS[0].color }} />
                      {fmtInt(row.coins)}
                    </p>
                    <p className="text-[11px] text-base-content/50">
                      {fmtInt(row.unlocks)} unlock{row.unlocks === 1 ? "" : "s"}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
    );
  };

  // ---------- Readers & activity ----------
  const readerTiles = [
    { label: "Last 24 hours", value: activity?.activeReaders?.day },
    { label: "Last 7 days", value: activity?.activeReaders?.week },
    { label: "Last 30 days", value: activity?.activeReaders?.month },
  ];

  const renderAvatar = (user) =>
    user?.avatar ? (
      <img src={user.avatar} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
    ) : (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-base-content/10 text-sm font-bold uppercase">
        {(user?.username || "?").charAt(0)}
      </span>
    );

  const describeEvent = (event) => {
    if (event.type === "signup") return { verb: "joined Novel Angel", detail: "New reader" };
    if (event.type === "purchase") return { verb: `bought ${fmtInt(event.coins)} coins`, detail: fmtMoney(event.amount) };
    const chapter = (event.description || "").replace(/^Unlocked\s*/i, "");
    return { verb: "unlocked a chapter", detail: `${chapter} · ${fmtInt(event.coins)} coins` };
  };

  const renderFeed = () => (
    <div className="rounded-3xl border border-base-content/10 bg-base-200 p-4 md:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">Recent activity</h3>
          <p className="text-xs text-base-content/50">Signups, purchases and unlocks. Updates every minute.</p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          aria-label="Refresh activity"
          className="btn btn-circle btn-ghost btn-sm"
        >
          <FaRedoAlt className={activityLoading ? "animate-spin" : ""} />
        </button>
      </div>

      {activityError && !activity ? (
        renderRetry(activityError)
      ) : !activity ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="skeleton h-11 w-full rounded-xl" />
          ))}
        </div>
      ) : activity.feed.length === 0 ? (
        <p className="py-8 text-center text-sm text-base-content/50">Nothing has happened yet.</p>
      ) : (
        <ul className="divide-y divide-base-content/10">
          {activity.feed.map((event, i) => {
            const { verb, detail } = describeEvent(event);
            const kind = FEED_TYPES[event.type];
            return (
              <li key={`${event.type}-${event.at}-${i}`} className="flex items-center gap-3 py-2.5">
                <div className="relative shrink-0">
                  {renderAvatar(event.user)}
                  <span
                    className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-base-200 text-[8px]"
                    style={{ backgroundColor: kind.color, color: "#fff" }}
                  >
                    {kind.icon}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">
                    <span className="font-semibold">{event.user?.username || "A deleted user"}</span>{" "}
                    <span className="text-base-content/70">{verb}</span>
                  </p>
                  <p className="truncate text-xs text-base-content/50">{detail}</p>
                </div>
                <span className="shrink-0 text-xs text-base-content/40">{timeAgo(event.at)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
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
        <h1 className="font-erica text-4xl tracking-wide text-gold md:text-5xl">Dashboard</h1>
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

      {/* Performance */}
      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-erica text-2xl tracking-wide text-gold">Performance</h2>
          {renderRangeTabs()}
        </div>

        <div className={`transition-opacity ${perfLoading && analytics ? "opacity-60" : ""}`}>
          {renderKpis()}

          <div className="mt-4 rounded-3xl border border-base-content/10 bg-base-200 p-4 md:p-5">
            <div className="mb-3">
              <h3 className="text-sm font-bold">{activeMetric.label} per day</h3>
              <p className="text-xs text-base-content/50">
                Last {range} days{metric === "revenue" ? " · USD" : ""}
                {analytics?.timezone ? ` · days follow ${analytics.timezone.replace("_", " ")} time` : ""}
              </p>
            </div>
            <div ref={chartRef}>{renderChart()}</div>
            {analytics && renderDataTable()}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {renderTopBooks()}
            {renderTopChapters()}
          </div>
        </div>
      </section>

      {/* Readers & activity */}
      <section className="mt-10">
        <h2 className="mb-1 font-erica text-2xl tracking-wide text-gold">Readers &amp; activity</h2>
        <p className="mb-4 text-sm text-base-content/60">Readers who opened a chapter in each window.</p>

        <div className="grid grid-cols-3 gap-3">
          {readerTiles.map((tile) => (
            <div key={tile.label} className="rounded-3xl border border-base-content/10 bg-base-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-base-content/60">{tile.label}</p>
              {tile.value === undefined ? (
                <div className="skeleton mt-3 h-9 w-16" />
              ) : (
                <p className="mt-3 text-3xl font-extrabold">{fmtInt(tile.value)}</p>
              )}
            </div>
          ))}
        </div>

        <div className="mt-4">{renderFeed()}</div>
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