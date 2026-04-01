/**
 * CartPage.js – Shopping Cart Page Logic
 * Tích hợp API từ CartItemController
 */

function initCartPage() {
    refreshCartData();
}

// Tự thực thi nếu load trực tiếp hoặc qua SPA
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCartPage);
} else {
    initCartPage();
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

    // Nếu đã đăng nhập và có cartItemId, gọi API PUT /cart-items/{id}
    if (item.cartItemId && typeof window.fetchWithAuth === 'function') {
        try {
            await window.fetchWithAuth(`/cart-items/${item.cartItemId}`, {
                method: 'PUT',
                body: JSON.stringify({
                    quantity: qty,
                }),
            });
        } catch (err) {
            console.error('[CartPage] PUT /cart-items failed:', err);
            window.showNotification?.('Không thể cập nhật số lượng!', 'error');
            return;
        }
    }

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
    const currentCart = window.cart || [];
    if (index < 0 || index >= currentCart.length) return;
    
    const item = currentCart[index];
    const name = item.productName || 'Sản phẩm';

    if (item.cartItemId && typeof window.fetchWithAuth === 'function') {
        try {
            await window.fetchWithAuth(`/cart-items/${item.cartItemId}`, {
                method: 'DELETE',
            });
        } catch (err) {
            console.error('[CartPage] DELETE /cart-items failed:', err);
            window.showNotification?.('Không thể xóa sản phẩm!', 'error');
            return;
        }
    }

    currentCart.splice(index, 1);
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

    if (typeof window.fetchWithAuth === 'function' && sessionStorage.getItem('authToken')) {
        try {
            await window.fetchWithAuth(`/cart-items/clearCart`, {
                method: 'DELETE',
            });
        } catch (err) {
            console.error('[CartPage] DELETE /cart-items/clearCart failed:', err);
            window.showNotification?.('Không thể xóa giỏ hàng!', 'error');
            return;
        }
    }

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
    const shipping = subtotal > 0 ? 30000 : 0; // Giả định phí ship 30k
    const total    = subtotal + shipping;

    const sub = document.getElementById('subtotalValue');
    const shp = document.getElementById('shippingValue');
    const tot = document.getElementById('totalValue');

    if (sub) sub.textContent = cpFmt(subtotal);
    if (shp) shp.textContent = subtotal > 0 ? cpFmt(shipping) : '0 ₫';
    if (tot) tot.textContent = cpFmt(total);
}

// ========== PROMO ==========
function applyPromo() {
    const code = document.getElementById('promoCode')?.value.trim().toUpperCase();
    if (!code) { window.showNotification?.('Vui lòng nhập mã khuyến mãi!', 'error'); return; }
    const valid = { 'WELCOME10': 10, 'SAVE20': 20, 'COFFEE50': 50 };
    if (valid[code]) window.showNotification?.(`✅ Mã "${code}" hợp lệ! Giảm ${valid[code]}%`);
    else             window.showNotification?.('❌ Mã khuyến mãi không hợp lệ!', 'error');
}

// ========== NAVIGATION ==========
function goToMenu()     { window.navigateTo?.('menu'); }
function goToCheckout() {
    const currentCart = window.cart || [];
    if (!currentCart.length) { window.showNotification?.('Giỏ hàng trống!', 'error'); return; }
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
window.applyPromo   = applyPromo;
window.goToMenu     = goToMenu;
window.goToCheckout = goToCheckout;
window.refreshCartPage = refreshCartData; // Expose for external reload
