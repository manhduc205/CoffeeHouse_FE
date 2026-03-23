/**
 * ProductDetail.js – Product Detail Page Logic
 * Tự gọi API /products/{id} và /categories qua window.fetchWithoutAuth
 */

const SELECTED_PRODUCT_KEY = 'selectedProductData';

let pdProduct          = null;
let pdAllCategories    = [];
let pdSelectedSizeId   = null;
let pdSelectedSizePrice = 0;
let pdSelectedSizeName  = '';
let pdSelectedQty       = 1;

// ========== INIT ==========
function initProductDetailPage() {
    loadPdCategories().then(() => loadPdProduct());
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProductDetailPage);
} else {
    initProductDetailPage();
}

// ========== LOAD CATEGORIES ==========
async function loadPdCategories() {
    try {
        const res = await window.fetchWithoutAuth('/categories');
        pdAllCategories = res?.data ?? [];
    } catch (err) {
        console.warn('[ProductDetail] loadPdCategories:', err);
        pdAllCategories = [];
    }
}

// ========== LOAD PRODUCT ==========
async function loadPdProduct() {
    // Ưu tiên cache từ localStorage (set bởi MenuPage khi click)
    const cached = getPdCached();
    if (cached) {
        pdProduct = cached;
        renderPdProduct();
        // Refresh ngầm từ API
        fetchPdFromApi(cached.id);
        return;
    }

    const productId = new URLSearchParams(window.location.search).get('id')
        || localStorage.getItem('selectedProductId');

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
        // ResponseData { data: ProductResp, success }
        pdProduct = res?.data ?? (res?.id ? res : null);
        if (!pdProduct) { showPdError('Không thể tải sản phẩm'); return; }

        localStorage.setItem(SELECTED_PRODUCT_KEY, JSON.stringify(pdProduct));
        renderPdProduct();
    } catch (err) {
        console.error('[ProductDetail] fetchPdFromApi:', err);
        if (!pdProduct) showPdError('Không thể tải sản phẩm');
    }
}

// ========== RENDER ==========
function renderPdProduct() {
    const container = document.getElementById('productContainer');
    if (!container || !pdProduct) return;

    const categoryName = getPdCategoryName(pdProduct.categoryId);
    const sizes        = pdProduct.sizes || [];

    // Chọn size đầu tiên mặc định
    if (sizes.length > 0) {
        pdSelectedSizeId    = sizes[0].id;
        pdSelectedSizePrice = sizes[0].price;
        pdSelectedSizeName  = sizes[0].sizeName;
    }

    container.innerHTML = `
        <div class="product-image-section">
            <div style="width:100%;">
                <div class="product-image-large" id="mainImage"
                    style="${pdProduct.imageUrl
                        ? `background-image:url('${pdProduct.imageUrl}');background-size:cover;background-position:center;`
                        : 'display:flex;align-items:center;justify-content:center;font-size:5rem;color:#9ca3af;'}
                    border-radius:20px;">
                    ${pdProduct.imageUrl ? '' : '☕'}
                </div>
            </div>
        </div>

        <div class="product-info-section">
            <div class="product-category-badge">${escapeHtml(categoryName)}</div>
            <h1 class="product-name-large">${escapeHtml(pdProduct.name)}</h1>

            <div class="product-rating">
                <span class="stars">★★★★★</span>
                <span class="rating-count">(245 đánh giá)</span>
            </div>

            <p class="product-description-large">
                ${escapeHtml(pdProduct.description || 'Sản phẩm chất lượng cao từ Coffee House')}
            </p>

            <div class="price-section">
                <span class="price-label">Giá:</span>
                <div class="price-current" id="pdPriceDisplay">
                    ${pdSelectedSizePrice > 0 ? formatCurrency(pdSelectedSizePrice) : 'Liên hệ'}
                </div>
            </div>

            <!-- SIZES từ ProductSizeResp { id, productId, sizeName, price } -->
            <div class="size-selector">
                <label class="size-label">Chọn Kích Cỡ:</label>
                <div class="size-options">
                    ${sizes.length > 0
                        ? sizes.map((size, idx) => `
                            <label class="size-option">
                                <input type="radio" name="pdSize" value="${size.id}"
                                    ${idx === 0 ? 'checked' : ''}
                                    onchange="pdSelectSize(${size.id}, ${size.price}, '${escapeHtml(size.sizeName)}')">
                                <div class="size-btn">
                                    ${escapeHtml(size.sizeName)}
                                    <span class="size-price">${formatCurrency(size.price)}</span>
                                </div>
                            </label>`).join('')
                        : `<p style="color:#9ca3af;font-size:0.88rem;">Chưa có thông tin kích cỡ</p>`
                    }
                </div>
            </div>

            <div class="quantity-selector">
                <label class="quantity-label">Số Lượng:</label>
                <div class="quantity-control">
                    <button class="quantity-btn" onclick="pdDecQty()">−</button>
                    <input type="number" class="quantity-input" id="pdQtyInput" value="1" min="1" max="100"
                        onchange="pdSetQty(this.value)">
                    <button class="quantity-btn" onclick="pdIncQty()">+</button>
                </div>
            </div>

            <div class="action-buttons">
                <button class="btn-add-to-cart" onclick="pdAddToCart()">🛒 Thêm Vào Giỏ Hàng</button>
                <button class="btn-wishlist"    onclick="pdToggleWishlist()">♡ Yêu Thích</button>
            </div>

            <div class="product-details">
                <div class="detail-item">
                    <span class="detail-label">Thương Hiệu</span>
                    <span class="detail-value">Coffee House</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Tình Trạng</span>
                    <span class="detail-value" style="color:#22c55e;font-weight:600;">✓ Còn Hàng</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Danh Mục</span>
                    <span class="detail-value">${escapeHtml(categoryName)}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Giao Hàng</span>
                    <span class="detail-value">2–3 giờ (Nội thành)</span>
                </div>
            </div>
        </div>`;

    if (typeof window.updateCartBadge === 'function') window.updateCartBadge();
}

