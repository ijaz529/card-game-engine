import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import {
  Pencil,
  Trash2,
  Eye,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { getUsers, updateUser, deleteUser, PaginatedResponse } from '../services/api';
import Pagination from '../components/Pagination';
import ConfirmModal from '../components/ConfirmModal';

const PAGE_SIZE = 20;

const UserSchema = Yup.object({
  username: Yup.string().required('Required'),
  email: Yup.string().email('Invalid email'),
});

// ─── User detail modal ───

interface UserDetailProps {
  user: Record<string, any>;
  onClose: () => void;
}

const UserDetail: React.FC<UserDetailProps> = ({ user, onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center">
    <div className="absolute inset-0 bg-black/50" onClick={onClose} />
    <div className="relative z-10 w-full max-w-md max-h-[85vh] overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">{user.username}</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <X size={18} />
        </button>
      </div>

      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-gray-500">ID</dt>
          <dd className="font-mono text-xs text-gray-900">{user.id}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-gray-500">Email</dt>
          <dd className="text-gray-900">{user.email ?? '-'}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-gray-500">Type</dt>
          <dd className="text-gray-900">{user.isGuest ? 'Guest' : 'Registered'}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-gray-500">Level</dt>
          <dd className="font-medium text-gray-900">{user.level ?? '-'}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-gray-500">Joined</dt>
          <dd className="text-gray-900">
            {user.joinedAt ? new Date(user.joinedAt).toLocaleDateString() : '-'}
          </dd>
        </div>
      </dl>

      {/* Stats block */}
      {user.stats && (
        <div className="mt-4 rounded-md bg-gray-50 p-4">
          <h4 className="mb-2 text-sm font-semibold text-gray-700">Match Stats</h4>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <span className="text-gray-500">Total Matches</span>
              <p className="font-medium text-gray-900">{user.stats.totalMatches}</p>
            </div>
            <div>
              <span className="text-gray-500">Wins</span>
              <p className="font-medium text-gray-900">{user.stats.wins}</p>
            </div>
            <div>
              <span className="text-gray-500">Losses</span>
              <p className="font-medium text-gray-900">{user.stats.losses}</p>
            </div>
            <div>
              <span className="text-gray-500">Draws</span>
              <p className="font-medium text-gray-900">{user.stats.draws}</p>
            </div>
            <div>
              <span className="text-gray-500">Win Rate</span>
              <p className="font-medium text-gray-900">
                {(user.stats.winRate * 100).toFixed(1)}%
              </p>
            </div>
            <div>
              <span className="text-gray-500">Best Streak</span>
              <p className="font-medium text-gray-900">{user.stats.bestStreak}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  </div>
);

// ─── User edit modal ───

interface UserEditProps {
  user: Record<string, any>;
  onSubmit: (values: Record<string, any>) => Promise<void>;
  onClose: () => void;
}

const UserEdit: React.FC<UserEditProps> = ({ user, onSubmit, onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center">
    <div className="absolute inset-0 bg-black/50" onClick={onClose} />
    <div className="relative z-10 w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">Edit User</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <X size={18} />
        </button>
      </div>

      <Formik
        initialValues={{
          username: user.username ?? '',
          email: user.email ?? '',
        }}
        validationSchema={UserSchema}
        onSubmit={async (values, { setSubmitting }) => {
          await onSubmit(values);
          setSubmitting(false);
        }}
      >
        {({ isSubmitting }) => (
          <Form className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Username</label>
              <Field
                name="username"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              <ErrorMessage name="username" component="p" className="mt-1 text-xs text-red-600" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Email</label>
              <Field
                name="email"
                type="email"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              <ErrorMessage name="email" component="p" className="mt-1 text-xs text-red-600" />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : 'Save'}
              </button>
            </div>
          </Form>
        )}
      </Formik>
    </div>
  </div>
);

// ─── Main page ───

const UsersPage: React.FC = () => {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'' | 'registered' | 'guest'>('');

  const [viewUser, setViewUser] = useState<Record<string, any> | null>(null);
  const [editTarget, setEditTarget] = useState<Record<string, any> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, any> | null>(null);

  const { data, isLoading } = useQuery<PaginatedResponse<any>>({
    queryKey: ['users', page, search, typeFilter],
    queryFn: () =>
      getUsers({
        page,
        pageSize: PAGE_SIZE,
        search: search || undefined,
        type: typeFilter || undefined,
      }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, ...rest }: any) => updateUser(id, rest),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setEditTarget(null);
    },
  });

  const deleteMut = useMutation({
    mutationFn: deleteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setDeleteTarget(null);
    },
  });

  const users = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-gray-900">Users</h2>

      {/* ─── Filters ─── */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search users..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value as '' | 'registered' | 'guest');
            setPage(1);
          }}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="">All Types</option>
          <option value="registered">Registered</option>
          <option value="guest">Guest</option>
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
                <th className="px-4 py-3 text-left font-medium text-gray-500">Username</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Email</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Level</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Matches</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Wins</th>
                <th className="px-4 py-3 text-right font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map((user: any) => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{user.username}</td>
                  <td className="px-4 py-3 text-gray-600">{user.email ?? '-'}</td>
                  <td className="px-4 py-3 text-gray-600">{user.level ?? '-'}</td>
                  <td className="px-4 py-3 text-gray-600">{user.stats?.totalMatches ?? '-'}</td>
                  <td className="px-4 py-3 text-gray-600">{user.stats?.wins ?? '-'}</td>
                  <td className="flex items-center justify-end gap-2 px-4 py-3">
                    <button
                      onClick={() => setViewUser(user)}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-indigo-600"
                      title="View"
                    >
                      <Eye size={16} />
                    </button>
                    <button
                      onClick={() => setEditTarget(user)}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-indigo-600"
                      title="Edit"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(user)}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-red-600"
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                    No users found.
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

      {/* ─── Modals ─── */}

      {viewUser && <UserDetail user={viewUser} onClose={() => setViewUser(null)} />}

      {editTarget && (
        <UserEdit
          user={editTarget}
          onSubmit={async (values) => {
            await updateMut.mutateAsync({ id: editTarget.id, ...values });
          }}
          onClose={() => setEditTarget(null)}
        />
      )}

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete User"
        message={`Are you sure you want to delete user "${deleteTarget?.username}"? This action cannot be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default UsersPage;
