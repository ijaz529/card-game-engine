import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CreditCard,
  Users,
  Swords,
  TrendingUp,
  Loader2,
} from 'lucide-react';
import { getStats, DashboardStats } from '../services/api';

// ─── Stat card component ───

interface StatCardProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  subtitle?: string;
  color: string;
}

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  subtitle,
  color,
}) => (
  <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
        {subtitle && (
          <p className="mt-1 text-xs text-gray-400">{subtitle}</p>
        )}
      </div>
      <div
        className={`flex h-10 w-10 items-center justify-center rounded-full ${color}`}
      >
        {icon}
      </div>
    </div>
  </div>
);

// ─── Breakdown list ───

interface BreakdownProps {
  title: string;
  data: Record<string, number>;
}

const Breakdown: React.FC<BreakdownProps> = ({ title, data }) => {
  const entries = Object.entries(data);
  if (entries.length === 0) return null;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
      <h3 className="mb-3 text-sm font-semibold text-gray-700">{title}</h3>
      <ul className="space-y-2">
        {entries.map(([key, count]) => (
          <li key={key} className="flex items-center justify-between text-sm">
            <span className="capitalize text-gray-600">
              {key.replace(/_/g, ' ')}
            </span>
            <span className="font-medium text-gray-900">{count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

// ─── Dashboard page ───

const DashboardPage: React.FC = () => {
  const {
    data: stats,
    isLoading,
    error,
  } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: getStats,
  });

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 size={32} className="animate-spin text-indigo-500" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="rounded-md bg-red-50 p-4 text-sm text-red-700">
        Failed to load dashboard stats.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-gray-900">Dashboard</h2>

      {/* ─── Top-level stat cards ─── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Cards"
          value={stats.cards.total}
          icon={<CreditCard size={20} className="text-indigo-600" />}
          color="bg-indigo-100"
        />
        <StatCard
          title="Total Users"
          value={stats.users.total}
          subtitle={`${stats.users.registered} registered / ${stats.users.guests} guests`}
          icon={<Users size={20} className="text-emerald-600" />}
          color="bg-emerald-100"
        />
        <StatCard
          title="Users Today"
          value={stats.users.today}
          icon={<TrendingUp size={20} className="text-amber-600" />}
          color="bg-amber-100"
        />
        <StatCard
          title="Total Matches"
          value={stats.matches.total}
          icon={<Swords size={20} className="text-rose-600" />}
          color="bg-rose-100"
        />
      </div>

      {/* ─── Breakdowns ─── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.keys(stats.cards.byCategory).length > 0 && (
          <Breakdown title="Cards by Category" data={stats.cards.byCategory} />
        )}

        {Object.entries(stats.cards.byMetadata).map(([field, counts]) => (
          <Breakdown
            key={field}
            title={`Cards by ${field}`}
            data={counts}
          />
        ))}

        <Breakdown title="Matches by Type" data={stats.matches.byType} />
        <Breakdown title="Matches by Status" data={stats.matches.byStatus} />
      </div>
    </div>
  );
};

export default DashboardPage;
