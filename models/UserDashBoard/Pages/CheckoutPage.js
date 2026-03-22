/**
 * CheckoutPage.js - Checkout Page Logic
 * Handles customer info, shipping, payment method selection, and order submission
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const ORDERS_ENDPOINT = `${API_BASE_URL}/orders`;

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

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    loadCartItems();
    initializeEventListeners();
    renderOrderSummary();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Form inputs
    document.getElementById('firstName')?.addEventListener('change', (e) => {
        formData.firstName = e.target.value;
    });
    document.getElementById('lastName')?.addEventListener('change', (e) => {
        formData.lastName = e.target.value;
    });
    document.getElementById('email')?.addEventListener('change', (e) => {
        formData.email = e.target.value;
    });
    document.getElementById('phone')?.addEventListener('change', (e) => {
        formData.phone = e.target.value;
    });
    document.getElementById('address')?.addEventListener('change', (e) => {
        formData.address = e.target.value;
    });
    document.getElementById('city')?.addEventListener('change', (e) => {
        formData.city = e.target.value;
    });
    document.getElementById('district')?.addEventListener('change', (e) => {
        formData.district = e.target.value;
    });
    document.getElementById('ward')?.addEventListener('change', (e) => {
        formData.ward = e.target.value;
    });
    document.getElementById('notes')?.addEventListener('change', (e) => {
        formData.notes = e.target.value;
    });

    // Payment method
    document.querySelectorAll('input[name="paymentMethod"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            formData.paymentMethod = e.target.value;
        });
    });

    // Form submission
    document.getElementById('checkoutForm')?.addEventListener('submit', handleCheckoutSubmit);

    // Back button
    document.getElementById('btnBack')?.addEventListener('click', goBackToCart);
}

// ========== LOAD CART ITEMS ==========
function loadCartItems() {
    try {
        const cart = JSON.parse(localStorage.getItem('cart') || '[]');
        cartItems = cart;

        if (cartItems.length === 0) {
            showEmptyCart();
        } else {
            renderOrderSummary();
        }
    } catch (error) {
        console.error('Error loading cart items:', error);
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
                <div style="font-size: 1.5rem; font-weight: 700; color: #333; margin-bottom: 8px;">Giỏ hàng trống</div>
                <div style="color: #666; margin-bottom: 24px;">Vui lòng thêm sản phẩm trước khi tiến hành thanh toán</div>
                <button class="btn-back" onclick="goBackToCart()" style="background: linear-gradient(135deg, #B6DA9F, #9FC885); color: white;">Quay Lại Thực Đơn</button>
            </div>
        `;
    }
}

// ========== RENDER ORDER SUMMARY ==========
function renderOrderSummary() {
    const container = document.getElementById('summaryItems');
    if (!container) return;

    if (cartItems.length === 0) {
        container.innerHTML = '<div style="text-align: center; color: #666; padding: 20px;">Không có sản phẩm</div>';
        return;
    }

    container.innerHTML = cartItems.map(item => `
        <div class="summary-item">
            <div>
                <div class="summary-item-name">${escapeHtml(item.name)}</div>
                <div class="summary-item-qty">${item.size} × ${item.quantity}</div>
            </div>
            <div class="summary-item-price">${formatCurrency(item.price * item.quantity)}</div>
        </div>
    `).join('');

    updateSummaryTotals();
}

// ========== UPDATE SUMMARY TOTALS ==========
function updateSummaryTotals() {
    const subtotal = calculateSubtotal();
    const shipping = 30000; // Fixed shipping cost
    const total = subtotal + shipping;

    document.getElementById('subtotal').textContent = formatCurrency(subtotal);
    document.getElementById('shipping').textContent = formatCurrency(shipping);
    document.getElementById('total').textContent = formatCurrency(total);
}

// ========== CALCULATE SUBTOTAL ==========
function calculateSubtotal() {
    return cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
}

// ========== VALIDATE FORM ==========
function validateForm() {
    const errors = [];

    if (!formData.firstName.trim()) errors.push('firstName');
    if (!formData.lastName.trim()) errors.push('lastName');
    if (!formData.email.trim() || !isValidEmail(formData.email)) errors.push('email');
    if (!formData.phone.trim()) errors.push('phone');
    if (!formData.address.trim()) errors.push('address');
    if (!formData.city.trim()) errors.push('city');

    // Clear previous errors
    document.querySelectorAll('.form-input.error, .form-select.error').forEach(el => {
        el.classList.remove('error');
    });
    document.querySelectorAll('.form-error').forEach(el => el.remove());

    // Show new errors
    errors.forEach(fieldName => {
        const input = document.getElementById(fieldName);
        if (input) {
            input.classList.add('error');
            const errorMsg = document.createElement('div');
            errorMsg.className = 'form-error';
            errorMsg.textContent = 'Trường này không được để trống';
            input.parentElement.appendChild(errorMsg);
        }
    });

    return errors.length === 0;
}

// ========== IS VALID EMAIL ==========
function isValidEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

// ========== HANDLE CHECKOUT SUBMIT ==========
async function handleCheckoutSubmit(e) {
    e.preventDefault();

    if (!validateForm()) {
        showNotification('Vui lòng điền đầy đủ thông tin!', 'error');
        return;
    }

    if (cartItems.length === 0) {
        showNotification('Giỏ hàng trống!', 'error');
        return;
    }

    try {
        // Get user ID from localStorage
        const userId = localStorage.getItem('userId') || 1;

        const orderPayload = {
            customerId: userId,
            customerName: `${formData.firstName} ${formData.lastName}`,
            email: formData.email,
            phone: formData.phone,
            address: `${formData.address}, ${formData.ward}, ${formData.district}, ${formData.city}`,
            notes: formData.notes,
            paymentMethod: formData.paymentMethod,
            items: cartItems.map(item => ({
                productId: item.id,
                quantity: item.quantity,
                price: item.price,
                size: item.size
            })),
            totalAmount: calculateSubtotal() + 30000,
            status: 'PENDING',
            paymentStatus: 'UNPAID'
        };

        const response = await fetch(ORDERS_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(orderPayload)
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const result = await response.json();

        // Save order ID
        localStorage.setItem('lastOrderId', result.id);

        // Clear cart
        localStorage.removeItem('cart');

        showNotification('Đặt hàng thành công!', 'success');

        // Redirect to order success page
        setTimeout(() => {
            window.location.href = './Pages/OrderSuccess.html';
        }, 1500);

    } catch (error) {
        console.error('Error submitting order:', error);
        showNotification('Có lỗi xảy ra khi đặt hàng!', 'error');
    }
}

// ========== GO BACK TO CART ==========
function goBackToCart() {
    if (confirm('Bạn có chắc chắn muốn quay lại? Những thay đổi sẽ được lưu lại.')) {
        // Could redirect to cart page or previous page
        window.history.back();
    }
}

// ========== SHOW NOTIFICATION ==========
function showNotification(message, type = 'info') {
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
