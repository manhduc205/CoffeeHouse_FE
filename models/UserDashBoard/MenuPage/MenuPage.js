/**
 * MenuPage.js – Menu Page Logic
 * Tự gọi API /categories và /products qua window.fetchWithoutAuth
 */

let allProducts   = [];
let allCategories = [];
let filteredProducts = [];
let activeCategory   = null;

// ========== INIT ==========
function initMenuPage() {
    loadMenuData();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMenuPage);
} else {
    initMenuPage();
}

// ========== LOAD DATA ==========
async function loadMenuData() {
    showMenuSkeleton();
    try {
        // Mỗi page tự gọi endpoint của mình
        const [catRes, prodRes] = await Promise.all([
            window.fetchWithoutAuth('/categories'),
            window.fetchWithoutAuth('/products'),
        ]);

        allCategories = (catRes?.data) ? catRes.data : [];
        allProducts   = (prodRes?.data) ? prodRes.data : [];
        allProducts   = allProducts.filter(p => p.isActive !== false);
        filteredProducts = [...allProducts];

        renderCategoryTabs();
        renderProducts(filteredProducts);
    } catch (error) {
        console.error('[MenuPage] loadMenuData:', error);
        showMenuError();
    }
}

// ========== CATEGORY TABS ==========
function renderCategoryTabs() {
    const container = document.getElementById('categoryTabs');
    if (!container) return;

    const icons = {
        'Matcha': '🍵',
        'Cà phê': '☕',
        'Coffee': '☕',
        'Cold Brew': '🧊',
        'Trà sữa': '🧋',
        'Milk Tea': '🧋',
        'Bánh ngọt': '🥐',
        'Cake': '🥐',
        'Thức uống': '🥤',
        'Đồ ăn': '🍰'
    };

    const allTab = `<button class="mf-pill ${!activeCategory ? 'active' : ''}" id="cat-tab-all" onclick="filterByCategory(null)"><span>🌟</span> Tất cả</button>`;
    const tabs   = allCategories.map(cat => {
        const icon = icons[cat.name] || '☕';
        const isActive = activeCategory === cat.id;
        return `<button class="mf-pill ${isActive ? 'active' : ''}" id="cat-tab-${cat.id}" onclick="filterByCategory(${cat.id})"><span>${icon}</span> ${escapeHtml(cat.name)}</button>`;
    }).join('');

    container.innerHTML = allTab + tabs;
}

// ========== FILTER ==========
function filterByCategory(categoryId) {
    activeCategory = categoryId;
    document.querySelectorAll('.category-tab').forEach(b => b.classList.remove('active'));
    const tab = document.getElementById(categoryId ? `cat-tab-${categoryId}` : 'cat-tab-all');
    if (tab) tab.classList.add('active');

    filteredProducts = categoryId
        ? allProducts.filter(p => p.categoryId === categoryId)
        : [...allProducts];

    renderProducts(filteredProducts);
}

// ========== SEARCH ==========
function searchProducts(keyword) {
    const q = keyword.toLowerCase().trim();
    const base = activeCategory
        ? allProducts.filter(p => p.categoryId === activeCategory)
        : [...allProducts];

    filteredProducts = q
        ? base.filter(p =>
            (p.name || '').toLowerCase().includes(q) ||
            (p.description || '').toLowerCase().includes(q))
        : base;

    renderProducts(filteredProducts);
}

