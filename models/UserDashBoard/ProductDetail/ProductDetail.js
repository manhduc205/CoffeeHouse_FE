/**
 * ProductDetail.js – Product Detail Page Logic
 */

const SELECTED_PRODUCT_KEY = 'selectedProductData';
const BUY_NOW_CHECKOUT_KEY = 'buyNowCheckoutItems';

let pdProduct          = null;
let pdAllCategories    = [];
let pdSelectedSizeId   = null;
let pdSelectedSizePrice = 0;
let pdSelectedSizeName  = '';
let pdSelectedQty       = 1;

// ========== INIT ==========
function initProductDetailPage() {
    loadPandC();
}

async function loadPandC() {
    const container = document.getElementById('productContainer');
    if (container) {
        container.innerHTML = `
            <div style="grid-column:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:80px 20px;gap:12px;color:#9ca3af;">
                <i class="fa-solid fa-spinner fa-spin" style="font-size:1.5rem;"></i>
                <span style="font-size:0.9rem;">Đang tải sản phẩm...</span>
            </div>`;
    }
    
    await Promise.all([
        loadPdCategories(),
        loadPdProduct()
    ]);
}

// ========== LOAD CATEGORIES ==========
async function loadPdCategories() {
    try {
        const res = await window.fetchWithoutAuth('/categories');
        pdAllCategories = Array.isArray(res) ? res : (res?.data || []);
    } catch (err) {
        console.warn('[ProductDetail] loadPdCategories:', err);
        pdAllCategories = [];
    }
}

// ========== LOAD PRODUCT ==========
async function loadPdProduct() {
    // Check cached data (passed from Menu/Home)
    const cached = getPdCached();
    if (cached) {
        pdProduct = cached;
        renderPdProduct();
        // Background refresh
        fetchPdFromApi(cached.id);
        return;
    }

    const productId = localStorage.getItem('selectedProductId');
    if (!productId) { showPdError('Không tìm thấy sản phẩm'); return; }

    await fetchPdFromApi(productId);
}

