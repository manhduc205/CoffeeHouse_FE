/**
 * MenuPage.js – Menu Page Logic
 * Tự gọi API /categories và /products qua window.fetchWithoutAuth
 */

let allProducts   = [];
let allCategories = [];
let filteredProducts = [];
let activeCategory   = null;
let currentKeyword   = '';
let menuSearchDebounceTimer = null;
let latestSearchRequestId   = 0;

// ========== INIT ==========
function initMenuPage() {
    initMenuSearchEvents();
    loadMenuData();
}

function initMenuSearchEvents() {
    const searchInput = document.getElementById('menuSearch');
    if (!searchInput || searchInput.dataset.bound === 'true') return;

    searchInput.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;

        event.preventDefault();
        if (menuSearchDebounceTimer) {
            clearTimeout(menuSearchDebounceTimer);
        }
        currentKeyword = (searchInput.value || '').trim();
        applyMenuFilters();
    });

    searchInput.dataset.bound = 'true';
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
        applyKeywordFromGlobalSearch();
        renderProducts(filteredProducts);
    } catch (error) {
        console.error('[MenuPage] loadMenuData:', error);
        showMenuError();
    }
}

function applyKeywordFromGlobalSearch() {
    const input = document.getElementById('menuSearch');
    if (!input) return;

    const pendingKeyword = (sessionStorage.getItem('menuSearchKeyword') || '').trim();
    if (!pendingKeyword) {
        filteredProducts = activeCategory
            ? allProducts.filter(p => p.categoryId === activeCategory)
            : [...allProducts];
        return;
    }

    input.value = pendingKeyword;
    currentKeyword = pendingKeyword;
    sessionStorage.removeItem('menuSearchKeyword');
    applyMenuFilters();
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
    document.querySelectorAll('.category-tab, .mf-pill').forEach(b => b.classList.remove('active'));
    const tab = document.getElementById(categoryId ? `cat-tab-${categoryId}` : 'cat-tab-all');
    if (tab) tab.classList.add('active');

    applyMenuFilters();
}

// ========== SEARCH ==========
function searchProducts(keyword) {
    currentKeyword = (keyword || '').trim();

    if (menuSearchDebounceTimer) {
        clearTimeout(menuSearchDebounceTimer);
    }

    menuSearchDebounceTimer = setTimeout(() => {
        applyMenuFilters();
    }, 300);
}

async function applyMenuFilters() {
    const keyword = currentKeyword.trim();

    if (!keyword) {
        filteredProducts = activeCategory
            ? allProducts.filter(p => p.categoryId === activeCategory)
            : [...allProducts];
        renderProducts(filteredProducts);
        return;
    }

    await searchProductsFromApi(keyword, activeCategory);
}

async function searchProductsFromApi(keyword, categoryId) {
    const requestId = ++latestSearchRequestId;

    try {
        const params = new URLSearchParams();
        params.set('q', keyword);

        // Chỉ truyền categoryId khi đang lọc theo danh mục cụ thể.
        if (categoryId !== null && categoryId !== undefined) {
            params.set('categoryId', String(categoryId));
        }

        const response = await fetchMenuSearchApi(params.toString());

        if (requestId !== latestSearchRequestId) {
            return;
        }

        const products = Array.isArray(response)
            ? response
            : (response?.data || response?.content || []);

        filteredProducts = products.filter(p => p.isActive !== false);
        renderProducts(filteredProducts);
    } catch (error) {
        if (requestId !== latestSearchRequestId) {
            return;
        }

        console.error('[MenuPage] searchProductsFromApi:', error);
        window.showNotification?.('Không thể tìm kiếm sản phẩm', 'error');
    }
}

async function fetchMenuSearchApi(queryString) {
    try {
        return await window.fetchWithoutAuth(`/products/search?${queryString}`);
    } catch (error) {
        const message = String(error?.message || '');
        if (!message.includes('404')) {
            throw error;
        }

        // Fallback cho backend mapping cũ nếu search route đặt ở root.
        return window.fetchWithoutAuth(`/search?${queryString}`);
    }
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
        <div class="hp-product-card" onclick="menuViewDetail(${product.id})">
            <div class="hp-product-img">
                ${product.imageUrl
                    ? `<img src="${window.getFullImageUrl(product.imageUrl)}" alt="${escapeHtml(product.name)}" loading="lazy">`
                    : `<div class="hp-product-placeholder">☕</div>`
                }
                <button class="hp-quick-add" onclick="event.stopPropagation(); menuQuickAdd(${product.id})">
                    <i class="fa-solid fa-plus"></i>
                </button>
            </div>
            <div class="hp-product-body">
                <div class="hp-product-name">${escapeHtml(product.name)}</div>
                <div class="hp-product-price">${minPrice > 0 ? formatCurrency(minPrice) : 'Liên hệ'}</div>
            </div>
        </div>`;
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
