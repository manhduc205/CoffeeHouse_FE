/**
 * CartPage.js – Shopping Cart Page Logic (Updated for card-row layout)
 */

let localCart = [];

function initCartPage() {
    loadCart();
    renderCart();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCartPage);
} else {
    initCartPage();
}

function loadCart() {
    try { localCart = JSON.parse(localStorage.getItem('cart') || '[]'); }
    catch { localCart = []; }
}

function saveLocalCart() {
    localStorage.setItem('cart', JSON.stringify(localCart));
    if (typeof window.updateCartBadge === 'function') window.updateCartBadge();
}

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
        if (emptyState) emptyState.style.display = 'flex';
        if (itemsFoot)  itemsFoot.style.display  = 'none';
        if (checkoutBtn) checkoutBtn.disabled = true;
        updateSummary();
        return;
    }

    if (emptyState) emptyState.style.display = 'none';
    if (itemsFoot)  itemsFoot.style.display  = 'flex';
    if (checkoutBtn) checkoutBtn.disabled = false;

    rowsContainer.innerHTML = localCart.map((item, idx) => `
        <div class="cart-row">
            <div class="cart-row__icon">${item.productImage || '☕'}</div>
            <div class="cart-row__info">
                <div class="cart-row__name">${escapeHtml(item.productName || item.name || 'Sản phẩm')}</div>
                <span class="cart-row__size">${escapeHtml(item.size || 'M')}</span>
                <div class="cart-row__price">${formatCurrency(item.price)} / ly</div>
            </div>
            <div class="cart-row__controls">
                <button class="qty-btn" onclick="updateQuantity(${idx}, ${item.quantity - 1})">−</button>
                <span class="qty-display">${item.quantity}</span>
                <button class="qty-btn" onclick="updateQuantity(${idx}, ${item.quantity + 1})">+</button>
            </div>
            <div class="cart-row__subtotal">${formatCurrency(item.price * item.quantity)}</div>
            <button class="cart-row__remove" onclick="removeItemFromCart(${idx})" title="Xóa">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
    `).join('');

    updateSummary();
}

function updateQuantity(index, newQty) {
    const qty = Math.max(1, Math.min(parseInt(newQty) || 1, 99));
    if (index >= 0 && index < localCart.length) {
        localCart[index].quantity = qty;
        saveLocalCart();
        renderCart();
    }
}

function removeItemFromCart(index) {
    if (index >= 0 && index < localCart.length) {
        const name = localCart[index].productName || 'Sản phẩm';
        localCart.splice(index, 1);
        saveLocalCart();
        renderCart();
        if (typeof window.showNotification === 'function') {
            window.showNotification(`Đã xóa "${name}" khỏi giỏ!`);
        }
    }
}

function clearCart() {
    if (!confirm('Xóa tất cả sản phẩm trong giỏ hàng?')) return;
    localCart = [];
    saveLocalCart();
    renderCart();
}

function updateSummary() {
    const subtotal = localCart.reduce((s, i) => s + i.price * i.quantity, 0);
    const shipping = subtotal > 0 ? 0 : 0; // free shipping promo
    const total    = subtotal + shipping;

    const sub = document.getElementById('subtotalValue');
    const shp = document.getElementById('shippingValue');
    const tot = document.getElementById('totalValue');

    if (sub) sub.textContent = formatCurrency(subtotal);
    if (shp) { shp.textContent = shipping > 0 ? formatCurrency(shipping) : 'Miễn phí'; shp.className = shipping > 0 ? '' : 'shipping-free'; }
    if (tot) tot.textContent = formatCurrency(total);
}

function applyPromo() {
    const code = document.getElementById('promoCode')?.value.trim().toUpperCase();
    if (!code) { showLocalNotification('Vui lòng nhập mã khuyến mãi!', 'error'); return; }
    const valid = { 'WELCOME10': true, 'SAVE20': true, 'COFFEE50': true };
    if (valid[code]) { showLocalNotification(`✅ Mã "${code}" hợp lệ!`); }
    else { showLocalNotification('❌ Mã khuyến mãi không hợp lệ!', 'error'); }
}

function goToMenu() { if (window.navigateTo) window.navigateTo('menu'); }
function goToCheckout() {
    if (!localCart.length) { showLocalNotification('Giỏ hàng trống!', 'error'); return; }
    if (window.navigateTo) window.navigateTo('checkout');
}

function showLocalNotification(msg, type = 'success') {
    if (typeof window.showNotification === 'function') { window.showNotification(msg, type); return; }
}

// Helpers (fallback if not on shell)
function escapeHtml(t) {
    const d = document.createElement('div'); d.textContent = t ?? ''; return d.innerHTML;
}
function formatCurrency(v) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', minimumFractionDigits: 0 }).format(v);
}
