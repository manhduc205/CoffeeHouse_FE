/**
 * CartPage.js - Shopping Cart Page Logic
 * Manages cart display, item updates, and checkout flow
 */

// ========== STATE ==========
let cart = [];

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    loadCart();
    renderCart();
});

// ========== LOAD CART FROM LOCALSTORAGE ==========
function loadCart() {
    try {
        cart = JSON.parse(localStorage.getItem('cart') || '[]');
    } catch (error) {
        console.error('Error loading cart:', error);
        cart = [];
    }
}

// ========== RENDER CART ==========
function renderCart() {
    const tbody = document.getElementById('cartItemsBody');
    if (!tbody) return;

    if (!cart || cart.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 40px;">
                    <span style="font-size: 3rem; display: block; margin-bottom: 12px;">🛒</span>
                    <div style="font-size: 1.2rem; font-weight: 700; color: #333; margin-bottom: 8px;">Giỏ hàng trống</div>
                    <div style="color: #666; margin-bottom: 24px;">Vui lòng thêm sản phẩm trước khi thanh toán</div>
                    <button class="btn-back" onclick="goToMenu()" style="display: inline-block;">Tiếp Tục Mua Sắm</button>
                </td>
            </tr>
        `;
        document.getElementById('btnCheckout').disabled = true;
        document.getElementById('btnClearCart').disabled = true;
        return;
    }

    tbody.innerHTML = cart.map((item, index) => `
        <tr>
            <td>
                <div class="item-name">${escapeHtml(item.name)}</div>
                <div class="item-size">☕</div>
            </td>
            <td>${item.size}</td>
            <td class="item-price">${formatCurrency(item.price)}</td>
            <td>
                <div class="item-quantity">
                    <button class="qty-btn" onclick="updateQuantity(${index}, ${item.quantity - 1})">−</button>
                    <input type="number" class="qty-input" value="${item.quantity}" onchange="updateQuantity(${index}, this.value)" min="1">
                    <button class="qty-btn" onclick="updateQuantity(${index}, ${item.quantity + 1})">+</button>
                </div>
            </td>
            <td class="item-total">${formatCurrency(item.price * item.quantity)}</td>
            <td>
                <button class="btn-remove" onclick="removeFromCart(${index})">Xóa</button>
            </td>
        </tr>
    `).join('');

    updateSummary();
    document.getElementById('btnCheckout').disabled = false;
    document.getElementById('btnClearCart').disabled = false;
}

// ========== UPDATE QUANTITY ==========
function updateQuantity(index, newQuantity) {
    const quantity = Math.max(1, Math.min(parseInt(newQuantity) || 1, 100));

    if (index >= 0 && index < cart.length) {
        cart[index].quantity = quantity;
        localStorage.setItem('cart', JSON.stringify(cart));
        renderCart();
    }
}

// ========== REMOVE FROM CART ==========
function removeFromCart(index) {
    if (index >= 0 && index < cart.length) {
        const itemName = cart[index].name;
        cart.splice(index, 1);
        localStorage.setItem('cart', JSON.stringify(cart));
        renderCart();
        showNotification(`Đã xóa ${itemName} khỏi giỏ hàng!`);
    }
}

// ========== CLEAR CART ==========
function clearCart() {
    if (!confirm('Bạn có chắc chắn muốn xóa tất cả sản phẩm?')) return;

    cart = [];
    localStorage.removeItem('cart');
    renderCart();
    showNotification('Đã xóa tất cả sản phẩm!');
}

// ========== UPDATE SUMMARY ==========
function updateSummary() {
    const subtotal = calculateSubtotal();
    const shipping = 30000;
    const total = subtotal + shipping;

    document.getElementById('subtotalValue').textContent = formatCurrency(subtotal);
    document.getElementById('shippingValue').textContent = formatCurrency(shipping);
    document.getElementById('totalValue').textContent = formatCurrency(total);
}

// ========== CALCULATE SUBTOTAL ==========
function calculateSubtotal() {
    return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
}

// ========== APPLY PROMO CODE ==========
function applyPromo() {
    const promoCode = document.getElementById('promoCode').value.trim().toUpperCase();

    if (!promoCode) {
        showNotification('Vui lòng nhập mã khuyến mãi!', 'error');
        return;
    }

    // Mock promo codes
    const promoCodes = {
        'WELCOME10': 0.10,
        'SAVE20': 0.20,
        'COFFEE50': 50000
    };

    if (promoCodes[promoCode]) {
        showNotification(`Mã khuyến mãi ${promoCode} hợp lệ!`, 'success');
    } else {
        showNotification('Mã khuyến mãi không hợp lệ!', 'error');
    }
}

// ========== GO TO MENU ==========
function goToMenu() {
    // Navigate to menu page
    window.location.href = './MenuPage.html';
}

// ========== GO TO CHECKOUT ==========
function goToCheckout() {
    if (cart.length === 0) {
        alert('Giỏ hàng trống!');
        return;
    }

    window.location.href = './CheckoutPage.html';
}

// ========== SHOW NOTIFICATION ==========
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    const bgColor = type === 'error' ? 'linear-gradient(135deg, #f56565, #e53e3e)' :
                    type === 'success' ? 'linear-gradient(135deg, #B6DA9F, #9FC885)' :
                    'linear-gradient(135deg, #4299e1, #3182ce)';

    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${bgColor};
        color: white;
        padding: 16px 24px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 9999;
        animation: slideIn 0.3s ease;
        font-weight: 600;
    `;
    notification.textContent = message;

    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from { opacity: 0; transform: translateX(100px); }
            to { opacity: 1; transform: translateX(0); }
        }
    `;
    document.head.appendChild(style);
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// ========== UTILITY FUNCTIONS ==========
function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}
