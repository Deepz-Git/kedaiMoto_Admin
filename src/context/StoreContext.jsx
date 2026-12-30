import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchAllStoreData } from '../lib/dataService';
import { INITIAL_SITE_CONTENT } from '../lib/seedData';
import { useAuth } from './AuthContext';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [categories, setCategories] = useState([]);
  const [subCategories, setSubCategories] = useState([]);
  const [filters, setFilters] = useState([]);
  const [filterOptions, setFilterOptions] = useState([]);
  const [products, setProducts] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [siteContent, setSiteContent] = useState(INITIAL_SITE_CONTENT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAllStoreData();
      setCategories(data.categories);
      setSubCategories(data.sub_categories);
      setFilters(data.filters || []);
      setFilterOptions(data.filter_options);
      setProducts(data.products);
      setPromotions(data.promotions);
      setSiteContent(data.site_content || INITIAL_SITE_CONTENT);
    } catch (err) {
      setError(err.message || 'Failed to load Admin API data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog, isAuthenticated]);

  return (
    <StoreContext.Provider
      value={{
        categories,
        subCategories,
        filters,
        filterOptions,
        products,
        promotions,
        siteContent,
        loading,
        error,
        refreshCatalog,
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
