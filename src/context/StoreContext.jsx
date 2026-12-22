import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchAllStoreData } from '../lib/dataService';
import { INITIAL_SITE_CONTENT } from '../lib/seedData';

const StoreContext = createContext(null);

const CART_KEY = 'tl88_cart_v1';
const WISHLIST_KEY = 'tl88_wishlist_v1';
const COMPARE_KEY = 'tl88_compare_v1';
const RECENT_KEY = 'tl88_recent_v1';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }) {
  const [categories, setCategories] = useState([]);
  const [subCategories, setSubCategories] = useState([]);
  const [filterOptions, setFilterOptions] = useState([]);
  const [products, setProducts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [siteContent, setSiteContent] = useState(INITIAL_SITE_CONTENT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [cart, setCart] = useState(() => readJson(CART_KEY, []));
  const [wishlist, setWishlist] = useState(() => readJson(WISHLIST_KEY, []));
  const [compareIds, setCompareIds] = useState(() => readJson(COMPARE_KEY, []));
  const [recentIds, setRecentIds] = useState(() => readJson(RECENT_KEY, []));

  const refreshCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAllStoreData();
      setCategories(data.categories);
      setSubCategories(data.sub_categories);
      setFilterOptions(data.filter_options);
      setProducts(data.products);
      setReviews(data.product_reviews);
      setPromotions(data.promotions);
      setSiteContent(data.site_content || INITIAL_SITE_CONTENT);
    } catch (err) {
      setError(err.message || 'Failed to load store data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    localStorage.setItem(COMPARE_KEY, JSON.stringify(compareIds));
  }, [compareIds]);

  useEffect(() => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds));
  }, [recentIds]);

  function addToCart(product, quantity = 1) {
    if (!product || product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product_id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product_id === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + quantity) }
            : i
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          brand: product.brand,
          sku: product.sku,
          slug: product.slug,
          price: Number(product.price),
          image: product.images?.[0] || '',
          stock: product.stock,
          quantity: Math.min(product.stock, quantity),
        },
      ];
    });
  }

  function updateCartQty(productId, quantity) {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.product_id === productId ? { ...i, quantity: Math.min(i.stock || 99, quantity) } : i
      )
    );
  }

  function removeFromCart(productId) {
    setCart((prev) => prev.filter((i) => i.product_id !== productId));
  }

  function clearCart() {
    setCart([]);
  }

  function toggleWishlist(productId) {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }

  function toggleCompare(productId) {
    setCompareIds((prev) => {
      if (prev.includes(productId)) return prev.filter((id) => id !== productId);
      if (prev.length >= 4) return [...prev.slice(1), productId];
      return [...prev, productId];
    });
  }

  function markRecentlyViewed(productId) {
    if (!productId) return;
    setRecentIds((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 8));
  }

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        categories,
        subCategories,
        filterOptions,
        products,
        reviews,
        promotions,
        siteContent,
        loading,
        error,
        refreshCatalog,
        cart,
        cartCount,
        cartSubtotal,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        wishlist,
        toggleWishlist,
        compareIds,
        toggleCompare,
        recentIds,
        markRecentlyViewed,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
