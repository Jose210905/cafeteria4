const { app, BrowserWindow, Menu, ipcMain, dialog, shell, Tray } = require('electron');
const path = require('path');
const isDev = process.env.NODE_ENV === 'development';

// Importar módulos de base de datos
const { initializeDatabase, productQueries, saleQueries, cashRegisterQueries } = require('./db');

let mainWindow;
let tray = null;
let isQuitting = false;

// ===============================================
// CONFIGURACIÓN INICIAL
// ===============================================

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 768,
    title: "D'bloom Memories POS",
    icon: path.join(__dirname, '../build/icon.png'),
    backgroundColor: '#f5f5f5',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      devTools: isDev
    },
    show: false, // No mostrar hasta que esté lista
  });

  // Maximizar al iniciar
  mainWindow.maximize();

  // Mostrar cuando esté lista
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Cargar la aplicación
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Crear menú de aplicación
  createAppMenu();

  // Manejar cierre de ventana
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      
      // Preguntar si hay cambios sin guardar
      dialog.showMessageBox(mainWindow, {
        type: 'question',
        buttons: ['Cancelar', 'Cerrar'],
        defaultId: 1,
        title: 'Confirmar cierre',
        message: '¿Desea cerrar la aplicación?',
        detail: 'Asegúrese de haber guardado todos los cambios.'
      }).then(result => {
        if (result.response === 1) {
          isQuitting = true;
          app.quit();
        }
      });
    }
  });

  // Manejar links externos
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// ===============================================
// MENÚ DE APLICACIÓN
// ===============================================

