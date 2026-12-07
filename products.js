import { icon } from './icons.js';

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const selectedLabel = (product) =>
  product ? `${product.stock_code} — ${product.description}` : '';

/**
 * Binds the persistent search input/dropdown shell from index.html.
 * The components re-render only the dropdown contents, so typing never
 * loses focus or caret position.
 */
export function initProductSelector(state, handlers) {
  const wrapper = document.getElementById('product-selector');
  const input = document.getElementById('product-search');
  const clearBtn = document.getElementById('product-clear');
  const dropdown = document.getElementById('search-dropdown');

  document.getElementById('search-icon').innerHTML = icon('search', 18);
  clearBtn.innerHTML = icon('x', 16);

  function syncInput() {
    const value = state.searchTerm || selectedLabel(state.selectedProduct);
    if (input.value !== value) input.value = value;
    clearBtn.hidden = !state.searchTerm;
  }

  function render() {
    syncInput();

    if (!state.dropdownOpen) {
      dropdown.hidden = true;
      dropdown.innerHTML = '';
      return;
    }

    dropdown.hidden = false;

    if (state.productsLoading) {
      dropdown.innerHTML = '<div class="dropdown-message">Searching catalog...</div>';
      return;
    }

    if (state.products.length === 0) {
      dropdown.innerHTML =
        `<div class="dropdown-message">No products found matching "${escapeHtml(state.searchTerm)}"</div>`;
      return;
    }

    dropdown.innerHTML = state.products.map((p) => {
      const isSelected = state.selectedProduct?.stock_code === p.stock_code;
      return `
        <div class="dropdown-item ${isSelected ? 'selected' : ''}" data-code="${escapeHtml(p.stock_code)}" role="button" tabindex="0">
          <div class="dropdown-item-main">
            <div class="dropdown-item-title">
              <span class="code-pill">${escapeHtml(p.stock_code)}</span>
              <span class="dropdown-item-name">${escapeHtml(p.description)}</span>
            </div>
            <div class="dropdown-item-meta">
              Last recorded demand: ${p.latest_demand.toFixed(0)} units &bull;
              4W avg: ${p.avg_demand_4w.toFixed(1)} &bull;
              £${p.latest_price.toFixed(2)}
            </div>
          </div>
          ${isSelected ? `<span class="dropdown-check">${icon('check', 16)}</span>` : ''}
        </div>`;
    }).join('');

    dropdown.querySelectorAll('.dropdown-item').forEach((el) => {
      const product = state.products.find((p) => p.stock_code === el.dataset.code);
      if (!product) return;
      const choose = () => {
        handlers.onSelectProduct(product);
        state.searchTerm = selectedLabel(product);
        state.dropdownOpen = false;
        syncInput();
        render();
      };
      el.addEventListener('click', choose);
      el.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          choose();
        }
      });
    });
  }

  input.addEventListener('input', () => {
    state.searchTerm = input.value;
    state.dropdownOpen = true;
    handlers.onSearchChange(input.value);
    render();
  });

  input.addEventListener('focus', () => {
    state.dropdownOpen = true;
    render();
  });

  clearBtn.addEventListener('click', () => {
    state.searchTerm = '';
    state.dropdownOpen = false;
    handlers.onSearchChange('');
    syncInput();
    render();
    input.focus();
  });

  document.addEventListener('mousedown', (ev) => {
    if (!wrapper.contains(ev.target)) {
      state.dropdownOpen = false;
      render();
    }
  });

  return { render, syncInput };
}

/** Quick-pick chips shown on the landing screen. */
export function renderEmptyState(state, onSelectProduct) {
  const host = document.getElementById('empty-state');
  if (state.selectedProduct) {
    host.innerHTML = '';
    return;
  }

  const quickPicks = state.products.slice(0, 5);
  const chips = quickPicks.length
    ? `
      <div>
        <div class="quick-pick-label">Popular Catalog Items</div>
        <div class="quick-pick-chips">
          ${quickPicks.map((p) => `
            <button type="button" class="chip-btn" data-code="${escapeHtml(p.stock_code)}">
              <strong class="chip-code">${escapeHtml(p.stock_code)}</strong>
              <span>${escapeHtml(p.description)}</span>
              <span class="chip-meta">(${p.avg_demand_4w.toFixed(0)} u/wk)</span>
            </button>`).join('')}
        </div>
      </div>`
    : '';

  host.innerHTML = `
    <div class="empty-hero">
      <div class="empty-icon-circle">${icon('packageSearch', 28)}</div>
      <h2>Begin Retail Demand Forecasting</h2>
      <p>Choose a product from over 2,000 catalog items above to inspect weekly sales trends, estimate next-week consumer demand with our trained ensemble model, and evaluate stockout risk against inventory on hand.</p>
      ${chips}
    </div>`;

  host.querySelectorAll('.chip-btn').forEach((btn) => {
    const product = state.products.find((p) => p.stock_code === btn.dataset.code);
    if (product) btn.addEventListener('click', () => onSelectProduct(product));
  });
}

/** Selected product summary hero. */
export function renderProductHero(state) {
  const host = document.getElementById('product-hero');
  const product = state.selectedProduct;
  if (!product) {
    host.innerHTML = '';
    return;
  }

  const defaults = state.productHistory?.recent_defaults || null;
  const suggested = defaults
    ? `<div class="suggested-badge">
         <span class="suggested-badge-label">Suggested stock to hold</span>
         <span class="suggested-badge-value">${defaults.suggested_stock.toFixed(0)} units</span>
         <span class="suggested-badge-note">Based on recent sales</span>
       </div>`
    : '';

  const stats = [
    ['Average weekly sales', `${product.avg_demand_4w.toFixed(1)} <span class="hero-stat-unit">units</span>`, 'Last 4 weeks'],
    ['Sales last week', `${product.latest_demand.toFixed(0)} <span class="hero-stat-unit">units</span>`, 'Most recent week'],
    ['Price per unit', `£${product.latest_price.toFixed(2)}`, 'Latest price'],
    ['Orders last week', `${product.latest_orders.toFixed(0)} <span class="hero-stat-unit">orders</span>`, 'Most recent week'],
    ['Sales history', `${product.total_weeks_history} <span class="hero-stat-unit">weeks</span>`, 'Weeks of data available'],
    ['Latest sales week', `${escapeHtml(product.last_week)}`, 'Newest week in the data', 'compact'],
  ];

  host.innerHTML = `
    <div class="product-hero">
      <div class="product-hero-header">
        <div class="product-hero-identity">
          <div class="product-hero-code-row">
            <span class="code-pill">${escapeHtml(product.stock_code)}</span>
            <span class="product-hero-kicker">Selected product</span>
          </div>
          <h2>${escapeHtml(product.description)}</h2>
          <p class="product-hero-help">Recent sales at a glance. Review these figures, then set the forecast details below.</p>
        </div>
        ${suggested}
      </div>
      <div class="product-hero-grid">
        ${stats.map(([label, value, note, extraClass = '']) => `
          <div class="hero-stat">
            <div class="hero-stat-label">${label}</div>
            <div class="hero-stat-value ${extraClass}">${value}</div>
            <div class="hero-stat-note">${note}</div>
          </div>`).join('')}
      </div>
    </div>`;
}
