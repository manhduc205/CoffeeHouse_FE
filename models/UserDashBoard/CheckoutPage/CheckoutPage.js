/**
 * CheckoutPage.js - Checkout Page Logic
 * Handles customer info, shipping, payment method selection, and order submission
 */

// ========== API CONFIGURATION ==========
const CHECKOUT_API_BASE = window.API_BASE_URL || 'http://localhost:8080/api';
const ORDERS_ENDPOINT = `${CHECKOUT_API_BASE}/orders`;
const SHIPPING_FEE = 30000;

// ========== STATE ==========
let cartItems = [];
let formData = {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    district: '',
    ward: '',
    notes: '',
    paymentMethod: 'cash'
};

const formatCurrencySafe = (value) => {
    if (typeof window.formatCurrency === 'function') return window.formatCurrency(value);
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
};

const escapeHtmlSafe = (text) => {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(text);
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
};

// ========== INITIALIZATION ==========
function initCheckoutPage() {
    loadCartItems();
    prefillCustomerInfo();
    initializeEventListeners();
    renderOrderSummary();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCheckoutPage);
} else {
    initCheckoutPage();
}

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    document.querySelectorAll('input[name="paymentMethod"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            document.querySelectorAll('.payment-option').forEach(opt => opt.classList.remove('selected'));
            e.target.closest('.payment-option')?.classList.add('selected');
            formData.paymentMethod = e.target.value;
        });
        if (radio.checked) {
            radio.closest('.payment-option')?.classList.add('selected');
        }
    });

    document.getElementById('checkoutForm')?.addEventListener('submit', handleCheckoutSubmit);
    document.getElementById('btnBack')?.addEventListener('click', () => goBackToCart());
}

// ========== LOAD CART ITEMS ==========
function loadCartItems() {
    try {
        cartItems = JSON.parse(localStorage.getItem('cart') || '[]');
    } catch (error) {
        console.error('Error parsing cart items:', error);
        cartItems = [];
    }

    if (!cartItems || cartItems.length === 0) {
        showEmptyCart();
    }
}

// ========== SHOW EMPTY CART ==========
function showEmptyCart() {
    const form = document.getElementById('checkoutForm');
    if (form) {
        form.innerHTML = `
            <div style="text-align: center; padding: 60px 20px;">
                <div style="font-size: 3rem; margin-bottom: 16px;">🛒</div>
                <div style="font-size: 1.4rem; font-weight: 700; color: #333; margin-bottom: 8px;">Giỏ hàng trống</div>
                <div style="color: #666; margin-bottom: 24px;">Vui lòng thêm sản phẩm trước khi tiếp tục thanh toán.</div>
                <button type="button" class="btn-submit" onclick="goToMenuPage()" style="max-width: 240px;">Quay lại menu</button>
            </div>
        `;
    }

    const summary = document.getElementById('summaryItems');
    if (summary) {
        summary.innerHTML = '<div class="summary-empty">Không có sản phẩm nào.</div>';
    }

    updateSummaryTotals();
}

// ========== PREFILL USER INFO ==========
function prefillCustomerInfo() {
    try {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        if (user.fullname) {
            const parts = user.fullname.trim().split(' ');
            formData.lastName = parts.pop() || '';
            formData.firstName = parts.join(' ') || formData.lastName;
        }
        formData.email = user.email || '';
        formData.phone = user.phone || '';

        document.getElementById('firstName') && (document.getElementById('firstName').value = formData.firstName);
        document.getElementById('lastName') && (document.getElementById('lastName').value = formData.lastName);
        document.getElementById('email') && (document.getElementById('email').value = formData.email);
        document.getElementById('phone') && (document.getElementById('phone').value = formData.phone);
    } catch (error) {
        console.warn('Không thể tự động điền thông tin người dùng:', error);
    }
}

// ========== SYNC FORM DATA ==========
function syncFormData() {
    formData = {
        firstName: document.getElementById('firstName')?.value.trim() || '',
        lastName: document.getElementById('lastName')?.value.trim() || '',
        email: document.getElementById('email')?.value.trim() || '',
        phone: document.getElementById('phone')?.value.trim() || '',
        address: document.getElementById('address')?.value.trim() || '',
        city: document.getElementById('city')?.value.trim() || '',
        district: document.getElementById('district')?.value.trim() || '',
        ward: document.getElementById('ward')?.value.trim() || '',
        notes: document.getElementById('notes')?.value.trim() || '',
        paymentMethod: document.querySelector('input[name="paymentMethod"]:checked')?.value || 'cash'
    };
}

// ========== RENDER ORDER SUMMARY ==========
function renderOrderSummary() {
    const container = document.getElementById('summaryItems');
    if (!container) return;

    if (!cartItems || cartItems.length === 0) {
        container.innerHTML = '<div class="summary-empty">Không có sản phẩm nào.</div>';
        updateSummaryTotals();
        return;
    }

    container.innerHTML = cartItems.map(item => {
        const name = escapeHtmlSafe(item.productName || item.name || 'Sản phẩm');
        const size = escapeHtmlSafe(item.size || 'M');
        const quantity = item.quantity || 1;
        const price = item.price || 0;
        return `
            <div class="summary-item">
                <div>
                    <div class="summary-item-name">${name}</div>
                    <div class="summary-item-qty">${size} × ${quantity}</div>
                </div>
                <div class="summary-item-price">${formatCurrencySafe(price * quantity)}</div>
            </div>
        `;
    }).join('');

    updateSummaryTotals();
}

