/**
 * CartPage.js – Shopping Cart Page Logic
 * Tích hợp API từ CartItemController
 */

const CHECKOUT_SOURCE_KEY = 'checkoutEntrySource';

function initCartPage() {
    refreshCartData();
}

// Tự thực thi nếu load trực tiếp hoặc qua SPA
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCartPage);
} else {
    initCartPage();
}

// ==================== 1. TẢI DỮ LIỆU & RENDER ====================

// --- Giỏ hàng ---
async function fetchCartData() {
    try {
        const token = sessionStorage.getItem('authToken');
        if (!token) throw new Error('No token');

        // window.cart sẽ được update từ loadCart() trong index.js,
        // ở đây chúng ta chỉ cần gọi loadCart rồi sử dụng window.cart
        await window.loadCart();
        return window.cart || [];
    } catch (e) {
        // Fallback local storage
        let saved = localStorage.getItem('cart');
        return saved ? JSON.parse(saved) : [];
    }
}

// Hàm khởi tạo được gọi từ index.js khi load trang
window.refreshCartPage = async function () {
    const listEl = document.getElementById('cartPageItems');
    if (!listEl) return;

    // Hiện thông báo đang tải
    listEl.innerHTML = `
        <div class="cart-empty-state">
            <i class="fa-solid fa-spinner fa-spin"></i> Đang tải giỏ hàng...
        </div>`;

    // Lấy dữ liệu giỏ hàng
    const currentCart = await fetchCartData() || [];

    // Nếu giỏ hàng rỗng
    if (currentCart.length === 0) {
        listEl.innerHTML = `
            <div class="cart-empty-state">
                <div style="font-size: 3rem; margin-bottom: 1rem;">🛒</div>
                <p>Giỏ hàng của bạn đang trống</p>
                <button class="btn-continue" onclick="goToMenu()" style="margin-top: 1rem;">Tiếp Tục Mua Sắm</button>
            </div>`;
        updateSummary(currentCart);
        return;
    }

    // Có sản phẩm trong giỏ hàng
    const rows = currentCart.map((item, idx) => {
        const fullImg = item.productImage && item.productImage !== '☕'
            ? (window.getFullImageUrl ? window.getFullImageUrl(item.productImage) : item.productImage)
            : '☕';

        return `
        <tr>
            <td>
                <div class="cart-product-cell">
                    <div class="cart-product-img">
                        ${fullImg.startsWith('http') || fullImg.startsWith('/') || fullImg.startsWith('Assets')
                            ? `<img src="${fullImg}" alt="${cpEsc(item.productName)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;">`
                            : `<span>${fullImg}</span>`
                        }
                    </div>
                    <div class="cart-product-info">
                        <div class="cart-product-name">${cpEsc(item.productName || 'Sản phẩm')}</div>
                    </div>
                </div>
            </td>
            <td><span class="cart-size-badge">${cpEsc(item.size || 'M')}</span></td>
            <td><div class="cart-price">${cpFmt(item.price)}</div></td>
            <td>
                <div class="cart-qty-controls">
                    <button class="qty-btn" onclick="cpUpdateQty(${idx}, ${item.quantity - 1})">−</button>
                    <span class="qty-display">${item.quantity}</span>
                    <button class="qty-btn" onclick="cpUpdateQty(${idx}, ${item.quantity + 1})">+</button>
                </div>
            </td>
            <td><div class="cart-subtotal">${cpFmt(item.price * item.quantity)}</div></td>
            <td>
                <button class="cart-btn-remove" onclick="cpRemoveItem(${idx})" title="Xóa">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </td>
        </tr>`;
    }).join('');

    listEl.innerHTML = rows;

    updateSummary(currentCart);
}

// ========== REFRESH DATA ==========
async function refreshCartData() {
    const rowsContainer = document.getElementById('cartItemsBody');
    if (rowsContainer) {
        rowsContainer.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 40px; color: #999">
                    <i class="fa-solid fa-spinner fa-spin"></i> Đang tải giỏ hàng...
                </td>
            </tr>`;
    }

    if (typeof window.loadCart === 'function') {
        await window.loadCart();
    }

    renderCart();
}

// ========== RENDER ==========
function renderCart() {
    const rowsContainer = document.getElementById('cartItemsBody');
    const emptyState    = document.getElementById('cartEmptyState'); // Note: HTML uses a table row for empty state
    const checkoutBtn   = document.getElementById('btnCheckout');
    const countEl       = document.getElementById('cartItemCount');

    if (!rowsContainer) return;

    // Lấy dữ liệu từ global cart (đã được enrich trong index.js)
    const currentCart = window.cart || [];
    
    const totalItems = currentCart.reduce((s, i) => s + i.quantity, 0);
    if (countEl) countEl.textContent = `${totalItems} món`;

    if (!currentCart.length) {
        rowsContainer.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 60px; color: #999">
                    <div style="font-size: 3rem; margin-bottom: 1rem;">🛒</div>
                    <p>Giỏ hàng của bạn đang trống</p>
                    <button class="btn-continue" onclick="goToMenu()" style="margin-top: 1rem; float: none;">Tiếp Tục Mua Sắm</button>
                </td>
            </tr>`;
        if (checkoutBtn) checkoutBtn.disabled = true;
        updateSummary(currentCart);
        return;
    }

    if (checkoutBtn) checkoutBtn.disabled = false;

    rowsContainer.innerHTML = currentCart.map((item, idx) => {
        const fullImg = item.productImage && item.productImage !== '☕' 
            ? (window.getFullImageUrl ? window.getFullImageUrl(item.productImage) : item.productImage)
            : '☕';

        return `
        <tr>
            <td>
                <div class="cart-product-cell">
                    <div class="cart-product-img">
                        ${fullImg.startsWith('http') || fullImg.startsWith('/') || fullImg.startsWith('Assets')
                            ? `<img src="${fullImg}" alt="${cpEsc(item.productName)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;">`
                            : `<span>${fullImg}</span>`
                        }
                    </div>
                    <div class="cart-product-info">
                        <div class="cart-product-name">${cpEsc(item.productName || 'Sản phẩm')}</div>
                    </div>
                </div>
            </td>
            <td><span class="cart-size-badge">${cpEsc(item.size || 'M')}</span></td>
            <td><div class="cart-price">${cpFmt(item.price)}</div></td>
            <td>
                <div class="cart-qty-controls">
                    <button class="qty-btn" onclick="cpUpdateQty(${idx}, ${item.quantity - 1})">−</button>
                    <span class="qty-display">${item.quantity}</span>
                    <button class="qty-btn" onclick="cpUpdateQty(${idx}, ${item.quantity + 1})">+</button>
                </div>
            </td>
            <td><div class="cart-subtotal">${cpFmt(item.price * item.quantity)}</div></td>
            <td>
                <button class="cart-btn-remove" onclick="cpRemoveItem(${idx})" title="Xóa">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </td>
        </tr>`;
    }).join('');

    updateSummary(currentCart);
}

