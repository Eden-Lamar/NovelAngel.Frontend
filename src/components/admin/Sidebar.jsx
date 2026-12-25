import { useState, useEffect } from "react";
import { NavLink } from "react-router-dom";
import { FaTrophy } from "react-icons/fa";
import { BsPerson, BsPeople } from "react-icons/bs";
import { MdOutlineSpaceDashboard, MdCancel, MdOutlineCreateNewFolder, MdLogout, MdEmail } from "react-icons/md";
import { PiBooksDuotone, PiCoins } from "react-icons/pi";
import { useAuth } from "../../context/AuthContext";

const LOGO_URL = "https://novel-angel.s3.sa-east-1.amazonaws.com/novelangelNewLogoCompressedNB.png";
const COLLAPSED_KEY = "admin-sidebar-collapsed";
const COLLAPSED_WIDTH = "4.5rem";

const NAV_ITEMS = [
  { to: "/admin", label: "Dashboard", icon: <MdOutlineSpaceDashboard />, end: true },
  { to: "/admin/create-book", label: "Create Book", icon: <MdOutlineCreateNewFolder /> },
  { to: "/admin/books", label: "Books", icon: <PiBooksDuotone /> },
  { to: "/admin/profile", label: "Profile", icon: <BsPerson /> },
  { to: "/admin/rewards", label: "Rewards & KPIs", icon: <FaTrophy /> },
  { to: "/admin/customers", label: "Customers", icon: <BsPeople /> },
  { to: "/admin/send-email", label: "Send Email", icon: <MdEmail /> },
  { to: "/admin/buy-coins", label: "Buy Coins", icon: <PiCoins />, hidden: true },
].filter((item) => !item.hidden);

// "Sidebar panel" icon: the chevron points the way the sidebar will move
const panelIcon = (collapsed) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path d="M9 4v16" />
    <path d={collapsed ? "M14 9l3 3-3 3" : "M17 9l-3 3 3 3"} />
  </svg>
);

// Saved choice, defaulting to collapsed when nothing is saved yet
// (storage can be unavailable, so always guard it)
const loadCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSED_KEY) !== "false";
  } catch {
    return true;
  }
};

function Sidebar({ openSidebarToggle, OpenSidebar }) {
  const { logout } = useAuth();
  const [collapsed, setCollapsed] = useState(loadCollapsed);

  // Remember the choice and publish the width, so the page layout can follow it
  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSED_KEY, String(collapsed));
    } catch {
      // storage unavailable: the choice just lasts for this visit
    }
    const root = document.documentElement;
    if (collapsed) root.style.setProperty("--admin-sidebar-w", COLLAPSED_WIDTH);
    else root.style.removeProperty("--admin-sidebar-w");
    return () => root.style.removeProperty("--admin-sidebar-w");
  }, [collapsed]);

  const handleLogout = () => {
    logout(); // clears auth, removes the token and redirects to /login
  };

  // The logo toggles the sidebar on desktop; on phones it does nothing
  const handleLogoClick = () => {
    if (window.matchMedia("(min-width: 993px)").matches) setCollapsed((v) => !v);
  };

  // On phones the sidebar is a drawer: close it after choosing a page
  const handleNavigate = () => {
    if (openSidebarToggle) OpenSidebar();
  };

  // Collapsing only applies above 992px (the breakpoint in admin.css); the phone drawer always shows labels
  const hideWhenCollapsed = collapsed ? "min-[993px]:hidden" : "";
  const centerWhenCollapsed = collapsed ? "min-[993px]:justify-center min-[993px]:px-0" : "";

  const linkClasses = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-4 py-3 text-base transition-colors ${centerWhenCollapsed} ${
      isActive ? "bg-gold/15 font-semibold text-gold" : "text-base-content/70 hover:bg-base-content/5 hover:text-gold"
    }`;

  return (
    <aside
      id="sidebar"
      className={`${openSidebarToggle ? "sidebar-responsive w-64 shadow-2xl" : ""} ${
        collapsed ? "min-[993px]:!w-[4.5rem]" : ""
      }`}
    >
      <div className="flex h-full flex-col">
        {/* Logo: centred, and kept (just smaller) when the sidebar is collapsed */}
        <div className="relative flex shrink-0 items-center justify-center px-3 py-4">
          <button
            type="button"
            onClick={handleLogoClick}
            className="rounded-xl max-[992px]:cursor-default"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <img
              src={LOGO_URL}
              alt="Novel Angel"
              className={`h-16 w-auto max-w-[10rem] object-contain ${
                collapsed ? "min-[993px]:h-12 min-[993px]:w-12" : ""
              }`}
            />
          </button>
          {/* Phone drawer close */}
          <button
            type="button"
            onClick={OpenSidebar}
            className="absolute right-3 top-4 text-2xl text-base-content/50 min-[993px]:hidden"
            aria-label="Close menu"
          >
            <MdCancel />
          </button>
        </div>

        {/* Links */}
        <nav className="flex-1 overflow-y-auto px-3" aria-label="Admin">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={linkClasses}
                  onClick={handleNavigate}
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                >
                  <span className="shrink-0 text-2xl">{item.icon}</span>
                  <span className={`truncate ${hideWhenCollapsed}`}>{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* Footer: Sign Out, with the collapse icon beside it (stacked above it when collapsed) */}
        <div
          className={`flex shrink-0 items-center gap-1 border-t border-base-content/10 p-3 ${
            collapsed ? "min-[993px]:flex-col-reverse" : ""
          }`}
        >
          <button
            type="button"
            onClick={handleLogout}
            className={`flex flex-1 items-center gap-3 rounded-xl px-4 py-3 text-base text-red-400 transition-colors hover:bg-red-500/15 hover:text-red-300 ${centerWhenCollapsed} ${
              collapsed ? "min-[993px]:w-full min-[993px]:flex-none" : ""
            }`}
            title={collapsed ? "Sign out" : undefined}
            aria-label="Sign out"
          >
            <MdLogout className="shrink-0 text-2xl" />
            <span className={hideWhenCollapsed}>Sign Out</span>
          </button>

          {/* Collapse / expand (desktop only) */}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl text-base-content/60 transition-colors hover:bg-base-content/5 hover:text-gold min-[993px]:flex"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={collapsed}
          >
            {panelIcon(collapsed)}
          </button>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;

Sidebar.propTypes = false;