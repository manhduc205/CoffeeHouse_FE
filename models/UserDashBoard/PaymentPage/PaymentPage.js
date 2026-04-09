/**
 * PaymentPage.js - Payment Method Selection Logic
 * Handles payment method selection and confirmation
 */

// ========== STATE ==========
let selectedPaymentMethod = 'cash';
let orderTotal = 0;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    loadOrderData();
    renderPaymentMethods();
    initializeEventListeners();
});

// ========== LOAD ORDER DATA ==========
function loadOrderData() {
    try {
        const cart = JSON.parse(localStorage.getItem('cart') || '[]');
        const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        orderTotal = subtotal + 30000;

        document.getElementById('paymentAmount').textContent = formatCurrency(orderTotal);
        document.getElementById('amountSubtotal').textContent = formatCurrency(subtotal);
    } catch (error) {
        console.error('Error loading order data:', error);
    }
}

// ========== RENDER PAYMENT METHODS ==========
function renderPaymentMethods() {
    const container = document.getElementById('paymentMethodsList');
    if (!container) return;

    const methods = [
        {
            id: 'cash',
            name: 'Thanh Toán Tiền Mặt',
            description: 'Thanh toán khi nhận hàng',
            icon: '💵',
            fee: '0 ₫'
        },
        {
            id: 'card',
            name: 'Thẻ Tín Dụng / Ghi Nợ',
            description: 'Visa, Mastercard, JCB',
            icon: '💳',
            fee: '0 ₫'
        },
        {
            id: 'bank',
            name: 'Chuyển Khoản Ngân Hàng',
            description: 'Chuyển tiền vào tài khoản ngân hàng',
            icon: '🏦',
            fee: '0 ₫'
        },
        {
            id: 'wallet',
            name: 'Ví Điện Tử',
            description: 'ZaloPay, MoMo, GCash',
            icon: '📱',
            fee: '0 ₫'
        }
    ];

    container.innerHTML = methods.map(method => `
        <label class="payment-method">
            <input type="radio" name="paymentMethod" value="${method.id}" ${method.id === 'cash' ? 'checked' : ''} onchange="selectPaymentMethod('${method.id}')">
            <div class="method-label">
                <div class="method-icon">${method.icon}</div>
                <div class="method-info">
                    <div class="method-name">${method.name}</div>
                    <div class="method-description">${method.description}</div>
                    <div class="method-fee">Phí: ${method.fee}</div>
                </div>
                <div class="method-radio"></div>
            </div>
        </label>
    `).join('');
}

// ========== INITIALIZE EVENT LISTENERS ==========
function initializeEventListeners() {
    document.getElementById('btnConfirmPayment')?.addEventListener('click', handleConfirmPayment);
    document.getElementById('btnConfirmPayment').disabled = false;
}

// ========== SELECT PAYMENT METHOD ==========
function selectPaymentMethod(method) {
    selectedPaymentMethod = method;
}

// ========== HANDLE CONFIRM PAYMENT ==========
async function handleConfirmPayment() {
    try {
        showProcessing();

        // Simulate payment processing
        await new Promise(resolve => setTimeout(resolve, 1500));

        window.showNotification?.({ status: 200, message: 'Thanh toán thành công!' }, 200);

        // Save payment information
        localStorage.setItem('paymentMethod', selectedPaymentMethod);
        localStorage.setItem('paymentStatus', 'COMPLETED');

        // Redirect to order success page
        setTimeout(() => {
            window.location.href = './OrderSuccess.html';
        }, 1500);

    } catch (error) {
        console.error('Error processing payment:', error);
        window.showNotification?.(error, 500, 'Lỗi khi xử lý thanh toán!');
    }
}

// ========== SHOW PROCESSING ==========
function showProcessing() {
    const btn = document.getElementById('btnConfirmPayment');
    const originalText = btn.textContent;
    btn.textContent = '⏳ Đang xử lý...';
    btn.disabled = true;
}

// ========== UTILITY FUNCTIONS ==========
function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}
