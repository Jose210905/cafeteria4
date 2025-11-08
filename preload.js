const { contextBridge, ipcRenderer } = require('electron');

// ===============================================
// EXPONER APIs SEGURAS A REACT
// ===============================================

contextBridge.exposeInMainWorld('electronAPI', {
  // ===== IMPRESIÓN =====
  printComanda: (data) => ipcRenderer.invoke('print-comanda', data),
  printFactura: (data) => ipcRenderer.invoke('print-factura', data),

  // ===== DIÁLOGOS =====
  showConfirmDialog: (options) => ipcRenderer.invoke('show-confirm-dialog', options),
  showSuccessMessage: (options) => ipcRenderer.invoke('show-success-message', options),
  showErrorMessage: (options) => ipcRenderer.invoke('show-error-message', options),

  // ===== NAVEGACIÓN =====
  onNavigateTo: (callback) => {
    ipcRenderer.on('navigate-to', (event, view) => callback(view));
  },
  
  onNewOrder: (callback) => {
    ipcRenderer.on('new-order', () => callback());
  },

  onSaveData: (callback) => {
    ipcRenderer.on('save-data', () => callback());
  },

  onLogout: (callback) => {
    ipcRenderer.on('logout', () => callback());
  },

  // ===== IMPORTAR/EXPORTAR =====
  onExportData: (callback) => {
    ipcRenderer.on('export-data', (event, filePath) => callback(filePath));
  },

  onImportData: (callback) => {
    ipcRenderer.on('import-data', (event, filePath) => callback(filePath));
  },
});

contextBridge.exposeInMainWorld('database', {
  // ===== PRODUCTOS =====
  getProducts: () => ipcRenderer.invoke('db-get-products'),
  addProduct: (product) => ipcRenderer.invoke('db-add-product', product),
  updateProduct: (id, product) => ipcRenderer.invoke('db-update-product', { id, product }),
  deleteProduct: (id) => ipcRenderer.invoke('db-delete-product', id),

  // ===== VENTAS =====
  addSale: (sale) => ipcRenderer.invoke('db-add-sale', sale),
  getDailySales: (date) => ipcRenderer.invoke('db-get-daily-sales', date),
  getDailySummary: (date) => ipcRenderer.invoke('db-get-daily-summary', date),
  getSalesByDateRange: (startDate, endDate) => 
    ipcRenderer.invoke('db-get-sales-range', { startDate, endDate }),

  // ===== UTILIDADES =====
  backupDatabase: () => ipcRenderer.invoke('db-backup'),
  restoreDatabase: (filePath) => ipcRenderer.invoke('db-restore', filePath),
});

// ===============================================
// INFORMACIÓN DEL SISTEMA
// ===============================================

contextBridge.exposeInMainWorld('systemInfo', {
  platform: process.platform,
  version: process.versions.electron,
  nodeVersion: process.versions.node,
  chromeVersion: process.versions.chrome,
});

// ===============================================
// EVENTOS DE CICLO DE VIDA
// ===============================================

// Notificar a React cuando la ventana está lista
window.addEventListener('DOMContentLoaded', () => {
  console.log('✅ Electron Preload cargado correctamente');
  console.log('✅ APIs disponibles:', Object.keys(window.electronAPI));
  console.log('✅ Database disponible:', Object.keys(window.database));
});