function createAppMenu() {
  const template = [
    {
      label: 'Archivo',
      submenu: [
        {
          label: 'Nueva Orden',
          accelerator: 'CmdOrCtrl+N',
          click: () => {
            mainWindow.webContents.send('new-order');
          }
        },
        {
          label: 'Guardar',
          accelerator: 'CmdOrCtrl+S',
          click: () => {
            mainWindow.webContents.send('save-data');
          }
        },
        { type: 'separator' },
        {
          label: 'Exportar Datos',
          click: async () => {
            const result = await dialog.showSaveDialog(mainWindow, {
              title: 'Exportar datos',
              defaultPath: `dbloom-backup-${new Date().toISOString().split('T')[0]}.json`,
              filters: [
                { name: 'JSON', extensions: ['json'] }
              ]
            });

            if (!result.canceled) {
              mainWindow.webContents.send('export-data', result.filePath);
            }
          }
        },
        {
          label: 'Importar Datos',
          click: async () => {
            const result = await dialog.showOpenDialog(mainWindow, {
              title: 'Importar datos',
              filters: [
                { name: 'JSON', extensions: ['json'] }
              ],
              properties: ['openFile']
            });

            if (!result.canceled) {
              mainWindow.webContents.send('import-data', result.filePaths[0]);
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Cerrar Sesión',
          click: () => {
            mainWindow.webContents.send('logout');
          }
        },
        {
          label: 'Salir',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            isQuitting = true;
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Editar',
      submenu: [
        { role: 'undo', label: 'Deshacer' },
        { role: 'redo', label: 'Rehacer' },
        { type: 'separator' },
        { role: 'cut', label: 'Cortar' },
        { role: 'copy', label: 'Copiar' },
        { role: 'paste', label: 'Pegar' },
        { role: 'selectAll', label: 'Seleccionar todo' }
      ]
    },
    {
      label: 'Ver',
      submenu: [
        { role: 'reload', label: 'Recargar' },
        { role: 'forceReload', label: 'Forzar recarga' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Zoom normal' },
        { role: 'zoomIn', label: 'Acercar' },
        { role: 'zoomOut', label: 'Alejar' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Pantalla completa' },
        { type: 'separator' },
        {
          label: 'Herramientas de desarrollo',
          accelerator: 'F12',
          visible: isDev,
          click: () => {
            mainWindow.webContents.toggleDevTools();
          }
        }
      ]
    },
    {
      label: 'Ventana',
      submenu: [
        { role: 'minimize', label: 'Minimizar' },
        { role: 'zoom', label: 'Zoom' },
        { type: 'separator' },
        {
          label: 'Mesas',
          accelerator: 'CmdOrCtrl+1',
          click: () => {
            mainWindow.webContents.send('navigate-to', 'tables');
          }
        },
        {
          label: 'Productos',
          accelerator: 'CmdOrCtrl+2',
          click: () => {
            mainWindow.webContents.send('navigate-to', 'products');
          }
        },
        {
          label: 'Reportes',
          accelerator: 'CmdOrCtrl+3',
          click: () => {
            mainWindow.webContents.send('navigate-to', 'reports');
          }
        }
      ]
    },
    {
      label: 'Ayuda',
      submenu: [
        {
          label: 'Documentación',
          click: () => {
            shell.openExternal('https://github.com/tu-repo/dbloom-pos');
          }
        },
        {
          label: 'Reportar un problema',
          click: () => {
            shell.openExternal('https://github.com/tu-repo/dbloom-pos/issues');
          }
        },
        { type: 'separator' },
        {
          label: 'Acerca de',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: "Acerca de D'bloom Memories POS",
              message: "D'bloom Memories POS",
              detail: `Versión: 1.0.0\n\nSistema de Punto de Venta para D'bloom Memories\nCartago, Costa Rica\n\n© 2025 D'bloom Memories`,
              buttons: ['OK']
            });
          }
        },
        {
          label: 'Atajos de teclado',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Atajos de teclado',
              message: 'Atajos disponibles',
              detail: 
                'Ctrl+N - Nueva orden\n' +
                'Ctrl+S - Guardar\n' +
                'Ctrl+P - Imprimir\n' +
                'Ctrl+Q - Salir\n' +
                'F11 - Pantalla completa\n' +
                'Ctrl+1 - Ir a Mesas\n' +
                'Ctrl+2 - Ir a Productos\n' +
                'Ctrl+3 - Ir a Reportes\n' +
                'F12 - DevTools (desarrollo)',
              buttons: ['OK']
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// ===============================================
// SYSTEM TRAY (Icono en bandeja del sistema)
// ===============================================

function createTray() {
  const iconPath = path.join(__dirname, '../build/icon.png');
  
  tray = new Tray(iconPath);
  
  const contextMenu = Menu.buildFromTemplate([
    {
      label: "D'bloom Memories POS",
      enabled: false
    },
    { type: 'separator' },
    {
      label: 'Mostrar',
      click: () => {
        mainWindow.show();
      }
    },
    {
      label: 'Nueva Orden',
      click: () => {
        mainWindow.show();
        mainWindow.webContents.send('new-order');
      }
    },
    { type: 'separator' },
    {
      label: 'Salir',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setToolTip("D'bloom Memories POS");
  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    mainWindow.show();
  });
}

// ===============================================
// IPC HANDLERS - Comunicación con React
// ===============================================

function setupIpcHandlers() {
  // Imprimir comanda
  ipcMain.handle('print-comanda', async (event, data) => {
    try {
      const { tableId, items, notes, total, customerName } = data;
      
      // Aquí puedes implementar impresión real
      // Por ahora retornamos success
      console.log('Imprimiendo comanda:', data);
      
      return { success: true };
    } catch (error) {
      console.error('Error al imprimir comanda:', error);
      return { success: false, error: error.message };
    }
  });

  // Imprimir factura
  ipcMain.handle('print-factura', async (event, data) => {
    try {
      const { tableId, items, total, paymentMethod, customerName } = data;
      
      console.log('Imprimiendo factura:', data);
      
      return { success: true };
    } catch (error) {
      console.error('Error al imprimir factura:', error);
      return { success: false, error: error.message };
    }
  });

  // Base de datos - Productos
  ipcMain.handle('db-get-products', async () => {
    try {
      const products = productQueries.getAll.all();
      return { success: true, data: products };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('db-add-product', async (event, product) => {
    try {
      const result = productQueries.add.run(
        product.name,
        product.price,
        product.category
      );
      return { success: true, id: result.lastInsertRowid };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('db-update-product', async (event, { id, product }) => {
    try {
      productQueries.update.run(
        product.name,
        product.price,
        product.category,
        id
      );
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('db-delete-product', async (event, id) => {
    try {
      productQueries.delete.run(id);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // Base de datos - Ventas
  ipcMain.handle('db-add-sale', async (event, sale) => {
    try {
      const result = saleQueries.add.run(
        sale.total,
        sale.payment_method,
        JSON.stringify(sale.items)
      );
      return { success: true, id: result.lastInsertRowid };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('db-get-daily-sales', async (event, date) => {
    try {
      const sales = saleQueries.getByDate.all(date);
      return { success: true, data: sales };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('db-get-daily-summary', async (event, date) => {
    try {
      const summary = saleQueries.getDailySummary.all(date);
      return { success: true, data: summary };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // Diálogo de confirmación
  ipcMain.handle('show-confirm-dialog', async (event, { title, message, detail }) => {
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'question',
      buttons: ['Cancelar', 'Confirmar'],
      defaultId: 1,
      title: title || 'Confirmar',
      message: message || '¿Está seguro?',
      detail: detail || ''
    });
    
    return result.response === 1;
  });

  // Mostrar mensaje de éxito
  ipcMain.handle('show-success-message', async (event, { title, message }) => {
    await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: title || 'Éxito',
      message: message || 'Operación completada',
      buttons: ['OK']
    });
  });

  // Mostrar mensaje de error
  ipcMain.handle('show-error-message', async (event, { title, message }) => {
    await dialog.showMessageBox(mainWindow, {
      type: 'error',
      title: title || 'Error',
      message: message || 'Ha ocurrido un error',
      buttons: ['OK']
    });
  });
}

// ===============================================
// INICIALIZACIÓN DE LA APLICACIÓN
// ===============================================

app.whenReady().then(() => {
  // Inicializar base de datos
  try {
    initializeDatabase();
    console.log('✅ Base de datos inicializada');
  } catch (error) {
    console.error('❌ Error al inicializar base de datos:', error);
  }

  // Crear ventana principal
  createWindow();

  // Crear system tray
  createTray();

  // Configurar handlers IPC
  setupIpcHandlers();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// ===============================================
// EVENTOS DE LA APLICACIÓN
// ===============================================

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
});

// Prevenir múltiples instancias
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// Manejo de errores no capturados
process.on('uncaughtException', (error) => {
  console.error('Error no capturado:', error);
  
  dialog.showErrorBox(
    'Error inesperado',
    `Ha ocurrido un error inesperado:\n\n${error.message}\n\nLa aplicación se cerrará.`
  );
  
  app.quit();
});