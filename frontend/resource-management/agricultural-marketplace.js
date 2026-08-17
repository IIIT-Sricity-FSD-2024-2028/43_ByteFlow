/**
 * Agricultural Resources Marketplace
 * UI layer for AgriBazaar product catalog.
 * Data is fetched via backend API (api-client.js) — never calls AgriBazaar directly.
 */

const AgriMarketplace = {
  products: [],
  config: { demoMode: true, marketplaceUrl: 'https://trade.agribazaar.com/home' },
  filters: {
    category: 'all',
    query: '',
    sort: '',
  },
  searchDebounceTimer: null,

  init() {
    this.bindEvents();
    this.loadProducts();
  },

  bindEvents() {
    const searchInput = document.getElementById('agriSearchInput');
    const sortSelect = document.getElementById('agriSortSelect');
    const filterButtons = document.querySelectorAll('.agri-filter-btn');

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        clearTimeout(this.searchDebounceTimer);
        this.searchDebounceTimer = setTimeout(() => {
          this.filters.query = e.target.value.trim();
          this.loadProducts();
        }, 300);
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        this.filters.sort = e.target.value;
        this.loadProducts();
      });
    }

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.filters.category = btn.dataset.category || 'all';
        this.loadProducts();
      });
    });
  },

  async loadProducts() {
    this.showState('loading');

    try {
      this.config = await api.getAgriBazaarConfig().catch(() => this.config);
      this.updateDemoBanner();
      this.products = await api.getAgriProducts({
        q: this.filters.query,
        category: this.filters.category,
        sort: this.filters.sort,
      });

      this.hideState();
      this.renderProducts();
    } catch (error) {
      console.error('Failed to load agricultural products:', error);
      this.showState('error');
    }
  },

  showState(type) {
    const stateEl = document.getElementById('agriProductsState');
    const gridEl = document.getElementById('agriProductsGrid');
    if (!stateEl || !gridEl) return;

    stateEl.hidden = false;
    gridEl.innerHTML = '';

    if (type === 'loading') {
      stateEl.className = 'agri-products-state agri-state-loading';
      stateEl.innerHTML = '<p>Loading agricultural resources...</p>';
    } else if (type === 'error') {
      stateEl.className = 'agri-products-state agri-state-error';
      stateEl.innerHTML = `
        <p>Unable to load resources right now. Please try again.</p>
        <button type="button" class="agri-retry-btn" onclick="AgriMarketplace.loadProducts()">Retry</button>
      `;
    } else if (type === 'empty') {
      stateEl.className = 'agri-products-state agri-state-empty';
      stateEl.innerHTML = '<p>No agricultural resources found.</p>';
    }
  },

  hideState() {
    const stateEl = document.getElementById('agriProductsState');
    if (stateEl) stateEl.hidden = true;
  },

  updateDemoBanner() {
    const banner = document.getElementById('agriDemoBanner');
    if (banner) banner.hidden = !this.config.demoMode;
  },

  formatPrice(price) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(price);
  },

  renderProducts() {
    const gridEl = document.getElementById('agriProductsGrid');
    if (!gridEl) return;

    if (!this.products || this.products.length === 0) {
      this.showState('empty');
      return;
    }

    this.hideState();
    gridEl.innerHTML = this.products.map((product) => this.renderProductCard(product)).join('');
  },

  renderProductCard(product) {
    const stockHtml =
      product.stock !== undefined && product.stock !== null
        ? `<span class="agri-product-stock">${product.available ? `In stock: ${product.stock}` : 'Out of stock'}</span>`
        : product.available
          ? '<span class="agri-product-stock agri-stock-available">Available</span>'
          : '<span class="agri-product-stock agri-stock-unavailable">Out of stock</span>';

    const buyNowHtml = this.renderBuyNowButton(product);

    return `
      <article class="agri-product-card" data-product-id="${product.id}">
        <div class="agri-product-image-wrap">
          <img
            src="${product.image}"
            alt="${this.escapeHtml(product.name)}"
            class="agri-product-image"
            loading="lazy"
            onerror="this.src='data:image/svg+xml,${encodeURIComponent('<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"300\"><rect fill=\"#E7F0DC\" width=\"400\" height=\"300\"/><text x=\"50%\" y=\"50%\" dominant-baseline=\"middle\" text-anchor=\"middle\" fill=\"#266210\" font-family=\"sans-serif\" font-size=\"16\">Product Image</text></svg>')}'"
          >
        </div>
        <div class="agri-product-body">
          <span class="category-badge agri-product-category">${this.escapeHtml(product.category)}</span>
          <h3 class="agri-product-name">${this.escapeHtml(product.name)}</h3>
          <p class="agri-product-description">${this.escapeHtml(product.description)}</p>
          <div class="agri-product-meta">
            <span class="agri-product-price">${this.formatPrice(product.price)}</span>
            ${stockHtml}
          </div>
          <div class="agri-product-actions">
            <button type="button" class="action-btn view-btn" onclick="AgriMarketplace.viewProduct(${product.id})">View Product</button>
            ${buyNowHtml}
          </div>
        </div>
      </article>
    `;
  },

  renderBuyNowButton(product) {
    if (this.config.demoMode) {
      return `<button type="button" class="action-btn buy-btn buy-btn-disabled" disabled title="Purchase link unavailable in demo mode.">Buy Now</button>`;
    }

    const url = product.productUrl || this.config.marketplaceUrl;
    if (!url) {
      return `<button type="button" class="action-btn buy-btn buy-btn-disabled" disabled title="Purchase link unavailable.">Buy Now</button>`;
    }

    return `<button type="button" class="action-btn buy-btn" onclick="AgriMarketplace.buyNow('${this.escapeAttr(url)}')">Buy Now</button>`;
  },

  buyNow(url) {
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  },

  async viewProduct(productId) {
    try {
      const product = await api.getAgriProduct(productId);
      if (!product) return;

      const stockInfo =
        product.stock !== undefined
          ? `${product.available ? 'In stock' : 'Out of stock'}${product.available ? ` (${product.stock} units)` : ''}`
          : product.available ? 'Available' : 'Out of stock';

      const buyNote = this.config.demoMode
        ? '<p class="agri-demo-notice">Purchase link unavailable in demo mode.</p>'
        : product.productUrl
          ? `<p><a href="${this.escapeAttr(product.productUrl)}" target="_blank" rel="noopener noreferrer" class="agri-external-link">View on AgriBazaar ↗</a></p>`
          : `<p><a href="${this.escapeAttr(this.config.marketplaceUrl)}" target="_blank" rel="noopener noreferrer" class="agri-external-link">Browse AgriBazaar Marketplace ↗</a></p>`;

      const detailsHtml = `
        <div class="view-modal-content agri-product-modal">
          <div class="modal-header">
            <h3>${this.escapeHtml(product.name)}</h3>
            <button class="close-btn" onclick="document.getElementById('agriProductModal').remove()">&times;</button>
          </div>
          <div class="modal-body">
            <img src="${product.image}" alt="${this.escapeHtml(product.name)}" class="agri-modal-image">
            <div class="details-list">
              <div class="detail-row"><span class="detail-label">Category</span> <span class="detail-value">${this.escapeHtml(product.category)}</span></div>
              ${product.resourceType ? `<div class="detail-row"><span class="detail-label">Type</span> <span class="detail-value">${this.escapeHtml(product.resourceType)}</span></div>` : ''}
              <div class="detail-row"><span class="detail-label">Price</span> <span class="detail-value">${this.formatPrice(product.price)}</span></div>
              <div class="detail-row"><span class="detail-label">Availability</span> <span class="detail-value">${stockInfo}</span></div>
              <div class="detail-row detail-row-block"><span class="detail-label">Description</span> <span class="detail-value">${this.escapeHtml(product.description)}</span></div>
            </div>
            ${buyNote}
          </div>
          <div class="modal-footer">
            <button class="btn-close" onclick="document.getElementById('agriProductModal').remove()">Close</button>
          </div>
        </div>
      `;

      const existing = document.getElementById('agriProductModal');
      if (existing) existing.remove();

      const modal = document.createElement('div');
      modal.id = 'agriProductModal';
      modal.className = 'modal-overlay-custom';
      modal.innerHTML = detailsHtml;
      document.body.appendChild(modal);

      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
      });
    } catch (error) {
      console.error('Failed to load product details:', error);
      if (typeof showToast === 'function') {
        showToast('Failed to load product details.', 'error');
      }
    }
  },

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  },

  escapeAttr(str) {
    return String(str || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },
};

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('agriMarketplaceSection')) {
    AgriMarketplace.init();
  }
});

window.AgriMarketplace = AgriMarketplace;
