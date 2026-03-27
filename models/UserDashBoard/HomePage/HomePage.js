/**
 * HomePage.js – Home Page Logic
 * Handles dynamic category fetching, product rendering, and client-side filtering.
 */

let hpAllProducts = [];
let hpCategories = [];
let activeHpCategoryId = null;

// ========== INITIALIZATION ==========
function initHomePage() {
    loadHpCategories();
    loadHpProducts();
}

// Auto-init on load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHomePage);
} else {
    initHomePage();
}

// ========== LOAD CATEGORIES ==========
async function loadHpCategories() {
    const strip = document.getElementById('hpCategoryStrip');
    if (!strip) return;

    try {
        const res = await window.fetchWithoutAuth('/categories');
        // Robust extraction (handles ResponseData.data, content[], or raw array)
        hpCategories = Array.isArray(res) ? res : (res?.data || res?.content || []);
        renderHpCategoryStrip();
    } catch (err) {
        console.error('[HomePage] Failed to load categories:', err);
    }
}

// ========== RENDER CATEGORY STRIP ==========
function renderHpCategoryStrip() {
    const strip = document.getElementById('hpCategoryStrip');
    if (!strip) return;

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

    const allBtn = `
        <button class="cat-pill ${!activeHpCategoryId ? 'active' : ''}" onclick="hpFilterByCategory(null)">
            <span>🌟</span> Tất cả
        </button>`;

    const btns = hpCategories.map(cat => {
        const icon = icons[cat.name] || '☕';
        const isActive = activeHpCategoryId === cat.id;
        return `
            <button class="cat-pill ${isActive ? 'active' : ''}" onclick="hpFilterByCategory(${cat.id})">
                <span>${icon}</span> ${hpEsc(cat.name)}
            </button>`;
    }).join('');

    strip.innerHTML = allBtn + btns;
}

// ========== FILTER BY CATEGORY ==========
function hpFilterByCategory(categoryId) {
    activeHpCategoryId = categoryId;
    renderHpCategoryStrip();

    const filtered = categoryId 
        ? hpAllProducts.filter(p => p.categoryId === categoryId)
        : hpAllProducts;

    renderHpProductsGrid(filtered);
}

// ========== LOAD PRODUCTS ==========
async function loadHpProducts() {
    const container = document.getElementById('featuredProducts');
    if (!container) return;

    // Show skeletons while loading
    renderHpSkeletons(container);

    try {
        const res = await window.fetchWithoutAuth('/products');
        const products = Array.isArray(res) ? res : (res?.data || res?.content || []);

        hpAllProducts = products.filter(p => p.isActive !== false);
        
        // Initial render with current filter
        hpFilterByCategory(activeHpCategoryId);
    } catch (err) {
        console.error('[HomePage] Failed to load products:', err);
        showHpEmptyState();
    }
}

// ========== RENDER PRODUCTS GRID ==========
function renderHpProductsGrid(products) {
    const container = document.getElementById('featuredProducts');
    if (!container) return;

    if (!products || products.length === 0) {
        showHpEmptyState();
        return;
    }

    // Display max 8 items on home
    const displayList = products.slice(0, 8);

    container.innerHTML = displayList.map(product => {
        const minPrice = hpGetMinPrice(product);
        return `
        <div class="hp-product-card" onclick="hpViewProductDetail(${product.id})">
            <div class="hp-product-img">
                ${product.imageUrl
                    ? `<img src="${product.imageUrl}" alt="${hpEsc(product.name)}" loading="lazy">`
                    : `<div class="hp-product-placeholder">☕</div>`
                }
                <button class="hp-quick-add" onclick="event.stopPropagation(); hpQuickAddToCart(${product.id})">
                    <i class="fa-solid fa-plus"></i>
                </button>
            </div>
            <div class="hp-product-body">
                <div class="hp-product-name">${hpEsc(product.name)}</div>
                <div class="hp-product-price">${minPrice > 0 ? hpFormatVND(minPrice) : 'Liên hệ'}</div>
            </div>
        </div>`;
    }).join('');
}

// ========== ACTIONS ==========
function hpViewProductDetail(productId) {
    const product = hpAllProducts.find(p => p.id === productId);
    if (!product) return;
    localStorage.setItem('selectedProductId', String(productId));
    localStorage.setItem('selectedProductData', JSON.stringify(product));
    window.navigateTo?.('productDetail');
}

function hpQuickAddToCart(productId) {
    const product = hpAllProducts.find(p => p.id === productId);
    if (!product) return;

    if (!product.sizes || product.sizes.length === 0) {
        window.showNotification?.('Sản phẩm chưa có kích cỡ!', 'error');
        return;
    }

    // Pick cheapest size as default
    const defaultSize = product.sizes.reduce(
        (min, s) => s.price < min.price ? s : min,
        product.sizes[0]
    );

    window.addToCart?.(product, defaultSize, 1);
}

// ========== UI HELPERS ==========
function renderHpSkeletons(container) {
    container.innerHTML = Array(4).fill(0).map(() => `
        <div class="hp-product-card" style="opacity:0.6; pointer-events:none;">
            <div class="hp-product-img" style="background:#f3f4f6; display:flex; align-items:center; justify-content:center;">
                <i class="fa-solid fa-spinner fa-spin" style="color:#d1d5db; font-size:1.4rem;"></i>
            </div>
            <div class="hp-product-body">
                <div style="width:70%; height:12px; background:#f3f4f6; border-radius:4px; margin-bottom:8px;"></div>
                <div style="width:40%; height:12px; background:#f3f4f6; border-radius:4px;"></div>
            </div>
        </div>`).join('');
}

function showHpEmptyState() {
    const container = document.getElementById('featuredProducts');
    if (!container) return;
    container.innerHTML = `
        <div style="grid-column: 1/-1; padding: 60px 20px; text-align: center; color: #9ca3af;">
            <div style="font-size: 2.5rem; margin-bottom: 12px;">☕</div>
            <p style="font-weight: 500;">Chưa có sản phẩm nào trong danh mục này.</p>
        </div>`;
}

// ========== UTILS ==========
function hpGetMinPrice(product) {
    if (!product.sizes || product.sizes.length === 0) return 0;
    return Math.min(...product.sizes.map(s => s.price || 0));
}

function hpEsc(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function hpFormatVND(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency', currency: 'VND',
        minimumFractionDigits: 0, maximumFractionDigits: 0
    }).format(amount);
}

// ========== GLOBAL EXPOSE ==========
window.loadHpProducts      = loadHpProducts;
window.loadHpCategories    = loadHpCategories;
window.hpFilterByCategory = hpFilterByCategory;
window.hpViewProductDetail = hpViewProductDetail;
window.hpQuickAddToCart   = hpQuickAddToCart;
