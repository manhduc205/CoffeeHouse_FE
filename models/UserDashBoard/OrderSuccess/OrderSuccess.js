/**
 * OrderSuccess.js - Order Success Page Logic
 * Displays order confirmation details and next steps
 */

// ========== STATE ==========
let orderDetails = null;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    loadOrderDetails();
    displayOrderInfo();
});

// ========== LOAD ORDER DETAILS ==========
function loadOrderDetails() {
    try {
        // Get order info from localStorage (set during checkout)
        const lastOrderId = localStorage.getItem('lastOrderId');
        const cart = JSON.parse(localStorage.getItem('cart') || '[]');
        const checkoutData = JSON.parse(localStorage.getItem('checkoutData') || '{}');

        orderDetails = {
            orderId: lastOrderId || Math.floor(Math.random() * 1000000),
            date: new Date().toLocaleDateString('vi-VN'),
            subtotal: cart.reduce((sum, item) => sum + (item.price * item.quantity), 0),
            shipping: 30000,
            total: cart.reduce((sum, item) => sum + (item.price * item.quantity), 0) + 30000,
            items: cart,
            recipient: checkoutData.firstName && checkoutData.lastName
                ? `${checkoutData.firstName} ${checkoutData.lastName}`
                : 'Khách hàng',
            address: checkoutData.address || '-',
            phone: checkoutData.phone || '-'
        };
    } catch (error) {
        console.error('Error loading order details:', error);
        orderDetails = {
            orderId: Math.floor(Math.random() * 1000000),
            date: new Date().toLocaleDateString('vi-VN'),
            total: 0,
            recipient: '-',
            address: '-',
            phone: '-'
        };
    }
}

// ========== DISPLAY ORDER INFO ==========
function displayOrderInfo() {
    if (!orderDetails) return;

    // Order number
    document.getElementById('orderNumber').textContent = `ĐH-${String(orderDetails.orderId).padStart(6, '0')}`;

    // Order date
    document.getElementById('orderDate').textContent = orderDetails.date;

    // Total amount
    document.getElementById('totalAmount').textContent = formatCurrency(orderDetails.total);

    // Recipient info
    document.getElementById('recipientName').textContent = orderDetails.recipient;
    document.getElementById('deliveryAddress').textContent = orderDetails.address;
    document.getElementById('recipientPhone').textContent = orderDetails.phone;
}

// ========== VIEW ORDER DETAILS ==========
function viewOrderDetails() {
    try {
        // Redirect to my orders page
        window.location.href = './MyOrders.html';
    } catch (error) {
        console.error('Error viewing order details:', error);
    }
}

// ========== CONTINUE SHOPPING ==========
function continueShopping() {
    try {
        // Clear cart after successful order
        localStorage.removeItem('cart');
        localStorage.removeItem('checkoutData');
        localStorage.removeItem('lastOrderId');

        // Redirect to home page
        window.location.href = './HomePage.html';
    } catch (error) {
        console.error('Error continuing shopping:', error);
    }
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
