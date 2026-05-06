import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import { Plus, Pencil, Trash2, Eye, Loader2, Search, X } from 'lucide-react';
import {
  getCards,
  createCard,
  updateCard,
  deleteCard,
  PaginatedResponse,
} from '../services/api';
import Pagination from '../components/Pagination';
import ConfirmModal from '../components/ConfirmModal';

const PAGE_SIZE = 20;

// ─── Card form validation ───

const CardSchema = Yup.object({
  cardId: Yup.string().required('Required'),
  name: Yup.string().required('Required'),
  imageUrl: Yup.string().url('Must be a valid URL').required('Required'),
  starRating: Yup.number().min(1).max(5).required('Required'),
  category: Yup.string(),
});

// ─── Card form modal ───

interface CardFormProps {
  initialValues: Record<string, any>;
  isEdit: boolean;
  onSubmit: (values: Record<string, any>) => Promise<void>;
  onClose: () => void;
}

const CardForm: React.FC<CardFormProps> = ({
  initialValues,
  isEdit,
  onSubmit,
  onClose,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center">
    <div className="absolute inset-0 bg-black/50" onClick={onClose} />
    <div className="relative z-10 w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">
          {isEdit ? 'Edit Card' : 'Create Card'}
        </h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <X size={18} />
        </button>
      </div>

      <Formik
        initialValues={initialValues}
        validationSchema={CardSchema}
        onSubmit={async (values, { setSubmitting }) => {
          await onSubmit(values);
          setSubmitting(false);
        }}
      >
        {({ isSubmitting }) => (
          <Form className="space-y-4">
            {/* Card ID */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Card ID
              </label>
              <Field
                name="cardId"
                disabled={isEdit}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-100"
              />
              <ErrorMessage name="cardId" component="p" className="mt-1 text-xs text-red-600" />
            </div>

            {/* Name */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Name
              </label>
              <Field
                name="name"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              <ErrorMessage name="name" component="p" className="mt-1 text-xs text-red-600" />
            </div>

            {/* Nickname */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Nickname
              </label>
              <Field
                name="nickname"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
            </div>

            {/* Image URL */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Image URL
              </label>
              <Field
                name="imageUrl"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              <ErrorMessage name="imageUrl" component="p" className="mt-1 text-xs text-red-600" />
            </div>

            {/* Star Rating */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Star Rating
              </label>
              <Field
                name="starRating"
                type="number"
                min={1}
                max={5}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              <ErrorMessage name="starRating" component="p" className="mt-1 text-xs text-red-600" />
            </div>

            {/* Category */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Category
              </label>
              <Field
                name="category"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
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

// ─── Card detail modal ───

interface CardDetailProps {
  card: Record<string, any>;
  onClose: () => void;
}

const CardDetail: React.FC<CardDetailProps> = ({ card, onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center">
    <div className="absolute inset-0 bg-black/50" onClick={onClose} />
    <div className="relative z-10 w-full max-w-md max-h-[85vh] overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">{card.name}</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <X size={18} />
        </button>
      </div>

      {card.imageUrl && (
        <img
          src={card.imageUrl}
          alt={card.name}
          className="mb-4 h-48 w-full rounded-md object-cover"
        />
      )}

      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-gray-500">Card ID</dt>
          <dd className="font-medium text-gray-900">{card.cardId}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-gray-500">Star Rating</dt>
          <dd className="font-medium text-gray-900">{'★'.repeat(card.starRating)}</dd>
        </div>
        {card.category && (
          <div className="flex justify-between">
            <dt className="text-gray-500">Category</dt>
            <dd className="font-medium capitalize text-gray-900">{card.category}</dd>
          </div>
        )}
        {card.nickname && (
          <div className="flex justify-between">
            <dt className="text-gray-500">Nickname</dt>
            <dd className="font-medium text-gray-900">{card.nickname}</dd>
          </div>
        )}
      </dl>

      {/* Stats */}
      {card.stats && Object.keys(card.stats).length > 0 && (
        <div className="mt-4">
          <h4 className="mb-2 text-sm font-semibold text-gray-700">Stats</h4>
          <dl className="space-y-1 text-sm">
            {Object.entries(card.stats).map(([key, val]) => (
              <div key={key} className="flex justify-between">
                <dt className="capitalize text-gray-500">{key.replace(/_/g, ' ')}</dt>
                <dd className="font-medium text-gray-900">{String(val)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {/* Metadata */}
      {card.metadata && Object.keys(card.metadata).length > 0 && (
        <div className="mt-4">
          <h4 className="mb-2 text-sm font-semibold text-gray-700">Metadata</h4>
          <dl className="space-y-1 text-sm">
            {Object.entries(card.metadata).map(([key, val]) => (
              <div key={key} className="flex justify-between">
                <dt className="capitalize text-gray-500">{key.replace(/_/g, ' ')}</dt>
                <dd className="font-medium text-gray-900">{String(val)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  </div>
);

// ─── Main page ───

const CardsPage: React.FC = () => {
  const queryClient = useQueryClient();

  // Filters & pagination state
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [metadataFilter, setMetadataFilter] = useState<Record<string, string>>({});

  // Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editCard, setEditCard] = useState<Record<string, any> | null>(null);
  const [viewCard, setViewCard] = useState<Record<string, any> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, any> | null>(null);

  // Query
  const { data, isLoading } = useQuery<PaginatedResponse<any>>({
    queryKey: ['cards', page, search, categoryFilter, metadataFilter],
    queryFn: () =>
      getCards({
        page,
        pageSize: PAGE_SIZE,
        search: search || undefined,
        category: categoryFilter || undefined,
        ...Object.fromEntries(
          Object.entries(metadataFilter).filter(([, v]) => v),
        ),
      }),
  });

  // Mutations
  const createMut = useMutation({
    mutationFn: createCard,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      setFormOpen(false);
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, ...rest }: any) => updateCard(id, rest),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      setEditCard(null);
    },
  });

  const deleteMut = useMutation({
    mutationFn: deleteCard,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      setDeleteTarget(null);
    },
  });

  const cards = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;

  // Gather unique metadata keys for filter dropdowns (from first page of results)
  const metadataKeys = cards.length > 0 && cards[0].metadata
    ? Object.keys(cards[0].metadata)
    : [];

  const emptyFormValues = {
    cardId: '',
    name: '',
    nickname: '',
    imageUrl: '',
    starRating: 3,
    category: '',
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-gray-900">Cards</h2>
        <button
          onClick={() => setFormOpen(true)}
          className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus size={16} /> New Card
        </button>
      </div>

      {/* ─── Filters ─── */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search cards..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <input
          type="text"
          placeholder="Category filter"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />

        {metadataKeys.slice(0, 3).map((key) => (
          <input
            key={key}
            type="text"
            placeholder={`${key}`}
            value={metadataFilter[key] ?? ''}
            onChange={(e) => {
              setMetadataFilter((prev) => ({ ...prev, [key]: e.target.value }));
              setPage(1);
            }}
            className="rounded-md border border-gray-300 px-3 py-2 text-sm capitalize focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        ))}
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
                <th className="px-4 py-3 text-left font-medium text-gray-500">Name</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Rating</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Category</th>
                {metadataKeys.slice(0, 3).map((key) => (
                  <th key={key} className="px-4 py-3 text-left font-medium capitalize text-gray-500">
                    {key}
                  </th>
                ))}
                <th className="px-4 py-3 text-right font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {cards.map((card: any) => (
                <tr key={card.cardId} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{card.name}</td>
                  <td className="px-4 py-3 text-amber-500">
                    {'★'.repeat(card.starRating)}
                  </td>
                  <td className="px-4 py-3 capitalize text-gray-600">
                    {card.category ?? '-'}
                  </td>
                  {metadataKeys.slice(0, 3).map((key) => (
                    <td key={key} className="px-4 py-3 text-gray-600">
                      {card.metadata?.[key] != null ? String(card.metadata[key]) : '-'}
                    </td>
                  ))}
                  <td className="flex items-center justify-end gap-2 px-4 py-3">
                    <button
                      onClick={() => setViewCard(card)}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-indigo-600"
                      title="View"
                    >
                      <Eye size={16} />
                    </button>
                    <button
                      onClick={() => setEditCard(card)}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-indigo-600"
                      title="Edit"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(card)}
                      className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-red-600"
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {cards.length === 0 && (
                <tr>
                  <td colSpan={4 + metadataKeys.slice(0, 3).length} className="px-4 py-8 text-center text-gray-400">
                    No cards found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      <div className="flex justify-center">
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      </div>

      {/* ─── Modals ─── */}

      {formOpen && (
        <CardForm
          initialValues={emptyFormValues}
          isEdit={false}
          onSubmit={async (values) => {
            await createMut.mutateAsync(values);
          }}
          onClose={() => setFormOpen(false)}
        />
      )}

      {editCard && (
        <CardForm
          initialValues={{
            cardId: editCard.cardId,
            name: editCard.name,
            nickname: editCard.nickname ?? '',
            imageUrl: editCard.imageUrl,
            starRating: editCard.starRating,
            category: editCard.category ?? '',
          }}
          isEdit
          onSubmit={async (values) => {
            await updateMut.mutateAsync({ id: editCard.cardId, ...values });
          }}
          onClose={() => setEditCard(null)}
        />
      )}

      {viewCard && <CardDetail card={viewCard} onClose={() => setViewCard(null)} />}

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete Card"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.cardId)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default CardsPage;
