/**
 * HomePage.js – Home Page Logic
 * Tự gọi API /products qua window.fetchWithoutAuth
 */

let hpProducts = [];

// ========== INIT ==========
function initHomePage() {
    loadHpProducts();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHomePage);
} else {
    initHomePage();
}

// ========== LOAD PRODUCTS ==========
async function loadHpProducts() {
    const container = document.getElementById('featuredProducts');
    if (!container) return;

    // Skeleton
    container.innerHTML = Array(4).fill(0).map(() => `
        <div class="product-card" style="opacity:.5;pointer-events:none;">
            <div class="product-image" style="display:flex;align-items:center;justify-content:center;background:#e5e7eb;border-radius:12px;">
                <i class="fa-solid fa-spinner fa-spin" style="color:#9ca3af;"></i>
            </div>
            <div class="product-content">
                <div style="width:70%;height:12px;background:#e5e7eb;border-radius:6px;margin-bottom:8px;"></div>
                <div style="width:40%;height:16px;background:#e5e7eb;border-radius:6px;"></div>
            </div>
        </div>`).join('');

    try {
        // Tự gọi endpoint /products
        const res = await window.fetchWithoutAuth('/products');
        const products = res?.data ?? (Array.isArray(res) ? res : []);

        hpProducts = products.filter(p => p.isActive !== false).slice(0, 8);

        hpProducts.length > 0 ? renderHpProducts() : showHpEmpty();
    } catch (err) {
        console.error('[HomePage] loadHpProducts:', err);
        showHpEmpty();
    }
}

// ========== RENDER ==========
function renderHpProducts() {
    const container = document.getElementById('featuredProducts');
    if (!container) return;

    container.innerHTML = hpProducts.map(product => {
        const minPrice = hpMinPrice(product);
        return `
        <div class="product-card" onclick="hpViewProduct(${product.id})" style="cursor:pointer;">
            <div class="product-image">
                ${product.imageUrl
                    ? `<img src="${product.imageUrl}" alt="${hpEsc(product.name)}" style="width:100%;height:100%;object-fit:cover;border-radius:12px;" loading="lazy">`
                    : '☕'
                }
            </div>
            <div class="product-content">
                <div class="product-name">${hpEsc(product.name)}</div>
                <div class="product-price">${minPrice > 0 ? 'Từ ' + hpFmt(minPrice) : 'Liên hệ'}</div>
                <button class="btn-product" onclick="event.stopPropagation(); hpQuickAdd(${product.id})">
                    Thêm vào giỏ
                </button>
            </div>
        </div>`;
    }).join('');
}

// ========== VIEW DETAIL ==========
function hpViewProduct(productId) {
    const product = hpProducts.find(p => p.id === productId);
    if (!product) return;
    localStorage.setItem('selectedProductId', String(productId));
    localStorage.setItem('selectedProductData', JSON.stringify(product));
    window.navigateTo?.('productDetail');
}

// ========== QUICK ADD ==========
function hpQuickAdd(productId) {
    const product = hpProducts.find(p => p.id === productId);
    if (!product) return;

    if (!product.sizes || product.sizes.length === 0) {
        window.showNotification?.('Sản phẩm chưa có kích cỡ!', 'error');
        return;
    }

    // Size giá thấp nhất làm mặc định
    const defaultSize = product.sizes.reduce(
        (min, s) => s.price < min.price ? s : min,
        product.sizes[0]
    );

    // Gọi window.addToCart từ index.js (truyền ProductSizeResp đúng format)
    window.addToCart?.(product, defaultSize, 1);
}

// ========== EMPTY STATE ==========
function showHpEmpty() {
    const container = document.getElementById('featuredProducts');
    if (!container) return;
    container.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;text-align:center;padding:60px 20px;">
            <span class="empty-icon">📭</span>
            <div class="empty-title">Chưa có sản phẩm</div>
            <div class="empty-desc">Vui lòng quay lại sau</div>
        </div>`;
}

// ========== HELPERS ==========
function hpMinPrice(product) {
    if (!product.sizes || product.sizes.length === 0) return 0;
    return Math.min(...product.sizes.map(s => s.price || 0));
}

function hpEsc(text) {
    if (!text) return '';
    const d = document.createElement('div');
    d.textContent = text;
    return d.innerHTML;
}

function hpFmt(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency', currency: 'VND',
        minimumFractionDigits: 0, maximumFractionDigits: 0
    }).format(amount);
}

// ========== EXPOSE ==========
window.hpViewProduct = hpViewProduct;
window.hpQuickAdd    = hpQuickAdd;