// ========== SIZE ==========
function pdSelectSize(sizeId, price, sizeName) {
    pdSelectedSizeId    = sizeId;
    pdSelectedSizePrice = price;
    pdSelectedSizeName  = sizeName;
    const el = document.getElementById('pdPriceDisplay');
    if (el) el.textContent = formatCurrency(price);
}

// ========== QUANTITY ==========
function pdIncQty() { pdSelectedQty = Math.min(pdSelectedQty + 1, 100); document.getElementById('pdQtyInput').value = pdSelectedQty; }
function pdDecQty() { pdSelectedQty = Math.max(pdSelectedQty - 1, 1);  document.getElementById('pdQtyInput').value = pdSelectedQty; }
function pdSetQty(v) { pdSelectedQty = Math.max(1, Math.min(parseInt(v) || 1, 100)); document.getElementById('pdQtyInput').value = pdSelectedQty; }

// ========== ADD TO CART ==========
function pdAddToCart() {
    if (!pdProduct) { alert('Lỗi khi tải sản phẩm!'); return; }
    if (!pdSelectedSizeId && pdProduct.sizes?.length > 0) {
        window.showNotification?.('Vui lòng chọn kích cỡ!', 'error');
        return;
    }

    // Truyền đúng ProductSizeResp { id, sizeName, price } cho window.addToCart
    const selectedSize = {
        id:       pdSelectedSizeId,
        sizeName: pdSelectedSizeName,
        price:    pdSelectedSizePrice,
    };

    if (typeof window.addToCart === 'function') {
        window.addToCart(pdProduct, selectedSize, pdSelectedQty);
    }

    pdSelectedQty = 1;
    const qtyEl = document.getElementById('pdQtyInput');
    if (qtyEl) qtyEl.value = 1;
}

// ========== WISHLIST ==========
function pdToggleWishlist() {
    if (!pdProduct) return;
    let wishlist = JSON.parse(localStorage.getItem('wishlist') || '[]');
    const exists = wishlist.some(i => i.id === pdProduct.id);
    if (exists) {
        wishlist = wishlist.filter(i => i.id !== pdProduct.id);
        window.showNotification?.('Đã xóa khỏi yêu thích!', 'info');
    } else {
        wishlist.push({ id: pdProduct.id, name: pdProduct.name, price: pdSelectedSizePrice });
        window.showNotification?.('Đã thêm vào yêu thích!');
    }
    localStorage.setItem('wishlist', JSON.stringify(wishlist));
}

// ========== HELPERS ==========
function getPdCategoryName(categoryId) {
    const cat = pdAllCategories.find(c => c.id === categoryId);
    return cat ? cat.name : 'Khác';
}

function showPdError(message) {
    const c = document.getElementById('productContainer');
    if (!c) return;
    c.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;padding:60px 20px;">
            <span style="font-size:4rem;display:block;margin-bottom:16px;">❌</span>
            <div style="font-size:1.5rem;font-weight:700;color:#333;">${escapeHtml(message)}</div>
            <button onclick="window.history.back()"
                style="margin-top:24px;padding:10px 24px;background:#3d2b1f;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:700;">
                Quay Lại
            </button>
        </div>`;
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
window.pdSelectSize     = pdSelectSize;
window.pdIncQty         = pdIncQty;
window.pdDecQty         = pdDecQty;
window.pdSetQty         = pdSetQty;
window.pdAddToCart      = pdAddToCart;
window.pdToggleWishlist = pdToggleWishlist;