// ========== RENDER PRODUCTS ==========
function renderProducts(products) {
    const container = document.getElementById('menuShowcase');
    if (!container) return;

    if (!products || products.length === 0) {
        container.innerHTML = `
            <div style="grid-column:1/-1;text-align:center;padding:60px 20px;color:#9ca3af;">
                <div style="font-size:3rem;margin-bottom:12px;">🔍</div>
                <p style="font-weight:600;">Không tìm thấy sản phẩm</p>
            </div>`;
        return;
    }

    container.innerHTML = products.map(product => {
        const minPrice     = getMenuMinPrice(product);
        const categoryName = getCategoryName(product.categoryId);
        return `
        <article class="product-card" onclick="menuViewDetail(${product.id})">
            <div class="product-figure">
                ${product.imageUrl
                    ? `<img src="${product.imageUrl}" alt="${escapeHtml(product.name)}" loading="lazy" />`
                    : `<div class="product-figure-placeholder">☕</div>`
                }
                <button class="btn-quick-add" onclick="event.stopPropagation(); menuQuickAdd(${product.id})">
                    <i class="fa-solid fa-plus"></i>
                </button>
            </div>
            <div class="product-body">
                <div class="product-meta">
                    <span class="product-category">${escapeHtml(categoryName)}</span>
                </div>
                <h3 class="product-name">${escapeHtml(product.name)}</h3>
                <p class="product-description">${escapeHtml(product.description || '')}</p>
                <div class="product-footer">
                    <div class="product-price-box">
                        <span class="price-label">Từ</span>
                        <span class="price-value">${minPrice > 0 ? formatCurrency(minPrice) : 'Liên hệ'}</span>
                    </div>
                    <div class="product-actions" onclick="event.stopPropagation()">
                        <button class="btn-icon-only" onclick="menuViewDetail(${product.id})" title="Chi tiết">
                            <i class="fa-solid fa-eye"></i>
                        </button>
                        <button class="btn-add-cart" onclick="menuQuickAdd(${product.id})">
                            Thêm
                        </button>
                    </div>
                </div>
            </div>
        </article>`;
    }).join('');
}

// ========== VIEW DETAIL ==========
function menuViewDetail(productId) {
    const product = allProducts.find(p => p.id === productId);
    if (!product) return;
    localStorage.setItem('selectedProductId', String(productId));
    localStorage.setItem('selectedProductData', JSON.stringify(product));
    if (typeof window.navigateTo === 'function') window.navigateTo('productDetail');
}

// ========== QUICK ADD ==========
function menuQuickAdd(productId) {
    const product = allProducts.find(p => p.id === productId);
    if (!product) return;

    if (!product.sizes || product.sizes.length === 0) {
        window.showNotification?.('Sản phẩm chưa có kích cỡ!', 'error');
        return;
    }
    // Size có giá thấp nhất làm mặc định
    const defaultSize = product.sizes.reduce(
        (min, s) => s.price < min.price ? s : min,
        product.sizes[0]
    );

    if (typeof window.addToCart === 'function') {
        window.addToCart(product, defaultSize, 1);
    }
}

// ========== SKELETON & ERROR ==========
function showMenuSkeleton() {
    const c = document.getElementById('menuShowcase');
    if (!c) return;
    c.innerHTML = Array(6).fill(0).map(() => `
        <div class="product-card" style="opacity:.5;pointer-events:none;">
            <div style="width:100%;aspect-ratio:4/3;background:#e5e7eb;border-radius:12px 12px 0 0;"></div>
            <div style="padding:16px;display:flex;flex-direction:column;gap:8px;">
                <div style="width:50%;height:12px;background:#e5e7eb;border-radius:6px;"></div>
                <div style="width:80%;height:16px;background:#e5e7eb;border-radius:6px;"></div>
            </div>
        </div>`).join('');
}

function showMenuError() {
    const c = document.getElementById('menuShowcase');
    if (!c) return;
    c.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;padding:80px 20px;color:#9ca3af;">
            <div style="font-size:3rem;margin-bottom:12px;">⚠️</div>
            <p style="font-weight:600;color:#374151;">Không thể tải thực đơn</p>
            <button onclick="loadMenuData()" style="margin-top:16px;padding:10px 24px;background:#3d2b1f;color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:600;">Thử lại</button>
        </div>`;
}

// ========== HELPERS ==========
function getMenuMinPrice(product) {
    if (!product.sizes || product.sizes.length === 0) return 0;
    return Math.min(...product.sizes.map(s => s.price || 0));
}

function getCategoryName(categoryId) {
    const cat = allCategories.find(c => c.id === categoryId);
    return cat ? cat.name : 'Khác';
}

function escapeHtml(text) {
    if (!text) return '';
    const d = document.createElement('div');
    d.textContent = text;
    return d.innerHTML;
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency', currency: 'VND',
        minimumFractionDigits: 0, maximumFractionDigits: 0
    }).format(amount);
}

// ========== EXPOSE ==========
window.menuViewDetail   = menuViewDetail;
window.menuQuickAdd     = menuQuickAdd;
window.filterByCategory = filterByCategory;
window.searchProducts   = searchProducts;
window.loadMenuData     = loadMenuData;
window.renderCategoryTabs = renderCategoryTabs;
window.renderProducts     = renderProducts;