// ========== UPDATE SUMMARY TOTALS ==========
function updateSummaryTotals() {
    const subtotal = calculateSubtotal();
    const shipping = cartItems.length ? SHIPPING_FEE : 0;
    const total = subtotal + shipping;

    if (document.getElementById('subtotal')) {
        document.getElementById('subtotal').textContent = formatCurrencySafe(subtotal);
    }
    if (document.getElementById('shipping')) {
        document.getElementById('shipping').textContent = formatCurrencySafe(shipping);
    }
    if (document.getElementById('total')) {
        document.getElementById('total').textContent = formatCurrencySafe(total);
    }
}

// ========== CALCULATE SUBTOTAL ==========
function calculateSubtotal() {
    if (!cartItems || cartItems.length === 0) return 0;
    return cartItems.reduce((sum, item) => sum + ((item.price || 0) * (item.quantity || 1)), 0);
}

// ========== VALIDATE FORM ==========
function validateForm() {
    const errors = [];

    if (!formData.firstName) errors.push('firstName');
    if (!formData.lastName) errors.push('lastName');
    if (!formData.email || !isValidEmail(formData.email)) errors.push('email');
    if (!formData.phone) errors.push('phone');
    if (!formData.address) errors.push('address');
    if (!formData.city) errors.push('city');

    document.querySelectorAll('.form-input.error, .form-textarea.error').forEach(el => el.classList.remove('error'));
    document.querySelectorAll('.form-error').forEach(el => el.remove());

    errors.forEach(fieldName => {
        const input = document.getElementById(fieldName);
        if (input) {
            input.classList.add('error');
            const errorMsg = document.createElement('div');
            errorMsg.className = 'form-error';
            errorMsg.textContent = fieldName === 'email' ? 'Email không hợp lệ' : 'Trường này không được để trống';
            input.parentElement.appendChild(errorMsg);
        }
    });

    return errors.length === 0;
}

function isValidEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

// ========== HANDLE CHECKOUT SUBMIT ==========
async function handleCheckoutSubmit(event) {
    event.preventDefault();
    syncFormData();

    if (cartItems.length === 0) {
        showCheckoutToast('Giỏ hàng trống!', 'error');
        return;
    }

    if (!validateForm()) {
        showCheckoutToast('Vui lòng điền đầy đủ thông tin!', 'error');
        return;
    }

    const addressParts = [formData.address, formData.ward, formData.district, formData.city]
        .filter(Boolean)
        .join(', ');

    const payload = {
        customerName: `${formData.firstName} ${formData.lastName}`.trim(),
        email: formData.email,
        phone: formData.phone,
        address: addressParts,
        notes: formData.notes || null,
        paymentMethod: formData.paymentMethod.toUpperCase(),
        items: cartItems.map(item => ({
            productId: item.id || item.productId,
            quantity: item.quantity,
            price: item.price,
            size: item.size
        })),
        totalAmount: calculateSubtotal() + (cartItems.length ? SHIPPING_FEE : 0),
        status: 'PENDING',
        paymentStatus: formData.paymentMethod === 'cash' ? 'UNPAID' : 'PAID'
    };

    const token = localStorage.getItem('authToken');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    try {
        const response = await fetch(ORDERS_ENDPOINT, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `HTTP error ${response.status}`);
        }

        const result = await response.json();
        localStorage.setItem('lastOrderId', result.id || result.orderId || '');
        localStorage.removeItem('cart');
        showCheckoutToast('Đặt hàng thành công! Đang chuyển đến trang xác nhận.', 'success');

        setTimeout(() => {
            navigateToRoute('orderSuccess', '../OrderSuccess/OrderSuccess.html');
        }, 1200);
    } catch (error) {
        console.error('Error submitting order:', error);
        showCheckoutToast(error.message || 'Có lỗi xảy ra khi đặt hàng!', 'error');
    }
}

// ========== NAVIGATION HELPERS ==========
function navigateToRoute(routeKey, fallbackPath) {
    if (typeof window.navigateTo === 'function') {
        window.navigateTo(routeKey);
        return;
    }
    const fallback = fallbackPath || (window.PAGE_ROUTES && window.PAGE_ROUTES[routeKey]);
    if (fallback) {
        window.location.href = fallback;
    }
}

function goBackToCart() {
    navigateToRoute('cart', '../CartPage/CartPage.html');
}

function goToMenuPage() {
    navigateToRoute('menu', '../MenuPage/MenuPage.html');
}

// ========== TOAST ==========
function showCheckoutToast(message, type = 'info') {
    const colors = {
        error: 'linear-gradient(135deg, #f56565, #e53e3e)',
        success: 'linear-gradient(135deg, #B6DA9F, #9FC885)',
        info: 'linear-gradient(135deg, #4299e1, #3182ce)'
    };

    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${colors[type] || colors.info};
        color: #fff;
        padding: 16px 24px;
        border-radius: 10px;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
        z-index: 4000;
        font-weight: 600;
        animation: checkoutToastIn 0.3s ease;
    `;
    toast.textContent = message;

    const animationStyle = document.createElement('style');
    animationStyle.textContent = `
        @keyframes checkoutToastIn {
            from { opacity: 0; transform: translateY(-10px); }
            to { opacity: 1; transform: translateY(0); }
        }
    `;
    document.head.appendChild(animationStyle);
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.transition = 'opacity 0.3s ease';
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}
