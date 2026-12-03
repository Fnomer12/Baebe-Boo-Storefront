"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { ArrowDown, ArrowUp, FolderTree, Plus } from "lucide-react";
import {
  AdminDataTable,
  AdminEmptyState,
  AdminErrorState,
  AdminModal,
  type AdminTableColumn,
} from "@/components/admin/AdminWorkspacePrimitives";
import { HintedField } from "@/components/admin/AdminHint";
import { categorySlug } from "@/domain/catalog/categories";

type Category = {
  id: string;
  name: string;
  slug: string;
  emoji: string;
  skuPrefix: string;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
};

type CategoryForm = { name: string };

async function send(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message || "That didn't save. Try again.");
  return payload;
}

export default function CategoryManagement() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<Category | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<CategoryForm>({ name: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const payload = await send("/api/admin/categories", "GET");
      setCategories((payload?.categories || []) as Category[]);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Categories could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const openCreate = () => {
    setForm({ name: "" });
    setFormError("");
    setEditing(null);
    setCreating(true);
  };

  const openEdit = (category: Category) => {
    setForm({ name: category.name });
    setFormError("");
    setCreating(false);
    setEditing(category);
  };

  const closeEditor = () => {
    setCreating(false);
    setEditing(null);
    setFormError("");
  };

  const save = async () => {
    const name = form.name.trim();
    if (!name) {
      setFormError("Give the category a name.");
      return;
    }
    if (
      editing &&
      editing.productCount > 0 &&
      name !== editing.name &&
      !window.confirm(`Rename ${editing.name} to ${name}? Its ${editing.productCount} products move with it, and its shop page address changes.`)
    ) {
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      if (editing) await send(`/api/admin/categories/${editing.id}`, "PATCH", { name });
      else await send("/api/admin/categories", "POST", { name });
      await load();
      setNotice(editing ? `${name} saved.` : `${name} added. You can pick it when you add or edit a product.`);
      closeEditor();
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : "The category could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const act = async (category: Category, body: Record<string, unknown> | null, message: string) => {
    setBusyId(category.id);
    setError("");
    setNotice("");
    try {
      if (body) await send(`/api/admin/categories/${category.id}`, "PATCH", body);
      else await send(`/api/admin/categories/${category.id}`, "DELETE");
      await load();
      if (message) setNotice(message);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "That didn't save. Try again.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = (category: Category) => {
    if (!window.confirm(`Delete ${category.name}? This can't be undone.`)) return;
    void act(category, null, `${category.name} deleted.`);
  };

  const columns: AdminTableColumn<Category>[] = [
    {
      key: "order",
      header: <span className="sr-only">Order</span>,
      cell: (row) => {
        const index = categories.findIndex((category) => category.id === row.id);
        return (
          <div className="flex flex-col gap-1">
            <button
              type="button"
              aria-label={`Move ${row.name} up`}
              disabled={index === 0 || busyId !== null}
              onClick={() => void act(row, { move: "up" }, "")}
              className="grid h-7 w-7 place-items-center rounded-lg border border-black/10 bg-white disabled:opacity-30"
            >
              <ArrowUp size={15} />
            </button>
            <button
              type="button"
              aria-label={`Move ${row.name} down`}
              disabled={index === categories.length - 1 || busyId !== null}
              onClick={() => void act(row, { move: "down" }, "")}
              className="grid h-7 w-7 place-items-center rounded-lg border border-black/10 bg-white disabled:opacity-30"
            >
              <ArrowDown size={15} />
            </button>
          </div>
        );
      },
    },
    {
      key: "name",
      header: "Category",
      cell: (row) => (
        <div className="min-w-0">
          <strong className="block truncate">{row.name}</strong>
          <a href={`/category/${row.slug}`} target="_blank" rel="noreferrer" className="text-xs text-[var(--color-ink-soft)] underline">
            /category/{row.slug}
          </a>
        </div>
      ),
    },
    { key: "products", header: "Products", cell: (row) => row.productCount },
    { key: "code", header: "Code starts", cell: (row) => <code>{row.skuPrefix}-</code> },
    {
      key: "status",
      header: "In the shop",
      cell: (row) => (
        <span className={`admin-badge ${row.isActive ? "bg-emerald-100 text-emerald-800" : "bg-black/[0.06] text-black/45"}`}>
          {row.isActive ? "Showing" : "Hidden"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      cell: (row) => (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => openEdit(row)} className="admin-button admin-button-secondary">
            Edit
          </button>
          <button
            type="button"
            disabled={busyId === row.id}
            onClick={() =>
              void act(
                row,
                { isActive: !row.isActive },
                row.isActive ? `${row.name} is hidden from the shop menus and the product form.` : `${row.name} is showing again.`,
              )
            }
            className="admin-button admin-button-ghost disabled:opacity-50"
          >
            {busyId === row.id ? "Saving…" : row.isActive ? "Hide" : "Show"}
          </button>
          {row.productCount === 0 && (
            <button
              type="button"
              disabled={busyId === row.id}
              onClick={() => remove(row)}
              className="admin-button admin-button-ghost text-red-700 disabled:opacity-50"
            >
              Delete
            </button>
          )}
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-3xl bg-black/5" />
        <div className="h-[26rem] animate-pulse rounded-3xl bg-black/5" />
      </div>
    );
  }

  if (error && categories.length === 0) {
    return <AdminErrorState description={error} onRetry={() => void load()} />;
  }

  const showing = categories.filter((category) => category.isActive).length;

  return (
    <div className="space-y-4">
      <header className="admin-header">
        <div>
          <h1>Categories</h1>
          <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
            The shelves of your shop. {showing} showing, in the order below.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="admin-button">
          <Plus size={16} />
          Add category
        </button>
      </header>

      {notice && <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">{notice}</p>}
      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
          {error}
        </p>
      )}

      {categories.length === 0 ? (
        <AdminEmptyState
          icon={<FolderTree size={24} />}
          title="No categories yet"
          description="Add a category so products have somewhere to live in the shop."
          action={
            <button type="button" onClick={openCreate} className="admin-button">
              <Plus size={15} />
              Add category
            </button>
          }
        />
      ) : (
        <AdminDataTable rows={categories} columns={columns} rowKey={(row) => row.id} caption="Product categories" />
      )}

      <AdminModal open={creating || Boolean(editing)} onClose={closeEditor} subtitle="Categories" title={editing ? "Edit category" : "Add category"}>
        <CategoryEditor form={form} setForm={setForm} editing={editing} />
        {formError && (
          <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-900">
            {formError}
          </p>
        )}
        <div className="flex gap-2 pt-4">
          <button type="button" onClick={() => void save()} disabled={saving} className="admin-button flex-1 disabled:opacity-50">
            {saving ? "Saving…" : editing ? "Save changes" : "Add category"}
          </button>
          <button type="button" onClick={closeEditor} className="admin-button admin-button-secondary">
            Cancel
          </button>
        </div>
      </AdminModal>
    </div>
  );
}

function CategoryEditor({
  form,
  setForm,
  editing,
}: {
  form: CategoryForm;
  setForm: (form: CategoryForm) => void;
  editing: Category | null;
}) {
  const nameId = useId();
  const slug = categorySlug(form.name);
  return (
    <div className="space-y-4">
      <HintedField
        label="Category name"
        htmlFor={nameId}
        hint="What shoppers see in the shop filter and on the home page, like “Baby Bath”. The home page tile uses the newest product photo from this category."
      >
        <input
          id={nameId}
          className="admin-input"
          value={form.name}
          maxLength={60}
          placeholder="e.g. Baby Bath"
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
      </HintedField>
      {slug && (
        <p className="text-xs text-[var(--color-ink-soft)]">
          Shop page: /category/{slug}
          {editing && editing.slug !== slug ? " (the old address stops working)" : ""}
        </p>
      )}
      {editing && (
        <p className="rounded-xl bg-[var(--color-cream)] px-3 py-2 text-xs leading-5">
          Product codes for {editing.name} start with <strong>{editing.skuPrefix}-</strong>. That stays the same if you rename it.
        </p>
      )}
    </div>
  );
}
