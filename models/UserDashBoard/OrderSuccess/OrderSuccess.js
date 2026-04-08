/**
 * OrderSuccess.js - Simple Success Page Logic
 */

function initOrderSuccess() {
    renderPaymentResult();
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderPaymentResult() {
    const titleEl = document.getElementById('successTitle');
    const descEl = document.getElementById('successDesc');
    const iconCircle = document.getElementById('successIconCircle');
    const icon = iconCircle?.querySelector('i');
    const paymentStatusEl = document.getElementById('paymentStatusText');

    let paymentResult = null;
    try {
        paymentResult = JSON.parse(sessionStorage.getItem('lastPaymentResult') || 'null');
    } catch (error) {
        paymentResult = null;
    }

    if (!paymentResult || paymentResult.gateway !== 'vnpay') {
        if (paymentStatusEl) paymentStatusEl.textContent = 'Thanh toán tiền mặt khi nhận hàng.';
        return;
    }

    const orderCodeText = paymentResult.orderCode ? `Mã đơn: ${paymentResult.orderCode}.` : '';
    if (paymentResult.success) {
        if (titleEl) titleEl.textContent = 'Thanh toán thành công!';
        if (descEl) {
            descEl.innerHTML = `Cảm ơn bạn đã lựa chọn <strong>Coffee House</strong>.<br>${orderCodeText} Chúng tôi đang xử lý đơn hàng của bạn.`;
        }
        if (paymentStatusEl) paymentStatusEl.textContent = paymentResult.message || 'Giao dịch VNPAY đã được xác nhận.';
    } else {
        if (titleEl) titleEl.textContent = 'Thanh toán chưa thành công';
        if (descEl) {
            descEl.innerHTML = `Đơn hàng đã được tạo nhưng giao dịch VNPAY chưa hoàn tất.<br>${orderCodeText} Bạn có thể vào "Đơn hàng của tôi" để kiểm tra lại.`;
        }
        if (paymentStatusEl) paymentStatusEl.textContent = paymentResult.message || 'Bạn có thể thanh toán lại sau.';

        if (iconCircle) {
            iconCircle.style.background = 'linear-gradient(145deg, #fed7d7 0%, #fc8181 100%)';
        }
        if (icon) {
            icon.className = 'fa-solid fa-xmark';
        }
    }

    sessionStorage.removeItem('lastPaymentResult');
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
    localStorage.removeItem('pendingPaymentOrderCode');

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