// ========== UPDATE QUANTITY ==========
async function cpUpdateQty(index, newQty) {
    const currentCart = window.cart || [];
    if (index < 0 || index >= currentCart.length) return;

    const qty = Math.max(1, Math.min(parseInt(newQty) || 1, 99));
    const item = currentCart[index];

    // Cập nhật local state và render lại
    item.quantity = qty;
    if (typeof window.saveCart === 'function') {
        window.saveCart();
    } else {
        localStorage.setItem('cart', JSON.stringify(currentCart));
    }
    renderCart();
}

// ========== REMOVE ITEM ==========
async function cpRemoveItem(index) {
    let currentCart = window.cart || [];
    if (index < 0 || index >= currentCart.length) return;

    const clickedItem = currentCart[index];
    const token = sessionStorage.getItem('authToken');

    let removeIndex = index;

    // Trường hợp cartItemId chưa kịp sync sau khi add: reload cart để lấy id server trước khi DELETE.
    if (token && !clickedItem.cartItemId && typeof window.loadCart === 'function') {
        await window.loadCart();
        currentCart = window.cart || [];
        removeIndex = currentCart.findIndex((cartItem) => {
            if (clickedItem.productSizeId && cartItem.productSizeId) {
                return cartItem.productSizeId === clickedItem.productSizeId;
            }
            return cartItem.id === clickedItem.id && cartItem.size === clickedItem.size;
        });
        if (removeIndex < 0) {
            removeIndex = index;
        }
    }

    const item = currentCart[removeIndex];
    if (!item) return;
    const name = item.productName || 'Sản phẩm';

    currentCart.splice(removeIndex, 1);
    if (typeof window.saveCart === 'function') {
        window.saveCart();
    } else {
        localStorage.setItem('cart', JSON.stringify(currentCart));
    }
    renderCart();
    window.showNotification?.(`Đã xóa "${name}" khỏi giỏ!`);
}

// ========== CLEAR CART ==========
async function cpClearCart() {
    const currentCart = window.cart || [];
    if (currentCart.length === 0) return;
    
    if (!confirm('Xóa tất cả sản phẩm trong giỏ hàng?')) return;

    window.cart = [];
    if (typeof window.saveCart === 'function') {
        window.saveCart();
    } else {
        localStorage.setItem('cart', []);
    }
    renderCart();
    window.showNotification?.('Đã xóa sạch giỏ hàng!');
}

// ========== SUMMARY ==========
function updateSummary(currentCart) {
    const subtotal = currentCart.reduce((s, i) => s + (i.price * i.quantity), 0);
    const total = subtotal;

    const sub = document.getElementById('subtotalValue');
    const tot = document.getElementById('totalValue');

    if (sub) sub.textContent = cpFmt(subtotal);
    if (tot) tot.textContent = cpFmt(total);
}

// ========== NAVIGATION ==========
function goToMenu()     { window.navigateTo?.('menu'); }
function goToCheckout() {
    const currentCart = window.cart || [];
    if (!currentCart.length) { window.showNotification?.('Giỏ hàng trống!', 'error'); return; }
    sessionStorage.setItem(CHECKOUT_SOURCE_KEY, 'cartPage');
    window.navigateTo?.('checkout');
}

// ========== HELPERS ==========
function cpEsc(t) {
    const d = document.createElement('div'); d.textContent = t ?? ''; return d.innerHTML;
}
function cpFmt(v) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', minimumFractionDigits: 0 }).format(v);
}

// ========== EXPOSE ==========
window.cpUpdateQty  = cpUpdateQty;
window.cpRemoveItem = cpRemoveItem;
window.cpClearCart  = cpClearCart;
window.clearCart    = cpClearCart; // Alias cho HTML
window.goToMenu     = goToMenu;
window.goToCheckout = goToCheckout;
window.refreshCartPage = refreshCartData; // Expose for external reload
