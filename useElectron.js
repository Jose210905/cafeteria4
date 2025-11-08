import { useEffect, useState } from 'react';

/**
 * Hook para verificar si estamos en Electron
 */
export const useIsElectron = () => {
  return typeof window !== 'undefined' && window.electronAPI !== undefined;
};

/**
 * Hook principal para usar Electron APIs
 */
export const useElectron = () => {
  const isElectron = useIsElectron();

  return {
    isElectron,
    api: isElectron ? window.electronAPI : null,
    database: isElectron ? window.database : null,
    system: isElectron ? window.systemInfo : null,
  };
};

/**
 * Hook para imprimir comandas
 */
export const usePrintComanda = () => {
  const { isElectron, api } = useElectron();

  const printComanda = async (data) => {
    if (!isElectron) {
      // Fallback: abrir ventana de impresión del navegador
      console.log('Imprimiendo comanda (modo web):', data);
      window.print();
      return { success: true };
    }

    try {
      const result = await api.printComanda(data);
      return result;
    } catch (error) {
      console.error('Error al imprimir comanda:', error);
      return { success: false, error: error.message };
    }
  };

  return { printComanda, isElectron };
};

/**
 * Hook para imprimir facturas
 */
export const usePrintFactura = () => {
  const { isElectron, api } = useElectron();

  const printFactura = async (data) => {
    if (!isElectron) {
      // Fallback: abrir ventana de impresión del navegador
      console.log('Imprimiendo factura (modo web):', data);
      window.print();
      return { success: true };
    }

    try {
      const result = await api.printFactura(data);
      return result;
    } catch (error) {
      console.error('Error al imprimir factura:', error);
      return { success: false, error: error.message };
    }
  };

  return { printFactura, isElectron };
};

/**
 * Hook para gestionar productos con la base de datos
 */
