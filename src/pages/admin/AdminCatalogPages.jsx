import { useMemo, useState } from 'react';
import { Eye, Plus, Search, Trash2, Upload } from 'lucide-react';
import {
  computeDiscountPercent,
  deleteCategory,
  deleteFilterGroup,
  deleteFilterOption,
  deleteProduct,
  deleteSubCategory,
  saveCategory,
  saveFilterGroup,
  saveFilterOption,
  saveProduct,
  saveSubCategory,
  slugify,
  uploadMediaFile,
} from '../../lib/dataService';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';

// ============================================================================
// 1. CATEGORIES MANAGEMENT
// ============================================================================
export function AdminCategoriesPage() {
  const { categories, subCategories, refreshCatalog } = useStore();
  const { staffProfile } = useAuth();
  const [form, setForm] = useState({ id: '', name: '', description: '', image_url: '', sort_order: 1, is_active: true });
  const [subName, setSubName] = useState('');
  const [subCatId, setSubCatId] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSaveCategory(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await saveCategory(
        {
          ...(form.id ? { id: form.id } : {}),
          name: form.name.trim(),
          description: form.description.trim(),
          image_url: form.image_url,
          sort_order: Number(form.sort_order || 0),
          is_active: form.is_active,
        },
        staffProfile?.email
      );
      setForm({ id: '', name: '', description: '', image_url: '', sort_order: categories.length + 1, is_active: true });
      await refreshCatalog();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddSub(e) {
    e.preventDefault();
    if (!subCatId || !subName.trim()) return;
    await saveSubCategory({ category_id: subCatId, name: subName.trim(), sort_order: 1, is_active: true }, staffProfile?.email);
    setSubName('');
    await refreshCatalog();
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '20px', alignItems: 'start' }}>
      <form onSubmit={handleSaveCategory} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{form.id ? 'Edit Category' : 'Add Category'}</h2>
        <input
          className="form-input"
          placeholder="Category Name *"
          value={form.name}
          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
          required
        />
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input
            type="number"
            className="form-input"
            style={{ width: '110px' }}
            placeholder="Order"
            value={form.sort_order}
            onChange={(e) => setForm((p) => ({ ...p, sort_order: e.target.value }))}
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.88rem' }}>
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))} />
            Active
          </label>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : form.id ? 'Update Category' : 'Add Category'}
          </button>
          {form.id && (
            <button type="button" className="btn btn-secondary" onClick={() => setForm({ id: '', name: '', description: '', image_url: '', sort_order: 1, is_active: true })}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <form onSubmit={handleAddSub} className="card" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <select className="form-input" style={{ flex: 1, minWidth: '150px' }} value={subCatId} onChange={(e) => setSubCatId(e.target.value)} required>
            <option value="">Select Category for Subcategory...</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input className="form-input" style={{ flex: 1, minWidth: '150px' }} placeholder="Subcategory Name" value={subName} onChange={(e) => setSubName(e.target.value)} required />
          <button type="submit" className="btn btn-primary"><Plus size={15} /> Add Sub</button>
        </form>

        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Subcategories</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => {
                const subs = subCategories.filter((s) => s.category_id === c.id);
                return (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Order: {c.sort_order}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {subs.map((s) => (
                          <span key={s.id} className="badge" style={{ background: '#f1f5f9', gap: '5px' }}>
                            {s.name}
                            <button
                              type="button"
                              style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--danger)' }}
                              onClick={async () => {
                                if (!window.confirm(`Delete subcategory "${s.name}"?`)) return;
                                await deleteSubCategory(s.id);
                                await refreshCatalog();
                              }}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td><span className={`badge ${c.is_active ? 'badge-green' : 'badge-amber'}`}>{c.is_active ? 'Active' : 'Hidden'}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button type="button" className="btn btn-secondary" style={{ padding: '5px 10px', fontSize: '0.8rem' }} onClick={() => setForm(c)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '5px 8px', color: 'var(--danger)' }}
                          onClick={async () => {
                            if (!window.confirm(`Delete category "${c.name}"?`)) return;
                            await deleteCategory(c.id, c.name, staffProfile?.email);
                            await refreshCatalog();
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 1B. SUB-CATEGORIES MANAGEMENT (Dedicated Tab)
// ============================================================================
export function AdminSubCategoriesPage() {
  const { categories, subCategories, refreshCatalog } = useStore();
  const [form, setForm] = useState({ id: '', category_id: '', name: '' });
  const [catFilter, setCatFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const filteredSubs = subCategories.filter((s) => !catFilter || String(s.category_id) === String(catFilter));

  async function handleSave(e) {
    e.preventDefault();
    if (!form.category_id || !form.name.trim()) return;
    setSaving(true);
    setErrorMsg('');
    try {
      await saveSubCategory({
        ...(form.id ? { id: form.id } : {}),
        category_id: form.category_id,
        name: form.name.trim(),
        slug: slugify(form.name.trim()),
      });
      setForm({ id: '', category_id: form.category_id, name: '' });
      await refreshCatalog();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save subcategory.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '20px', alignItems: 'start' }}>
      <form onSubmit={handleSave} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{form.id ? 'Edit Sub Category' : 'Add Sub Category'}</h2>
        {errorMsg && <div className="alert alert-error">{errorMsg}</div>}

        <select
          className="form-input"
          value={form.category_id}
          onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value }))}
          required
        >
          <option value="">Select Parent Category *</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          className="form-input"
          placeholder="Sub Category Name * (e.g. Piston)"
          value={form.name}
          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
          required
        />

        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : form.id ? 'Update Sub Category' : 'Add Sub Category'}
          </button>
          {form.id && (
            <button type="button" className="btn btn-secondary" onClick={() => setForm({ id: '', category_id: '', name: '' })}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className="card">
          <select className="form-input" style={{ maxWidth: '260px' }} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Sub Category</th>
                <th>Parent Category</th>
                <th>Slug</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSubs.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ color: 'var(--text-muted)' }}>No subcategories found.</td>
                </tr>
              ) : (
                filteredSubs.map((s) => {
                  const parent = categories.find((c) => String(c.id) === String(s.category_id));
                  return (
                    <tr key={s.id}>
                      <td><strong>{s.name}</strong></td>
                      <td><span className="badge" style={{ background: '#f1f5f9' }}>{parent?.name || `#${s.category_id}`}</span></td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{s.slug}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '5px 10px', fontSize: '0.8rem' }}
                            onClick={() => setForm({ id: s.id, category_id: s.category_id, name: s.name })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '5px 8px', color: 'var(--danger)' }}
                            onClick={async () => {
                              if (!window.confirm(`Delete subcategory "${s.name}"?`)) return;
                              await deleteSubCategory(s.id);
                              await refreshCatalog();
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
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
  );
}

// ============================================================================
// 2. PRODUCTS MANAGEMENT (with Multi-image upload, Preview, Pagination)
// ============================================================================
const EMPTY_PRODUCT = {
  name: '',
  brand: '',
  sku: '',
  category_id: '',
  sub_category_id: '',
  product_type: 'Performance',
  price: '',
  old_price: '',
  stock: 10,
  low_stock_threshold: 5,
  images: [],
  short_description: '',
  detailed_description: '',
  features_text: '',
  specs_text: '',
  material_build: '',
  compatible_brands_text: '',
  compatible_models_text: '',
  year_compatibility: '',
  installation_info: '',
  box_contents: '',
  warranty: '',
  gender: 'Unisex',
  riding_style: 'Street / ThaiLook',
  colour_design: 'Matte Black',
  is_featured: false,
  is_new_arrival: false,
  is_best_seller: false,
  is_visible: true,
};

export function AdminProductsPage() {
  const { products, categories, subCategories, refreshCatalog } = useStore();
  const { staffProfile } = useAuth();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [previewProd, setPreviewProd] = useState(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (catFilter && p.category_id !== catFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q);
      }
      return true;
    });
  }, [products, catFilter, search]);

  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  function openEdit(p) {
    setEditing({
      ...EMPTY_PRODUCT,
      ...p,
      features_text: (p.features || []).join('\n'),
      specs_text: (p.specifications || []).map((s) => `${s.label}: ${s.value}`).join('\n'),
      compatible_brands_text: (p.compatible_brands || []).join(', '),
      compatible_models_text: (p.compatible_models || []).join(', '),
    });
  }

  async function handleMultiUpload(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const urls = await Promise.all(files.map((f) => uploadMediaFile(f, 'products')));
    setEditing((p) => ({ ...p, images: [...(p.images || []), ...urls] }));
  }

  function buildPayload(formState) {
    const features = formState.features_text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const specifications = formState.specs_text
      .split('\n')
      .map((line) => {
        const [label, ...rest] = line.split(':');
        return label && rest.length ? { label: label.trim(), value: rest.join(':').trim() } : null;
      })
      .filter(Boolean);
    const compatible_brands = formState.compatible_brands_text
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const compatible_models = formState.compatible_models_text
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const { features_text, specs_text, compatible_brands_text, compatible_models_text, ...rest } = formState;
    return { ...rest, features, specifications, compatible_brands, compatible_models };
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProduct(buildPayload(editing), staffProfile?.email);
      setEditing(null);
      await refreshCatalog();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '10px', flex: 1, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', minWidth: '210px', flex: 1, maxWidth: '300px' }}>
            <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              className="form-input"
              style={{ paddingLeft: '32px' }}
              placeholder="Search name, SKU, brand..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className="form-input"
            style={{ width: 'auto' }}
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All 6 Categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <button type="button" className="btn btn-primary" onClick={() => setEditing({ ...EMPTY_PRODUCT, category_id: categories[0]?.id || '' })}>
          <Plus size={16} /> Add Product
        </button>
      </div>

      <div className="card table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Price / Discount</th>
              <th>Stock</th>
              <th>Flags</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paged.map((p) => {
              const cat = categories.find((c) => c.id === p.category_id);
              const disc = computeDiscountPercent(p.price, p.old_price);
              return (
                <tr key={p.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <img src={p.images?.[0] || ''} alt={p.name} style={{ width: '44px', height: '44px', borderRadius: '6px', background: '#14161a', objectFit: 'cover' }} />
                      <div>
                        <strong>{p.name}</strong>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{p.brand} · {p.sku}</div>
                      </div>
                    </div>
                  </td>
                  <td>{cat?.name || '—'}</td>
                  <td>
                    <strong>RM {Number(p.price).toFixed(2)}</strong>
                    {disc > 0 && <span className="badge" style={{ marginLeft: '6px', background: 'var(--teal)', color: '#fff' }}>-{disc}%</span>}
                  </td>
                  <td>
                    <span className={`badge ${p.stock <= 0 ? 'badge-red' : p.stock <= (p.low_stock_threshold ?? 5) ? 'badge-amber' : 'badge-green'}`}>
                      {p.stock}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {p.is_featured && <span className="badge badge-red">Featured</span>}
                      {p.is_new_arrival && <span className="badge badge-green">New</span>}
                      {!p.is_visible && <span className="badge badge-amber">Hidden</span>}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button type="button" className="btn btn-secondary" style={{ padding: '5px 8px' }} title="Preview" onClick={() => setPreviewProd(p)}>
                        <Eye size={14} />
                      </button>
                      <button type="button" className="btn btn-secondary" style={{ padding: '5px 10px', fontSize: '0.8rem' }} onClick={() => openEdit(p)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '5px 8px', color: 'var(--danger)' }}
                        onClick={async () => {
                          if (!window.confirm(`Delete product "${p.name}"?`)) return;
                          await deleteProduct(p.id, p.name, staffProfile?.email);
                          await refreshCatalog();
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '14px' }}>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" className={`btn ${page === n ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setPage(n)}>
                {n}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Product Modal */}
      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '640px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800 }}>{editing.id ? 'Edit Product' : 'Add New Product'}</h2>
              <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px' }} onClick={() => setEditing(null)}>×</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div className="form-group">
                <label className="form-label">Product Name *</label>
                <input className="form-input" placeholder="e.g. Yamaha Y15ZR Center Stand" value={editing.name} onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Brand *</label>
                <input className="form-input" placeholder="e.g. Yamaha / UMA Racing" value={editing.brand} onChange={(e) => setEditing((p) => ({ ...p, brand: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">SKU *</label>
                <input className="form-input" placeholder="e.g. Y15-CS-001" value={editing.sku} onChange={(e) => setEditing((p) => ({ ...p, sku: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Category *</label>
                <select className="form-input" value={editing.category_id} onChange={(e) => setEditing((p) => ({ ...p, category_id: e.target.value, sub_category_id: '' }))} required>
                  <option value="">Select Category *</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Subcategory</label>
                <select className="form-input" value={editing.sub_category_id || ''} onChange={(e) => setEditing((p) => ({ ...p, sub_category_id: e.target.value }))}>
                  <option value="">Subcategory (Optional)</option>
                  {subCategories.filter((s) => String(s.category_id) === String(editing.category_id)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Price (RM) *</label>
                <input type="number" step="0.01" className="form-input" placeholder="0.00" value={editing.price} onChange={(e) => setEditing((p) => ({ ...p, price: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Stock Qty *</label>
                <input type="number" className="form-input" placeholder="10" value={editing.stock} onChange={(e) => setEditing((p) => ({ ...p, stock: e.target.value }))} required />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea rows={3} className="form-input" placeholder="Product description..." value={editing.detailed_description} onChange={(e) => setEditing((p) => ({ ...p, detailed_description: e.target.value }))} />
            </div>

            <div>
              <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                <Upload size={15} /> Upload Product Images (Multiple)
                <input type="file" accept="image/*" multiple hidden onChange={handleMultiUpload} />
              </label>
              {editing.images?.length > 0 && (
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                  {editing.images.map((img, i) => (
                    <div key={i} style={{ position: 'relative' }}>
                      <img src={img} alt="" style={{ width: '58px', height: '58px', objectFit: 'cover', borderRadius: '6px', background: '#14161a' }} />
                      <button
                        type="button"
                        onClick={() => setEditing((p) => ({ ...p, images: p.images.filter((_, idx) => idx !== i) }))}
                        style={{ position: 'absolute', top: '-6px', right: '-6px', background: 'var(--danger)', color: '#fff', border: 'none', borderRadius: '999px', width: '18px', height: '18px', cursor: 'pointer', fontSize: '12px' }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Preview Modal */}
      {previewProd && (
        <div className="modal-backdrop" onClick={() => setPreviewProd(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
            <h3 style={{ fontWeight: 800, marginBottom: '8px' }}>{previewProd.name}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '10px' }}>{previewProd.brand} · {previewProd.sku}</p>
            <p style={{ fontWeight: 800, fontSize: '1.2rem', marginBottom: '10px' }}>RM {Number(previewProd.price || 0).toFixed(2)}</p>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>{previewProd.detailed_description || previewProd.short_description}</p>
            <button type="button" className="btn btn-primary" onClick={() => setPreviewProd(null)}>Close Preview</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. FILTER OPTIONS MANAGEMENT (Integrated with /api/admin/filters)
// ============================================================================
export function AdminFiltersPage() {
  const { filters, filterOptions, refreshCatalog } = useStore();
  const [newFilterName, setNewFilterName] = useState('');
  const [selectedFilterId, setSelectedFilterId] = useState('');
  const [value, setValue] = useState('');
  const [apiError, setApiError] = useState('');

  const activeFilterId = selectedFilterId || filters[0]?.id || '';

  async function handleAddFilterGroup(e) {
    e.preventDefault();
    if (!newFilterName.trim()) return;
    setApiError('');
    try {
      await saveFilterGroup(newFilterName.trim());
      setNewFilterName('');
      await refreshCatalog();
    } catch (err) {
      setApiError(err.message);
    }
  }

  async function handleAddOption(e) {
    e.preventDefault();
    if (!activeFilterId || !value.trim()) return;
    setApiError('');
    try {
      await saveFilterOption({
        filter_id: activeFilterId,
        value: value.trim(),
        slug: slugify(value.trim()),
      });
      setValue('');
      await refreshCatalog();
    } catch (err) {
      setApiError(err.message);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {apiError && <div className="alert alert-error">{apiError}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
        <form onSubmit={handleAddFilterGroup} className="card" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <input
            className="form-input"
            style={{ flex: 1, minWidth: '180px' }}
            placeholder="New Filter Group (e.g. Brand)..."
            value={newFilterName}
            onChange={(e) => setNewFilterName(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-secondary">
            <Plus size={15} /> Add Filter
          </button>
        </form>

        <form onSubmit={handleAddOption} className="card" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <select
            className="form-input"
            style={{ width: 'auto' }}
            value={activeFilterId}
            onChange={(e) => setSelectedFilterId(e.target.value)}
            required
          >
            <option value="">Select Filter Group...</option>
            {filters.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <input
            className="form-input"
            style={{ flex: 1, minWidth: '160px' }}
            placeholder="New option (e.g. Honda)..."
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary" disabled={!activeFilterId}>
            <Plus size={15} /> Add Option
          </button>
        </form>
      </div>

      {filters.length > 0 && (
        <div className="card" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <strong style={{ fontSize: '0.85rem', marginRight: '6px' }}>Filter Groups:</strong>
          {filters.map((f) => (
            <span key={f.id} className="badge" style={{ background: '#f1f5f9', gap: '6px' }}>
              {f.name}
              <button
                type="button"
                style={{ border: 'none', background: 'none', color: 'var(--danger)', cursor: 'pointer', fontWeight: 700 }}
                onClick={async () => {
                  if (!window.confirm(`Delete filter group "${f.name}"?`)) return;
                  await deleteFilterGroup(f.id);
                  await refreshCatalog();
                }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="card table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Filter Group</th>
              <th>Option Value</th>
              <th>Slug</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filterOptions.map((fo) => (
              <tr key={fo.id}>
                <td><span className="badge" style={{ background: '#f1f5f9' }}>{fo.filter_name || fo.filter_type}</span></td>
                <td><strong>{fo.value}</strong></td>
                <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>{fo.slug}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '5px 8px', color: 'var(--danger)' }}
                    onClick={async () => {
                      if (!window.confirm(`Delete filter option "${fo.value}"?`)) return;
                      await deleteFilterOption(fo.id);
                      await refreshCatalog();
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
