import { useState, useEffect, useMemo } from 'react'

function TakeOrderEnhanced({ tableId, onBack }) {
  const [table, setTable] = useState(null)
  const [cart, setCart] = useState([])
  const [notes, setNotes] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [showPrintModal, setShowPrintModal] = useState(false)
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  
  // Nuevos estados para funcionalidades mejoradas
  const [searchTerm, setSearchTerm] = useState('')
  const [showModifiersModal, setShowModifiersModal] = useState(false)
  const [selectedProductForModifiers, setSelectedProductForModifiers] = useState(null)
  const [productModifiers, setProductModifiers] = useState({})
  const [favoriteProducts, setFavoriteProducts] = useState([])
  const [showQuickPad, setShowQuickPad] = useState(false)
  const [customAmount, setCustomAmount] = useState('')

  // Modificadores predefinidos por categoría
  const modifiersByCategory = {
    'Bebidas': [
      { id: 'sin-azucar', name: 'Sin azúcar', price: 0 },
      { id: 'extra-shot', name: 'Extra shot', price: 500 },
      { id: 'leche-deslactosada', name: 'Leche deslactosada', price: 300 },
      { id: 'leche-almendra', name: 'Leche de almendra', price: 400 },
      { id: 'descafeinado', name: 'Descafeinado', price: 0 },
      { id: 'extra-caliente', name: 'Extra caliente', price: 0 },
      { id: 'con-hielo', name: 'Con hielo', price: 0 },
      { id: 'tamaño-grande', name: 'Tamaño grande', price: 500 }
    ],
    'Comidas': [
      { id: 'sin-cebolla', name: 'Sin cebolla', price: 0 },
      { id: 'sin-tomate', name: 'Sin tomate', price: 0 },
      { id: 'extra-queso', name: 'Extra queso', price: 400 },
      { id: 'sin-gluten', name: 'Sin gluten', price: 500 },
      { id: 'extra-aguacate', name: 'Extra aguacate', price: 600 },
      { id: 'sin-picante', name: 'Sin picante', price: 0 }
    ],
    'Postres': [
      { id: 'sin-azucar', name: 'Sin azúcar', price: 0 },
      { id: 'extra-crema', name: 'Extra crema', price: 300 },
      { id: 'sin-nueces', name: 'Sin nueces', price: 0 },
      { id: 'caliente', name: 'Calentar', price: 0 }
    ]
  }

  // Cargar productos y categorías
  useEffect(() => {
    const savedProducts = localStorage.getItem('dbloom_products')
    const savedCategories = localStorage.getItem('dbloom_categories')
    const savedFavorites = localStorage.getItem('dbloom_favorite_products')
    
    if (savedProducts) {
      const allProducts = JSON.parse(savedProducts)
      setProducts(allProducts.filter(p => p.active))
    }
    
    if (savedCategories) {
      setCategories(JSON.parse(savedCategories))
    }
    
    if (savedFavorites) {
      setFavoriteProducts(JSON.parse(savedFavorites))
    }
  }, [])

  // Cargar datos de la mesa
  useEffect(() => {
    const tables = JSON.parse(localStorage.getItem('dbloom_tables') || '[]')
    const currentTable = tables.find(t => t.id === tableId)
    
    if (currentTable) {
      setTable(currentTable)
      
      if ((currentTable.status === 'preparing' || 
           currentTable.status === 'served' || 
           currentTable.status === 'pending') && 
           currentTable.order && 
           currentTable.order.items) {
        setCart(currentTable.order.items)
        setNotes(currentTable.order.notes || '')
      }
    }
  }, [tableId])

  // Filtrar productos con búsqueda
  const filteredProducts = useMemo(() => {
    let filtered = products

    // Filtrar por categoría
    if (selectedCategory !== 'all' && selectedCategory !== 'favorites') {
      filtered = filtered.filter(p => p.category === selectedCategory)
    }

    // Filtrar por favoritos
    if (selectedCategory === 'favorites') {
      filtered = filtered.filter(p => favoriteProducts.includes(p.id))
    }

    // Filtrar por búsqueda
    if (searchTerm) {
      filtered = filtered.filter(p => 
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.description && p.description.toLowerCase().includes(searchTerm.toLowerCase()))
      )
    }

    return filtered
  }, [products, selectedCategory, searchTerm, favoriteProducts])

  // Calcular totales
  const getSubtotal = () => {
    return cart.reduce((total, item) => {
      const itemPrice = item.price || 0
      const modifiersPrice = (item.modifiers || []).reduce((sum, mod) => sum + mod.price, 0)
      return total + ((itemPrice + modifiersPrice) * (item.quantity || 1))
    }, 0)
  }

  const getIVA = () => Math.round(getSubtotal() * 0.13)
  const getTotal = () => getSubtotal() + getIVA()

  // Agregar producto al carrito
  const addToCart = (product) => {
    // Si el producto tiene modificadores disponibles, mostrar modal
    const availableModifiers = modifiersByCategory[product.category]
    if (availableModifiers && availableModifiers.length > 0) {
      setSelectedProductForModifiers(product)
      setProductModifiers({})
      setShowModifiersModal(true)
    } else {
      addProductToCart(product, [])
    }
  }

  // Agregar producto con modificadores
  const addProductToCart = (product, modifiers = []) => {
    const existingItemIndex = cart.findIndex(item => 
      item.id === product.id && 
      JSON.stringify(item.modifiers || []) === JSON.stringify(modifiers)
    )
    
    if (existingItemIndex !== -1) {
      // Si existe el mismo producto con los mismos modificadores, aumentar cantidad
      const updatedCart = [...cart]
      updatedCart[existingItemIndex].quantity += 1
      setCart(updatedCart)
    } else {
      // Agregar nuevo item
      const newItem = {
        id: product.id,
        name: product.name,
        price: product.price,
        category: product.category,
        quantity: 1,
        modifiers: modifiers
      }
      setCart([...cart, newItem])
    }

    // Actualizar productos favoritos (más vendidos)
    updateFavoriteProducts(product.id)
  }

  // Actualizar productos favoritos basado en frecuencia
  const updateFavoriteProducts = (productId) => {
    const salesHistory = JSON.parse(localStorage.getItem('dbloom_sales_history') || '{}')
    
    if (!salesHistory[productId]) {
      salesHistory[productId] = 0
    }
    salesHistory[productId]++
    
    localStorage.setItem('dbloom_sales_history', JSON.stringify(salesHistory))
    
    // Actualizar lista de favoritos (top 6 más vendidos)
    const topProducts = Object.entries(salesHistory)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 6)
      .map(([id]) => parseInt(id))
    
    setFavoriteProducts(topProducts)
    localStorage.setItem('dbloom_favorite_products', JSON.stringify(topProducts))
  }

  // Confirmar modificadores
  const confirmModifiers = () => {
    const selectedModifiers = Object.entries(productModifiers)
      .filter(([_, selected]) => selected)
      .map(modId => {
        const category = modifiersByCategory[selectedProductForModifiers.category]
        return category.find(m => m.id === modId)
      })
      .filter(Boolean)

    addProductToCart(selectedProductForModifiers, selectedModifiers)
    setShowModifiersModal(false)
    setSelectedProductForModifiers(null)
    setProductModifiers({})
  }

  // Actualizar cantidad
  const updateQuantity = (itemIndex, change) => {
    const updatedCart = [...cart]
    const newQuantity = (updatedCart[itemIndex].quantity || 1) + change
    
    if (newQuantity <= 0) {
      updatedCart.splice(itemIndex, 1)
    } else {
      updatedCart[itemIndex].quantity = newQuantity
    }
    
    setCart(updatedCart)
  }

  // Eliminar del carrito
  const removeFromCart = (itemIndex) => {
    const updatedCart = [...cart]
    updatedCart.splice(itemIndex, 1)
    setCart(updatedCart)
  }

  // Duplicar item
  const duplicateItem = (itemIndex) => {
    const itemToDuplicate = { ...cart[itemIndex] }
    setCart([...cart, itemToDuplicate])
  }

  // Limpiar orden
  const clearOrder = () => {
    if (confirm('¿Seguro que desea limpiar toda la orden?')) {
      setCart([])
      setNotes('')
    }
  }

  // Agregar producto personalizado
  const addCustomProduct = () => {
    if (!customAmount || parseFloat(customAmount) <= 0) {
      alert('Por favor ingrese un monto válido')
      return
    }

    const customProduct = {
      id: `custom-${Date.now()}`,
      name: 'Producto personalizado',
      price: parseFloat(customAmount),
      category: 'Otros',
      quantity: 1,
      modifiers: []
    }

    setCart([...cart, customProduct])
    setCustomAmount('')
    setShowQuickPad(false)
  }

  // Enviar a cocina
  const sendToKitchen = () => {
    if (cart.length === 0) {
      alert('No hay productos en la orden')
      return
    }

    const subtotal = getSubtotal()
    const iva = getIVA()
    const total = getTotal()

    // Actualizar mesa con la orden
    const tables = JSON.parse(localStorage.getItem('dbloom_tables') || '[]')
    const updatedTables = tables.map(t => {
      if (t.id === tableId) {
        return {
          ...t,
          status: 'preparing',
          order: {
            items: cart,
            notes: notes,
            time: new Date().toISOString(),
            subtotal: subtotal,
            iva: iva,
            total: total
          },
          amount: total
        }
      }
      return t
    })

    localStorage.setItem('dbloom_tables', JSON.stringify(updatedTables))
    
    // Guardar en historial de ventas
    const salesHistory = JSON.parse(localStorage.getItem('dbloom_daily_sales') || '[]')
    salesHistory.push({
      tableId,
      items: cart,
      total,
      timestamp: new Date().toISOString()
    })
    localStorage.setItem('dbloom_daily_sales', JSON.stringify(salesHistory))
    
    setShowPrintModal(true)
  }

  // Imprimir comanda
  const printComanda = () => {
    const printWindow = window.open('', '', 'width=400,height=600')
    const date = new Date().toLocaleString('es-CR')
    
    let itemsHtml = cart.map(item => {
      let modifiersText = ''
      if (item.modifiers && item.modifiers.length > 0) {
        modifiersText = `<div style="font-size: 10px; margin-left: 20px;">
          ${item.modifiers.map(m => `- ${m.name}`).join('<br>')}
        </div>`
      }
      return `
        <div class="item">
          <span>${item.quantity}x ${item.name}</span>
          <span>₡${((item.price + (item.modifiers || []).reduce((s, m) => s + m.price, 0)) * item.quantity).toLocaleString()}</span>
        </div>
        ${modifiersText}
      `
    }).join('')
    
    printWindow.document.write(`
      <html>
        <head>
          <title>Comanda Mesa ${table?.id}</title>
          <style>
            body { font-family: monospace; padding: 20px; }
            h2, h3 { text-align: center; margin: 10px 0; }
            .divider { border-bottom: 1px dashed #000; margin: 10px 0; }
            .item { display: flex; justify-content: space-between; margin: 5px 0; }
            .notes { margin-top: 20px; padding: 10px; border: 1px solid #000; }
            .total { font-weight: bold; margin-top: 20px; font-size: 18px; }
          </style>
        </head>
        <body>
          <h2>D'bloom Memories</h2>
          <h3>COMANDA DE COCINA</h3>
          <div class="divider"></div>
          <p><strong>Mesa:</strong> ${table?.id}</p>
          <p><strong>Cliente:</strong> ${table?.customerName || 'Sin nombre'}</p>
          <p><strong>Fecha:</strong> ${date}</p>
          <div class="divider"></div>
          <h3>PRODUCTOS</h3>
          ${itemsHtml}
          ${notes ? `
            <div class="notes">
              <strong>NOTAS:</strong><br>
              ${notes}
            </div>
          ` : ''}
          <div class="divider"></div>
          <div class="total">TOTAL: ₡${getTotal().toLocaleString()}</div>
        </body>
      </html>
    `)
    
    printWindow.document.close()
    printWindow.print()
    setShowPrintModal(false)
    onBack()
  }

  if (!table) {
    return <div>Cargando...</div>
  }

  const subtotal = getSubtotal()
  const iva = getIVA()
  const total = getTotal()

  return (
    <div className="take-order-enhanced">
      {/* Header */}
      <div className="order-header-bar">
        <button className="btn-back" onClick={onBack}>
          ← Volver
        </button>
        <h2>Mesa {table.id} - {table.customerName || 'Sin cliente'}</h2>
        <div className="order-info">
          <span className="order-status">
            {table.status === 'occupied' ? '🔴 Ocupada' :
             table.status === 'preparing' ? '🟡 Preparando' :
             table.status === 'served' ? '🟢 Servida' :
             table.status === 'pending' ? '💰 Por Pagar' : 
             '⚪ Disponible'}
          </span>
        </div>
      </div>

      <div className="order-content-enhanced">
        {/* Panel de Productos */}
        <div className="products-panel">
          {/* Barra de búsqueda */}
          <div className="search-bar">
            <input
              type="text"
              placeholder="🔍 Buscar producto..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input-order"
              autoFocus
            />
            <button 
              className="btn-custom-amount"
              onClick={() => setShowQuickPad(!showQuickPad)}
              title="Agregar monto personalizado"
            >
              ₡+
            </button>
          </div>

          {/* Quick Pad para monto personalizado */}
          {showQuickPad && (
            <div className="quick-pad">
              <input
                type="number"
                placeholder="Monto personalizado"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                className="custom-amount-input"
              />
              <button onClick={addCustomProduct} className="btn-add-custom">
                Agregar
              </button>
              <button onClick={() => setShowQuickPad(false)} className="btn-cancel-custom">
                Cancelar
              </button>
            </div>
          )}

          {/* Categorías */}
          <div className="category-tabs-enhanced">
            <button 
              className={`category-tab ${selectedCategory === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedCategory('all')}
            >
              🏠 Todos
            </button>
            <button 
              className={`category-tab ${selectedCategory === 'favorites' ? 'active' : ''} favorite-tab`}
              onClick={() => setSelectedCategory('favorites')}
            >
              ⭐ Favoritos
            </button>
            {categories.map(cat => (
              <button 
                key={cat}
                className={`category-tab ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat === 'Bebidas' ? '☕' : 
                 cat === 'Comidas' ? '🍽️' : 
                 cat === 'Postres' ? '🍰' : '📦'} {cat}
              </button>
            ))}
          </div>

          {/* Grid de productos */}
          <div className="products-grid-enhanced">
            {filteredProducts.length === 0 ? (
              <div className="no-products">
                <p>No se encontraron productos</p>
                {searchTerm && <p className="hint">Intente con otro término de búsqueda</p>}
              </div>
            ) : (
              filteredProducts.map(product => (
                <div 
                  key={product.id} 
                  className={`product-card-enhanced ${favoriteProducts.includes(product.id) ? 'is-favorite' : ''}`}
                  onClick={() => addToCart(product)}
                >
                  {favoriteProducts.includes(product.id) && (
                    <span className="favorite-badge">⭐</span>
                  )}
                  <div className="product-name">{product.name}</div>
                  {product.description && (
                    <div className="product-description">{product.description}</div>
                  )}
                  <div className="product-price">₡{product.price.toLocaleString()}</div>
                  {modifiersByCategory[product.category]?.length > 0 && (
                    <div className="has-modifiers">
                      <span className="modifier-indicator">+ opciones</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Panel del Carrito */}
        <div className="cart-panel">
          <div className="cart-header">
            <h3>🛒 Orden Actual</h3>
            <span className="cart-count">{cart.length} items</span>
          </div>
          
          <div className="cart-items-container">
            {cart.length === 0 ? (
              <div className="empty-cart">
                <div className="empty-icon">🛒</div>
                <p>Carrito vacío</p>
                <p className="hint">Seleccione productos del menú</p>
              </div>
            ) : (
              cart.map((item, index) => (
                <div key={`${item.id}-${index}`} className="cart-item-enhanced">
                  <div className="item-main">
                    <div className="item-details">
                      <div className="item-name">{item.name}</div>
                      {item.modifiers && item.modifiers.length > 0 && (
                        <div className="item-modifiers">
                          {item.modifiers.map((mod, i) => (
                            <span key={i} className="modifier-tag">
                              {mod.name} {mod.price > 0 && `+₡${mod.price}`}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="item-price-info">
                        ₡{(item.price + (item.modifiers || []).reduce((s, m) => s + m.price, 0)).toLocaleString()} c/u
                      </div>
                    </div>
                    <div className="item-controls">
                      <button 
                        className="qty-btn minus"
                        onClick={(e) => {
                          e.stopPropagation()
                          updateQuantity(index, -1)
                        }}
                      >
                        -
                      </button>
                      <span className="qty-display">{item.quantity || 1}</span>
                      <button 
                        className="qty-btn plus"
                        onClick={(e) => {
                          e.stopPropagation()
                          updateQuantity(index, 1)
                        }}
                      >
                        +
                      </button>
                      <button 
                        className="btn-duplicate"
                        onClick={(e) => {
                          e.stopPropagation()
                          duplicateItem(index)
                        }}
                        title="Duplicar item"
                      >
                        📋
                      </button>
                      <button 
                        className="btn-remove-item"
                        onClick={(e) => {
                          e.stopPropagation()
                          removeFromCart(index)
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                  <div className="item-subtotal">
                    Subtotal: ₡{((item.price + (item.modifiers || []).reduce((s, m) => s + m.price, 0)) * item.quantity).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Notas */}
          <div className="order-notes-section">
            <label>📝 Notas especiales:</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Sin cebolla, extra salsa, alergias..."
              rows="2"
              className="notes-textarea"
            />
          </div>

          {/* Resumen */}
          <div className="order-summary-enhanced">
            <div className="summary-row">
              <span>Subtotal:</span>
              <span>₡{subtotal.toLocaleString()}</span>
            </div>
            <div className="summary-row">
              <span>IVA (13%):</span>
              <span>₡{iva.toLocaleString()}</span>
            </div>
            <div className="summary-row total">
              <span>TOTAL:</span>
              <span>₡{total.toLocaleString()}</span>
            </div>
          </div>

          {/* Acciones */}
          <div className="cart-actions">
            <button 
              className="btn-clear"
              onClick={clearOrder}
              disabled={cart.length === 0}
            >
              🗑️ Limpiar
            </button>
            <button 
              className="btn-send"
              onClick={sendToKitchen}
              disabled={cart.length === 0}
            >
              🍳 Enviar a Cocina
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Modificadores */}
      {showModifiersModal && selectedProductForModifiers && (
        <div className="modal active">
          <div className="modal-content modifier-modal">
            <h2>Personalizar: {selectedProductForModifiers.name}</h2>
            <p className="modifier-subtitle">Seleccione las opciones deseadas:</p>
            
            <div className="modifiers-list">
              {modifiersByCategory[selectedProductForModifiers.category]?.map(modifier => (
                <label key={modifier.id} className="modifier-option">
                  <input
                    type="checkbox"
                    checked={productModifiers[modifier.id] || false}
                    onChange={(e) => setProductModifiers({
                      ...productModifiers,
                      [modifier.id]: e.target.checked
                    })}
                  />
                  <span className="modifier-name">{modifier.name}</span>
                  {modifier.price > 0 && (
                    <span className="modifier-price">+₡{modifier.price}</span>
                  )}
                </label>
              ))}
            </div>

            <div className="modal-footer">
              <button 
                className="btn-cancel"
                onClick={() => {
                  setShowModifiersModal(false)
                  setSelectedProductForModifiers(null)
                  setProductModifiers({})
                }}
              >
                Cancelar
              </button>
              <button className="btn-save" onClick={confirmModifiers}>
                Agregar al Carrito
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de impresión */}
      {showPrintModal && (
        <div className="modal active">
          <div className="modal-content modal-print">
            <h2>✅ Orden Enviada a Cocina</h2>
            <p>La orden ha sido enviada exitosamente</p>
            
            <div className="print-options">
              <button className="btn-print" onClick={printComanda}>
                🖨️ Imprimir Comanda
              </button>
              <button 
                className="btn-continue"
                onClick={() => {
                  setShowPrintModal(false)
                  onBack()
                }}
              >
                Continuar sin Imprimir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default TakeOrderEnhanced