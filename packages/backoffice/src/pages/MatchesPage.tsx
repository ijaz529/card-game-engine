import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, Loader2, X } from 'lucide-react';
import { getMatches, getMatch, PaginatedResponse } from '../services/api';
import Pagination from '../components/Pagination';

const PAGE_SIZE = 20;

// ─── Status badge ───

const statusColors: Record<string, string> = {
  created: 'bg-blue-100 text-blue-700',
  dealing: 'bg-yellow-100 text-yellow-700',
  in_progress: 'bg-emerald-100 text-emerald-700',
  completed: 'bg-gray-100 text-gray-700',
  forfeited: 'bg-red-100 text-red-700',
  abandoned: 'bg-orange-100 text-orange-700',
};

const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span
    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
      statusColors[status] ?? 'bg-gray-100 text-gray-700'
    }`}
  >
    {status.replace(/_/g, ' ')}
  </span>
);

// ─── Match detail modal ───

interface MatchDetailProps {
  matchId: string;
  onClose: () => void;
}

const MatchDetail: React.FC<MatchDetailProps> = ({ matchId, onClose }) => {
  const { data: match, isLoading } = useQuery({
    queryKey: ['match', matchId],
    queryFn: () => getMatch(matchId),
    enabled: !!matchId,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Match Detail</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={18} />
          </button>
        </div>

        {isLoading ? (
          <div className="flex h-32 items-center justify-center">
            <Loader2 size={24} className="animate-spin text-indigo-500" />
          </div>
        ) : match ? (
          <div className="space-y-4">
            {/* Summary */}
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-gray-500">Match ID</dt>
                <dd className="font-mono text-xs text-gray-900">{match.id}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Type</dt>
                <dd className="capitalize text-gray-900">{match.type}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Format</dt>
                <dd className="capitalize text-gray-900">{match.formatKey}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Status</dt>
                <dd><StatusBadge status={match.status} /></dd>
              </div>
              <div>
                <dt className="text-gray-500">Players</dt>
                <dd className="text-gray-900">
                  {(match.playerIds ?? []).join(', ')}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Winner</dt>
                <dd className="font-medium text-gray-900">
                  {match.winnerId ?? 'Draw / N/A'}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Deck Size</dt>
                <dd className="text-gray-900">{match.deckSize}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Date</dt>
                <dd className="text-gray-900">
                  {match.startedAt
                    ? new Date(match.startedAt).toLocaleString()
                    : '-'}
                </dd>
              </div>
            </dl>

            {/* Rounds breakdown */}
            {match.rounds && match.rounds.length > 0 && (
              <div>
                <h4 className="mb-2 text-sm font-semibold text-gray-700">
                  Rounds ({match.rounds.length})
                </h4>
                <div className="overflow-x-auto rounded-md border border-gray-200">
                  <table className="min-w-full divide-y divide-gray-200 text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium text-gray-500">#</th>
                        <th className="px-3 py-2 text-left font-medium text-gray-500">Stat</th>
                        <th className="px-3 py-2 text-left font-medium text-gray-500">Caller</th>
                        <th className="px-3 py-2 text-left font-medium text-gray-500">Winner</th>
                        <th className="px-3 py-2 text-left font-medium text-gray-500">Clash</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {match.rounds.map((round: any) => (
                        <tr key={round.roundNumber} className="hover:bg-gray-50">
                          <td className="px-3 py-2 text-gray-900">{round.roundNumber}</td>
                          <td className="px-3 py-2 capitalize text-gray-600">
                            {round.statCalled?.replace(/_/g, ' ')}
                          </td>
                          <td className="px-3 py-2 font-mono text-xs text-gray-600">
                            {round.callerId}
                          </td>
                          <td className="px-3 py-2 font-mono text-xs text-gray-600">
                            {round.winnerId ?? '-'}
                          </td>
                          <td className="px-3 py-2 text-gray-600">
                            {round.isClash ? 'Yes' : 'No'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-gray-500">Match not found.</p>
        )}
      </div>
    </div>
  );
};

// ─── Main page ───

const MatchesPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [viewMatchId, setViewMatchId] = useState<string | null>(null);

  const { data, isLoading } = useQuery<PaginatedResponse<any>>({
    queryKey: ['matches', page, typeFilter, statusFilter],
    queryFn: () =>
      getMatches({
        page,
        pageSize: PAGE_SIZE,
        type: typeFilter || undefined,
        status: statusFilter || undefined,
      }),
  });

  const matches = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-900">Matches</h2>

      {/* ─── Filters ─── */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="">All Types</option>
          <option value="online">Online</option>
          <option value="cpu">CPU</option>
          <option value="friend">Friend</option>
          <option value="local">Local</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="">All Statuses</option>
          <option value="created">Created</option>
          <option value="dealing">Dealing</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="forfeited">Forfeited</option>
          <option value="abandoned">Abandoned</option>
        </select>
      </div>

      {/* ─── Table ─── */}
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 size={28} className="animate-spin text-indigo-500" />
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Type</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Format</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Status</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Players</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Winner</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Date</th>
                <th className="px-4 py-3 text-right font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {matches.map((m: any) => (
                <tr key={m.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 capitalize text-gray-900">{m.type}</td>
                  <td className="px-4 py-3 capitalize text-gray-600">{m.formatKey}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={m.status} />
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {(m.playerIds ?? []).length} players
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">
                    {m.winnerId ?? '-'}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {m.startedAt
                      ? new Date(m.startedAt).toLocaleDateString()
                      : '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setViewMatchId(m.id)}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-indigo-600"
                      title="View Detail"
                    >
                      <Eye size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {matches.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                    No matches found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex justify-center">
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      </div>

      {/* Detail modal */}
      {viewMatchId && (
        <MatchDetail
          matchId={viewMatchId}
          onClose={() => setViewMatchId(null)}
        />
      )}
    </div>
  );
};

export default MatchesPage;