function getPdCached() {
    try {
        const raw = localStorage.getItem(SELECTED_PRODUCT_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch { return null; }
}

async function fetchPdFromApi(productId) {
    try {
        const res = await window.fetchWithoutAuth(`/products/${productId}`);
        pdProduct = res?.data || (res?.id ? res : null);
        if (!pdProduct) { showPdError('Sản phẩm không tồn tại'); return; }

        localStorage.setItem(SELECTED_PRODUCT_KEY, JSON.stringify(pdProduct));
        renderPdProduct();
    } catch (err) {
        console.error('[ProductDetail] fetchPdFromApi:', err);
        if (!pdProduct) showPdError('Lỗi kết nối máy chủ');
    }
}

// ========== RENDER ==========
function renderPdProduct() {
    const container = document.getElementById('productContainer');
    if (!container || !pdProduct) return;

    // Update breadcrumb
    const bc = document.getElementById('breadcrumbProduct');
    if (bc) bc.textContent = pdProduct.name;

    const categoryName = pdProduct.categoryName || getPdCategoryName(pdProduct.categoryId);
    const sizes = pdProduct.sizes || [];

    // Auto-select first size
    if (sizes.length > 0 && !pdSelectedSizeId) {
        pdSelectedSizeId    = sizes[0].id;
        pdSelectedSizePrice = sizes[0].price;
        pdSelectedSizeName  = sizes[0].sizeName;
    }

    container.innerHTML = `
        <div class="product-images">
            <div class="main-image" id="mainImage">
                ${pdProduct.imageUrl
                    ? `<img src="${window.getFullImageUrl(pdProduct.imageUrl)}" alt="${pdEsc(pdProduct.name)}" />`
                    : `<span>☕</span>`
                }
            </div>
        </div>

        <div class="product-info">
            <div class="product-category">${pdEsc(categoryName)}</div>
            <h1>${pdEsc(pdProduct.name)}</h1>
            
            <div class="product-rating">
                <span class="stars">★★★★★</span>
                <span class="rating-count">(245 đánh giá)</span>
            </div>
            
            <div class="product-price" id="displayPrice">
                ${pdSelectedSizePrice > 0 ? pdFormat(pdSelectedSizePrice) : 'Liên hệ'}
            </div>
            
            <p class="product-description">
                ${pdEsc(pdProduct.description || 'Thức uống chất lượng cao từ Coffee House, được pha chế tươi mỗi ngày.')}
            </p>

            <div class="product-options">
                <div class="option-group">
                    <label>Chọn kích cỡ</label>
                    <div class="size-options">
                        ${sizes.map(size => `
                            <button class="size-btn ${size.id === pdSelectedSizeId ? 'active' : ''}" 
                                    onclick="pdSetSize(this, ${size.id}, ${size.price}, '${pdEsc(size.sizeName)}')">
                                ${pdEsc(size.sizeName)} &nbsp;<small>${pdFormat(size.price)}</small>
                            </button>
                        `).join('')}
                        ${sizes.length === 0 ? '<p style="color:#9ca3af;font-size:0.85rem;">Chưa có kích cỡ</p>' : ''}
                    </div>
                </div>
            </div>

            <div class="quantity-selector">
                <label>Số lượng</label>
                <div class="quantity-controls">
                    <button class="quantity-btn" onclick="pdChangeQty(-1)">−</button>
                    <span class="quantity-value" id="qtyDisplay">${pdSelectedQty}</span>
                    <button class="quantity-btn" onclick="pdChangeQty(1)">+</button>
                </div>
            </div>

            <div class="action-buttons">
                <button class="btn-add-cart" onclick="pdAddToCart()">
                    <i class="fa-solid fa-bag-shopping"></i> Thêm vào giỏ
                </button>
                <button class="btn-buy-now" onclick="pdBuyNow()">
                    <i class="fa-solid fa-bolt"></i> Đặt ngay
                </button>
            </div>

            <div class="product-meta">
                <div class="meta-item">
                    <span class="meta-icon">🚚</span>
                    <div class="meta-text"><strong>Giao hàng</strong><span>Trong 20 phút (nội thành)</span></div>
                </div>
                <div class="meta-item">
                    <span class="meta-icon">🌿</span>
                    <div class="meta-text"><strong>Nguyên liệu</strong><span>Tươi mỗi ngày</span></div>
                </div>
                <div class="meta-item">
                    <span class="meta-icon">⭐</span>
                    <div class="meta-text"><strong>Tích điểm</strong><span>+${Math.round((pdSelectedSizePrice || 0) / 1000)} điểm</span></div>
                </div>
                <div class="meta-item">
                    <span class="meta-icon">🔄</span>
                    <div class="meta-text"><strong>Huỷ đơn</strong><span>Miễn phí trước khi pha</span></div>
                </div>
            </div>
        </div>
    `;
}

// ========== HANDLERS ==========
function pdSetSize(btn, id, price, name) {
    pdSelectedSizeId = id;
    pdSelectedSizePrice = price;
    pdSelectedSizeName = name;
    
    // UI update
    document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    const priceEl = document.getElementById('displayPrice');
    if (priceEl) priceEl.textContent = pdFormat(price);
}

function pdChangeQty(delta) {
    pdSelectedQty = Math.max(1, Math.min(99, pdSelectedQty + delta));
    const el = document.getElementById('qtyDisplay');
    if (el) el.textContent = pdSelectedQty;
}

function pdAddToCart() {
    if (!pdProduct) return;
    if (!pdSelectedSizeId && pdProduct.sizes?.length > 0) {
        window.showNotification?.('Vui lòng chọn kích cỡ!', 'error');
        return;
    }

    const selectedSizeObj = {
        id: pdSelectedSizeId,
        sizeName: pdSelectedSizeName,
        price: pdSelectedSizePrice
    };

    if (typeof window.addToCart === 'function') {
        window.addToCart(pdProduct, selectedSizeObj, pdSelectedQty);
    }
}

async function pdBuyNow() {
    if (!pdProduct) return;
    if (!pdSelectedSizeId && pdProduct.sizes?.length > 0) {
        window.showNotification?.('Vui lòng chọn kích cỡ!', 'error');
        return;
    }

    // Ensure checkout can prefill latest logged-in user profile immediately.
    if (typeof window.fetchWithAuth === 'function') {
        try {
            const res = await window.fetchWithAuth('/users/me');
            const profile = (res && res.success) ? res.data : (res?.data || res);
            if (profile && typeof profile === 'object') {
                const oldUser = JSON.parse(sessionStorage.getItem('user') || '{}');
                sessionStorage.setItem('user', JSON.stringify({ ...oldUser, ...profile }));
            }
        } catch {
            // Keep Buy Now flow working even if profile refresh fails.
        }
    }

    const checkoutItem = {
        cartItemId: null,
        id: pdProduct.id,
        productName: pdProduct.name,
        price: pdSelectedSizePrice,
        size: pdSelectedSizeName,
        quantity: pdSelectedQty,
        productImage: pdProduct.imageUrl || pdProduct.image || '☕',
        productSizeId: pdSelectedSizeId,
        userId: JSON.parse(sessionStorage.getItem('user') || '{}')?.id || null,
    };

    sessionStorage.setItem(BUY_NOW_CHECKOUT_KEY, JSON.stringify([checkoutItem]));

    if (typeof window.navigateTo === 'function') {
        window.navigateTo('checkout');
    } else {
        window.location.href = '../CheckoutPage/CheckoutPage.html';
    }
}

// ========== HELPERS ==========
function getPdCategoryName(categoryId) {
    const cat = pdAllCategories.find(c => c.id === categoryId);
    return cat ? cat.name : 'Đồ uống';
}

function showPdError(msg) {
    const c = document.getElementById('productContainer');
    if (!c) return;
    c.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;padding:80px 20px;">
            <div style="font-size:3rem;margin-bottom:16px;">😕</div>
            <p style="font-weight:700;color:#374151;margin-bottom:8px;">${pdEsc(msg)}</p>
            <button class="btn btn-primary" onclick="if(window.navigateTo) window.navigateTo('menu')">Quay lại thực đơn</button>
        </div>`;
}

function pdEsc(t) { const d = document.createElement('div'); d.textContent = t ?? ''; return d.innerHTML; }
function pdFormat(v) { return new Intl.NumberFormat('vi-VN', { style:'currency', currency:'VND', minimumFractionDigits:0 }).format(v); }

// ========== EXPOSE ==========
window.initProductDetailPage = initProductDetailPage;
window.pdSetSize = pdSetSize;
window.pdChangeQty = pdChangeQty;
window.pdAddToCart = pdAddToCart;
window.pdBuyNow = pdBuyNow;