export const useProductsDB = () => {
  const { isElectron, database } = useElectron();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadProducts = async () => {
    if (!isElectron) {
      // Fallback: usar localStorage
      const saved = localStorage.getItem('dbloom_products');
      setProducts(saved ? JSON.parse(saved) : []);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await database.getProducts();
      if (result.success) {
        setProducts(result.data);
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const addProduct = async (product) => {
    if (!isElectron) {
      // Fallback: usar localStorage
      const newProduct = { ...product, id: Date.now(), active: true };
      const updated = [...products, newProduct];
      setProducts(updated);
      localStorage.setItem('dbloom_products', JSON.stringify(updated));
      return { success: true, id: newProduct.id };
    }

    try {
      const result = await database.addProduct(product);
      if (result.success) {
        await loadProducts();
      }
      return result;
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const updateProduct = async (id, product) => {
    if (!isElectron) {
      // Fallback: usar localStorage
      const updated = products.map(p => p.id === id ? { ...p, ...product } : p);
      setProducts(updated);
      localStorage.setItem('dbloom_products', JSON.stringify(updated));
      return { success: true };
    }

    try {
      const result = await database.updateProduct(id, product);
      if (result.success) {
        await loadProducts();
      }
      return result;
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const deleteProduct = async (id) => {
    if (!isElectron) {
      // Fallback: usar localStorage
      const updated = products.map(p => p.id === id ? { ...p, active: false } : p);
      setProducts(updated);
      localStorage.setItem('dbloom_products', JSON.stringify(updated));
      return { success: true };
    }

    try {
      const result = await database.deleteProduct(id);
      if (result.success) {
        await loadProducts();
      }
      return result;
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  useEffect(() => {
    loadProducts();
  }, [isElectron]);

  return {
    products,
    loading,
    error,
    addProduct,
    updateProduct,
    deleteProduct,
    reload: loadProducts,
    isElectron
  };
};

/**
 * Hook para gestionar ventas con la base de datos
 */
export const useSalesDB = () => {
  const { isElectron, database } = useElectron();

  const addSale = async (sale) => {
    if (!isElectron) {
      // Fallback: usar localStorage
      const sales = JSON.parse(localStorage.getItem('dbloom_daily_sales') || '[]');
      const newSale = {
        ...sale,
        id: Date.now(),
        created_at: new Date().toISOString()
      };
      sales.push(newSale);
      localStorage.setItem('dbloom_daily_sales', JSON.stringify(sales));
      return { success: true, id: newSale.id };
    }

    try {
      const result = await database.addSale(sale);
      return result;
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const getDailySales = async (date) => {
    if (!isElectron) {
      // Fallback: usar localStorage
      const sales = JSON.parse(localStorage.getItem('dbloom_daily_sales') || '[]');
      const dateStr = date || new Date().toISOString().split('T')[0];
      const filtered = sales.filter(s => 
        s.created_at && s.created_at.startsWith(dateStr)
      );
      return { success: true, data: filtered };
    }

    try {
      const result = await database.getDailySales(date || new Date().toISOString().split('T')[0]);
      return result;
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const getDailySummary = async (date) => {
    if (!isElectron) {
      // Fallback: calcular desde localStorage
      const salesResult = await getDailySales(date);
      if (!salesResult.success) return salesResult;

      const summary = salesResult.data.reduce((acc, sale) => {
        const method = sale.payment_method || 'Efectivo';
        if (!acc[method]) {
          acc[method] = { count: 0, total: 0 };
        }
        acc[method].count++;
        acc[method].total += sale.total || 0;
        return acc;
      }, {});

      return { success: true, data: Object.entries(summary).map(([method, data]) => ({
        payment_method: method,
        ...data
      }))};
    }

    try {
      const result = await database.getDailySummary(date || new Date().toISOString().split('T')[0]);
      return result;
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  return {
    addSale,
    getDailySales,
    getDailySummary,
    isElectron
  };
};

/**
 * Hook para diálogos nativos
 */
export const useDialogs = () => {
  const { isElectron, api } = useElectron();

  const showConfirm = async (options) => {
    if (!isElectron) {
      // Fallback: usar confirm del navegador
      return window.confirm(options.message || '¿Está seguro?');
    }

    try {
      return await api.showConfirmDialog(options);
    } catch (err) {
      console.error('Error showing confirm dialog:', err);
      return false;
    }
  };

  const showSuccess = async (options) => {
    if (!isElectron) {
      // Fallback: usar alert del navegador
      alert(options.message || 'Operación exitosa');
      return;
    }

    try {
      await api.showSuccessMessage(options);
    } catch (err) {
      console.error('Error showing success message:', err);
    }
  };

  const showError = async (options) => {
    if (!isElectron) {
      // Fallback: usar alert del navegador
      alert(options.message || 'Ha ocurrido un error');
      return;
    }

    try {
      await api.showErrorMessage(options);
    } catch (err) {
      console.error('Error showing error message:', err);
    }
  };

  return {
    showConfirm,
    showSuccess,
    showError,
    isElectron
  };
};

/**
 * Hook para escuchar eventos de Electron
 */
export const useElectronEvents = (callbacks) => {
  const { isElectron, api } = useElectron();

  useEffect(() => {
    if (!isElectron || !api) return;

    // Registrar callbacks
    if (callbacks.onNavigateTo) {
      api.onNavigateTo(callbacks.onNavigateTo);
    }
    if (callbacks.onNewOrder) {
      api.onNewOrder(callbacks.onNewOrder);
    }
    if (callbacks.onSaveData) {
      api.onSaveData(callbacks.onSaveData);
    }
    if (callbacks.onLogout) {
      api.onLogout(callbacks.onLogout);
    }
    if (callbacks.onExportData) {
      api.onExportData(callbacks.onExportData);
    }
    if (callbacks.onImportData) {
      api.onImportData(callbacks.onImportData);
    }

    // Cleanup no necesario para ipcRenderer.on en este caso
    // ya que Electron maneja la limpieza automáticamente
  }, [isElectron, api]);
};

export default useElectron;