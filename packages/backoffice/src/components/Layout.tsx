import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CreditCard,
  Users,
  Swords,
  Trophy,
  ShoppingBag,
  Package,
  Target,
  Gift,
  LogOut,
} from 'lucide-react';

/**
 * The game name shown in the header. In a real deployment this
 * would come from the loaded GameConfig; here we read from env
 * or fall back to a sensible default.
 */
const GAME_NAME =
  import.meta.env.VITE_GAME_NAME ?? 'Card Game Admin';

/**
 * Sidebar navigation items. Conditional entries are toggled
 * via the VITE_ENABLED_FEATURES env var (comma-separated list).
 */
interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  /** If set, only show when this feature flag is present */
  feature?: string;
}

const enabledFeatures = (
  import.meta.env.VITE_ENABLED_FEATURES ?? ''
)
  .split(',')
  .map((f: string) => f.trim().toLowerCase())
  .filter(Boolean);

const isFeatureEnabled = (flag?: string) =>
  !flag || enabledFeatures.includes(flag);

const navItems: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { to: '/cards', label: 'Cards', icon: <CreditCard size={18} /> },
  { to: '/users', label: 'Users', icon: <Users size={18} /> },
  { to: '/matches', label: 'Matches', icon: <Swords size={18} /> },
  {
    to: '/tournaments',
    label: 'Tournaments',
    icon: <Trophy size={18} />,
    feature: 'tournaments',
  },
  {
    to: '/marketplace',
    label: 'Marketplace',
    icon: <ShoppingBag size={18} />,
    feature: 'marketplace',
  },
  {
    to: '/packs',
    label: 'Packs',
    icon: <Package size={18} />,
    feature: 'packs',
  },
  {
    to: '/achievements',
    label: 'Achievements',
    icon: <Target size={18} />,
    feature: 'achievements',
  },
  {
    to: '/daily-rewards',
    label: 'Daily Rewards',
    icon: <Gift size={18} />,
    feature: 'dailyRewards',
  },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-indigo-50 text-indigo-700'
      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
  }`;

/**
 * App shell layout with sidebar navigation, top header, and a
 * scrollable main content area rendered via <Outlet />.
 */
const Layout: React.FC = () => {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    navigate('/login');
  };

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* ─── Sidebar ─── */}
      <aside className="flex w-60 flex-col border-r border-gray-200 bg-white">
        {/* Brand */}
        <div className="flex h-14 items-center border-b border-gray-200 px-4">
          <span className="text-lg font-bold text-indigo-700">
            {GAME_NAME}
          </span>
        </div>

        {/* Nav links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems
            .filter((item) => isFeatureEnabled(item.feature))
            .map((item) => (
              <NavLink key={item.to} to={item.to} end className={linkClass}>
                {item.icon}
                {item.label}
              </NavLink>
            ))}
        </nav>

        {/* Logout */}
        <div className="border-t border-gray-200 px-3 py-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {/* ─── Main ─── */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-14 items-center border-b border-gray-200 bg-white px-6">
          <h1 className="text-sm font-medium text-gray-500">
            Admin Dashboard
          </h1>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
