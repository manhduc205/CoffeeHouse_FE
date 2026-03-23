/**
 * CartPage.js – Shopping Cart Page Logic
 * Tự gọi API /cart-items/{id} qua window.fetchWithAuth
 */

let localCart = [];

function initCartPage() {
    loadLocalCart();
    renderCart();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCartPage);
} else {
    initCartPage();
}

// ========== LOAD ==========
function loadLocalCart() {
    try { localCart = JSON.parse(localStorage.getItem('cart') || '[]'); }
    catch { localCart = []; }
}

function saveLocalCart() {
    localStorage.setItem('cart', JSON.stringify(localCart));
    if (window.cart !== undefined) window.cart = localCart;
    if (typeof window.updateCartBadge === 'function') window.updateCartBadge();
}

// ========== RENDER ==========
function renderCart() {
    const rowsContainer = document.getElementById('cartItemsBody');
    const emptyState    = document.getElementById('cartEmptyState');
    const itemsFoot     = document.getElementById('cartItemsFoot');
    const checkoutBtn   = document.getElementById('btnCheckout');
    const countEl       = document.getElementById('cartItemCount');

    if (!rowsContainer) return;

    const total = localCart.reduce((s, i) => s + i.quantity, 0);
    if (countEl) countEl.textContent = `${total} món`;

    if (!localCart.length) {
        rowsContainer.innerHTML = '';
        if (emptyState)  emptyState.style.display = 'flex';
        if (itemsFoot)   itemsFoot.style.display  = 'none';
        if (checkoutBtn) checkoutBtn.disabled = true;
        updateSummary();
        return;
    }

    if (emptyState)  emptyState.style.display = 'none';
    if (itemsFoot)   itemsFoot.style.display  = 'flex';
    if (checkoutBtn) checkoutBtn.disabled = false;

    rowsContainer.innerHTML = localCart.map((item, idx) => `
        <div class="cart-row">
            <div class="cart-row__icon">
                ${item.productImage && item.productImage.startsWith('http')
                    ? `<img src="${item.productImage}" alt="${cpEsc(item.productName)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;">`
                    : (item.productImage || '☕')
                }
            </div>
            <div class="cart-row__info">
                <div class="cart-row__name">${cpEsc(item.productName || 'Sản phẩm')}</div>
                <span class="cart-row__size">${cpEsc(item.size || 'M')}</span>
                <div class="cart-row__price">${cpFmt(item.price)} / ly</div>
            </div>
            <div class="cart-row__controls">
                <button class="qty-btn" onclick="cpUpdateQty(${idx}, ${item.quantity - 1})">−</button>
                <span class="qty-display">${item.quantity}</span>
                <button class="qty-btn" onclick="cpUpdateQty(${idx}, ${item.quantity + 1})">+</button>
            </div>
            <div class="cart-row__subtotal">${cpFmt(item.price * item.quantity)}</div>
            <button class="cart-row__remove" onclick="cpRemoveItem(${idx})" title="Xóa">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>`).join('');

    updateSummary();
}

// ========== UPDATE QUANTITY ==========
async function cpUpdateQty(index, newQty) {
    const qty = Math.max(1, Math.min(parseInt(newQty) || 1, 99));
    if (index < 0 || index >= localCart.length) return;

    const item = localCart[index];
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    // Gọi PUT /cart-items/{cartItemId} nếu có token và cartItemId
    if (item.cartItemId && typeof window.fetchWithAuth === 'function') {
        try {
            await window.fetchWithAuth(`/cart-items/${item.cartItemId}`, {
                method: 'PUT',
                body: JSON.stringify({
                    userId:        item.userId || user.id,
                    productSizeId: item.productSizeId,
                    quantity:      qty,
                }),
            });
        } catch (err) {
            console.warn('[CartPage] PUT /cart-items failed:', err);
        }
    }

    localCart[index].quantity = qty;
    saveLocalCart();
    renderCart();
}

// ========== REMOVE ITEM ==========
async function cpRemoveItem(index) {
    if (index < 0 || index >= localCart.length) return;
    const item = localCart[index];
    const name = item.productName || 'Sản phẩm';

    // Gọi DELETE /cart-items/{cartItemId} nếu có token và cartItemId
    if (item.cartItemId && typeof window.fetchWithAuth === 'function') {
        try {
            await window.fetchWithAuth(`/cart-items/${item.cartItemId}`, {
                method: 'DELETE',
            });
        } catch (err) {
            console.warn('[CartPage] DELETE /cart-items failed:', err);
        }
    }

    localCart.splice(index, 1);
    saveLocalCart();
    renderCart();
    window.showNotification?.(`Đã xóa "${name}" khỏi giỏ!`);
}

// ========== CLEAR CART ==========
async function cpClearCart() {
    if (!confirm('Xóa tất cả sản phẩm trong giỏ hàng?')) return;
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    // Gọi DELETE /cart-items/user/{userId}
    if (user.id && typeof window.fetchWithAuth === 'function') {
        try {
            await window.fetchWithAuth(`/cart-items/user/${user.id}`, {
                method: 'DELETE',
            });
        } catch (err) {
            console.warn('[CartPage] DELETE /cart-items/user failed:', err);
        }
    }

    localCart = [];
    saveLocalCart();
    renderCart();
}

// ========== SUMMARY ==========
function updateSummary() {
    const subtotal = localCart.reduce((s, i) => s + i.price * i.quantity, 0);
    const shipping = 0;
    const total    = subtotal + shipping;

    const sub = document.getElementById('subtotalValue');
    const shp = document.getElementById('shippingValue');
    const tot = document.getElementById('totalValue');

    if (sub) sub.textContent = cpFmt(subtotal);
    if (shp) { shp.textContent = shipping > 0 ? cpFmt(shipping) : 'Miễn phí'; shp.className = shipping > 0 ? '' : 'shipping-free'; }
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
    if (!localCart.length) { window.showNotification?.('Giỏ hàng trống!', 'error'); return; }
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
window.applyPromo   = applyPromo;
window.goToMenu     = goToMenu;
window.goToCheckout = goToCheckout;
