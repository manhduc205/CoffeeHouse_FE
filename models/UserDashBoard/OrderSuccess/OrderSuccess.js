/**
 * OrderSuccess.js - Simple Success Page Logic
 */

function initOrderSuccess() {
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Initialization
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initOrderSuccess);
} else {
    setTimeout(initOrderSuccess, 50);
}

function viewOrderDetails() {
    if (typeof window.navigateTo === 'function') {
        window.navigateTo('myOrders');
    } else {
        window.location.href = '../MyOrders/MyOrders.html';
    }
}

function continueShopping() {
    localStorage.removeItem('checkoutData');
    localStorage.removeItem('lastOrderId');

    if (typeof window.navigateTo === 'function') {
        window.navigateTo('home');
    } else {
        window.location.href = '../HomePage/HomePage.html';
    }
}

// Expose globals
window.initOrderSuccess = initOrderSuccess;
window.viewOrderDetails = viewOrderDetails;
window.continueShopping = continueShopping;
