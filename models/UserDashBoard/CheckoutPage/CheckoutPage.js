/**
 * CheckoutPage.js - Checkout Page Logic
 * Handles customer info, shipping, payment method selection, and order submission
 */

// ========== API CONFIGURATION ==========
const SHIPPING_FEE = 30000;
const VOUCHERS_ENDPOINT = '/vouchers/my-vouchers/available';
const CHECKOUT_SOURCE_KEY = 'checkoutEntrySource';
const CHECKOUT_BACK_ROUTE_KEY = 'checkoutBackRoute';

// ========== STATE ==========
let cartItems = [];
let allVouchers = [];
let selectedVoucher = null;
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

// Reset toàn bộ state mỗi lần vào trang Checkout (tránh state cũ khi SPA điều hướng lần 2)
function resetCheckoutState() {
    cartItems = [];
    allVouchers = [];
    selectedVoucher = null;
    formData = {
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
}

function mapPaymentMethodToBackend(method) {
    switch (String(method || '').toLowerCase()) {
        case 'cash':
            return 'CASH';
        case 'banking':
        case 'card':
            return 'BANKING';
        default:
            return 'CASH';
    }
}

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
async function initCheckoutPage() {
    // Reset state mỗi lần vào trang
    resetCheckoutState();

    // Hiện loading trước khi fetch
    const container = document.getElementById('summaryItems');
    if (container) {
        container.innerHTML = '<div style="text-align:center;padding:24px;color:#9ca3af;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải giỏ hàng...</div>';
    }

    await fetchCartFromAPI();
    renderOrderSummary();

    // Prefill form song song với fetch vouchers
    await Promise.all([
        prefillCustomerInfo(),
        fetchVouchers()
    ]);

    initializeEventListeners();

    // Re-render sau khi tất cả async xong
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
    document.getElementById('voucherSelect')?.addEventListener('change', handleVoucherChange);
}

// ========== FETCH CART FROM API ==========
async function fetchCartFromAPI() {
    const token = sessionStorage.getItem('authToken');
    if (!token) {
        cartItems = [];
        showEmptyCart();
        return;
    }

    try {
        // Bước 1: Lấy danh sách cart items của user hiện tại
        const cartRes = await window.fetchWithAuth('/cart-items/myCart');
        if (!cartRes || !cartRes.success || !Array.isArray(cartRes.data) || cartRes.data.length === 0) {
            cartItems = [];
            showEmptyCart();
            return;
        }

        const rawItems = cartRes.data;

        // Bước 2: Enrich với thông tin sản phẩm (tên, giá, ảnh) từ /products
        try {
            const productsRes = await window.fetchWithoutAuth('/products');
            const products = Array.isArray(productsRes)
                ? productsRes
                : (productsRes?.data || productsRes?.content || []);

            cartItems = rawItems.map(item => {
                let foundProduct = null;
                let foundSize = null;
                for (const p of products) {
                    const size = (p.sizes || []).find(s => s.id === item.productSizeId);
                    if (size) { foundProduct = p; foundSize = size; break; }
                }
                return {
                    cartItemId: item.id,
                    userId: item.userId,
                    productSizeId: item.productSizeId,
                    quantity: item.quantity,
                    productName: foundProduct?.name ?? 'Sản phẩm',
                    size: foundSize?.sizeName ?? 'M',
                    price: foundSize?.price ?? 0,
                    productImage: foundProduct?.imageUrl ?? '☕',
                };
            });
        } catch (enrichErr) {
            // Nếu không enrich được, vẫn hiển thị với thông tin cơ bản
            console.warn('Không thể enrich cart items:', enrichErr);
            cartItems = rawItems.map(item => ({
                cartItemId: item.id,
                userId: item.userId,
                productSizeId: item.productSizeId,
                quantity: item.quantity,
                productName: 'Sản phẩm',
                size: 'M',
                price: 0,
                productImage: '☕',
            }));
        }
    } catch (err) {
        console.error('fetchCartFromAPI error:', err);
        cartItems = [];
        showEmptyCart();
    }
}

// ========== FETCH VOUCHERS ==========
async function fetchVouchers() {
    try {
        const response = await window.fetchWithAuth(VOUCHERS_ENDPOINT);
        allVouchers = response.data || response || [];
        renderVoucherDropdown();
    } catch (error) {
        console.error('Error fetching vouchers:', error);
        allVouchers = [];
        renderVoucherDropdown();
    }
}

// ========== RENDER VOUCHER DROPDOWN ==========
function renderVoucherDropdown() {
    const select = document.getElementById('voucherSelect');
    if (!select) return;

    // Keep the default option
    const defaultOption = select.querySelector('option[value=""]');
    select.innerHTML = '';

    const option = document.createElement('option');
    option.value = '';
    option.textContent = '-- Chọn mã khuyến mãi --';
    select.appendChild(option);

    if (!allVouchers || allVouchers.length === 0) {
        const noOption = document.createElement('option');
        noOption.value = '';
        noOption.disabled = true;
        noOption.textContent = 'Không có voucher khả dụng';
        select.appendChild(noOption);
        return;
    }

    allVouchers.forEach(voucher => {
        const option = document.createElement('option');
        option.value = voucher.id;

        let optionLabel = voucher.name || `Voucher ${voucher.id}`;
        if (voucher.discountValue) {
            if (voucher.discountType === 'PERCENT' || voucher.discountType === 'PERCENTAGE') {
                optionLabel += ` (${voucher.discountValue}%)`;
            } else {
                optionLabel += ` (${formatCurrencySafe(voucher.discountValue)})`;
            }
        }

        option.textContent = optionLabel;
        select.appendChild(option);
    });
}

// ========== HANDLE VOUCHER CHANGE ==========
function handleVoucherChange(event) {
    const voucherId = event.target.value;
    const statusDiv = document.getElementById('voucherStatus');
    const detailsDiv = document.getElementById('voucherDetails');

    // Reset if no voucher selected
    if (!voucherId) {
        selectedVoucher = null;
        statusDiv.textContent = '';
        if (detailsDiv) detailsDiv.style.display = 'none';
        updateSummaryTotals();
        return;
    }

    // Find selected voucher
    const voucher = allVouchers.find(v => String(v.id) === String(voucherId));
    if (!voucher) {
        selectedVoucher = null;
        statusDiv.textContent = '❌ Lỗi: Không tìm thấy voucher';
        statusDiv.style.color = '#e53e3e';
        if (detailsDiv) detailsDiv.style.display = 'none';
        updateSummaryTotals();
        return;
    }

    // Check minimum bill total
    const subtotal = calculateSubtotal();
    if (subtotal < (voucher.minBillTotal || 0)) {
        selectedVoucher = null;
        statusDiv.textContent = `❌ Đơn hàng tối thiểu ${formatCurrencySafe(voucher.minBillTotal)} để áp dụng voucher này`;
        statusDiv.style.color = '#e53e3e';
        if (detailsDiv) {
            detailsDiv.style.display = 'block';
            detailsDiv.textContent = `Đơn hàng hiện tại: ${formatCurrencySafe(subtotal)}`;
            detailsDiv.style.backgroundColor = '#fed7d7';
            detailsDiv.style.color = '#c53030';
        }
        updateSummaryTotals();
        return;
    }

    // Apply voucher
    selectedVoucher = voucher;
    const estimatedDiscount = calculateDiscount(subtotal, voucher);
    statusDiv.textContent = `✅ Áp dụng voucher thành công!`;
    statusDiv.style.color = '#1d8346';

    // Show voucher details
    if (detailsDiv) {
        detailsDiv.style.display = 'block';
        detailsDiv.style.backgroundColor = '#c6f6d5';
        detailsDiv.style.color = '#22543d';
        let details = `Giảm: ${formatCurrencySafe(estimatedDiscount)}`;
        if (voucher.description) {
            details += ` | ${voucher.description}`;
        }
        detailsDiv.textContent = details;
    }

    updateSummaryTotals();
}

// ========== CALCULATE DISCOUNT ==========
function calculateDiscount(subtotal, voucher) {
    if (!voucher || subtotal <= 0) return 0;

    const discountType = String(voucher.discountType || '').toUpperCase();
    const discountValue = Number(voucher.discountValue) || 0;
    const maxDiscountValue = Number(voucher.maxDiscountValue) || 0;

    let discount = 0;
    if (discountType === 'PERCENT' || discountType === 'PERCENTAGE') {
        discount = subtotal * (discountValue / 100);
        if (maxDiscountValue > 0) {
            discount = Math.min(discount, maxDiscountValue);
        }
    } else {
        discount = discountValue;
    }

    discount = Math.min(discount, subtotal);
    return Math.round(discount);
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
async function prefillCustomerInfo() {
    const applyUserDataToForm = (user = {}) => {
        const fullName = (user.fullName || user.fullname || user.full_name || user.name || '').trim();
        if (fullName) {
            const parts = fullName.split(/\s+/);
            formData.lastName = parts.pop() || '';
            formData.firstName = parts.join(' ') || formData.lastName;
        }

        formData.email = user.email || user.mail || formData.email || '';
        formData.phone = user.phoneNumber || user.phone || user.phone_number || formData.phone || '';
        formData.address = user.address || formData.address || '';

        const firstNameEl = document.getElementById('firstName');
        const lastNameEl = document.getElementById('lastName');
        const emailEl = document.getElementById('email');
        const phoneEl = document.getElementById('phone');
        const addressEl = document.getElementById('address');

        if (firstNameEl) firstNameEl.value = formData.firstName;
        if (lastNameEl) lastNameEl.value = formData.lastName;
        if (emailEl) emailEl.value = formData.email;
        if (phoneEl) phoneEl.value = formData.phone;
        if (addressEl) addressEl.value = formData.address;
    };

    // Thử lấy từ sessionStorage trước
    try {
        const cachedUser = JSON.parse(sessionStorage.getItem('user') || 'null');
        if (cachedUser && (cachedUser.fullName || cachedUser.email || cachedUser.username)) {
            applyUserDataToForm(cachedUser);
            return;
        }
    } catch (e) { /* ignore */ }

    // Nếu sessionStorage chưa có user (race condition với loadUserProfile),
    // thử gọi trực tiếp API để lấy thông tin mới nhất
    try {
        const token = sessionStorage.getItem('authToken');
        if (!token) return;

        const res = await window.fetchWithAuth('/users/me');
        if (res && res.success && res.data) {
            // Cập nhật lại sessionStorage để các nơi khác dùng được
            sessionStorage.setItem('user', JSON.stringify(res.data));
            applyUserDataToForm(res.data);
        }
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
    const discount = selectedVoucher ? calculateDiscount(subtotal, selectedVoucher) : 0;
    const total = Math.max(0, subtotal + shipping - discount);

    if (document.getElementById('subtotal')) {
        document.getElementById('subtotal').textContent = formatCurrencySafe(subtotal);
    }
    if (document.getElementById('shipping')) {
        document.getElementById('shipping').textContent = formatCurrencySafe(shipping);
    }

    // Show/hide discount row
    const discountRow = document.getElementById('discountRow');
    const discountSpan = document.getElementById('discount');
    if (discount > 0) {
        if (discountRow) discountRow.style.display = 'flex';
        if (discountSpan) discountSpan.textContent = `-${formatCurrencySafe(discount)}`;
    } else {
        if (discountRow) discountRow.style.display = 'none';
        if (discountSpan) discountSpan.textContent = '-0 ₫';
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

function showCheckoutError(message) {
    const banner = document.getElementById('checkoutErrorBanner');
    if (!banner) return;

    banner.textContent = message || 'Có lỗi xảy ra khi đặt hàng!';
    banner.style.display = 'block';
    banner.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function clearCheckoutError() {
    const banner = document.getElementById('checkoutErrorBanner');
    if (!banner) return;

    banner.textContent = '';
    banner.style.display = 'none';
}

// ========== VALIDATE FORM ==========
function validateForm() {
    const errors = [];

    if (!formData.firstName) errors.push('firstName');
    if (!formData.lastName) errors.push('lastName');
    if (!formData.email || !isValidEmail(formData.email)) errors.push('email');
    if (!formData.phone) errors.push('phone');
    if (!formData.address) errors.push('address');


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
    clearCheckoutError();

    if (cartItems.length === 0) {
        window.showNotification?.('Giỏ hàng trống!', 'error');
        return;
    }

    if (!validateForm()) {
        window.showNotification?.('Vui lòng điền đầy đủ thông tin!', 'error');
        return;
    }

    const addressParts = [formData.address, formData.ward, formData.district, formData.city]
        .filter(Boolean)
        .join(', ');

    const user = JSON.parse(sessionStorage.getItem('user') || '{}');

    const payload = {
        userId: user.id || null,
        orderType: 'DELIVERY', // Hardcode for now, or use logic if needed
        paymentMethod: mapPaymentMethodToBackend(formData.paymentMethod),
        tableNumber: null,
        shippingAddress: addressParts,
        receiverName: `${formData.firstName} ${formData.lastName}`.trim(),
        receiverPhone: formData.phone,
        shippingFee: (cartItems.length ? SHIPPING_FEE : 0),
        note: formData.notes || null,
        voucherId: selectedVoucher ? selectedVoucher.id : null,
        items: cartItems.map(item => ({
            productSizeId: item.productSizeId,
            sizeName: item.sizeName || item.size || '',
            quantity: item.quantity,
            price: item.price,
            note: ""
        }))
    };

    try {
        const result = await window.fetchWithAuth('/orders', {
            method: 'POST',
            body: JSON.stringify(payload)
        });

        if (result && result.success === false) {
            throw new Error(result.message || 'Không thể tạo đơn hàng do thiếu nguyên liệu.');
        }

        const orderId = result.data?.orderId || result.data?.id || result.id || result.orderId || '';
        localStorage.setItem('lastOrderId', orderId);
        localStorage.setItem('lastOrderTotalAmount', String(result.data?.totalAmount || 0));

        const selectedMethod = mapPaymentMethodToBackend(formData.paymentMethod);
        const paymentUrl = result?.data?.paymentUrl;

        if (selectedMethod !== 'CASH' && paymentUrl) {
            localStorage.setItem('pendingPaymentOrderCode', result.data?.orderCode || '');
            window.showNotification?.('Đang chuyển sang cổng thanh toán VNPAY...', 'info');
            setTimeout(() => {
                window.location.href = paymentUrl;
            }, 350);
            return;
        }

        localStorage.removeItem('cart');
        if (typeof window.loadCart === 'function') {
            window.loadCart().catch(() => { });
        }

        // Reset voucher state
        selectedVoucher = null;

        window.showNotification?.('Đặt hàng thành công! Đang chuyển đến trang xác nhận.', 'success');

        setTimeout(() => {
            navigateToRoute('orderSuccess', '../OrderSuccess/OrderSuccess.html');
        }, 1200);
    } catch (error) {
        console.error('Error submitting order:', error);
        if (String(error.message || '').toLowerCase().includes('voucher')) {
            selectedVoucher = null;
            updateSummaryTotals();
        }
        showCheckoutError(error.message || 'Có lỗi xảy ra khi đặt hàng!');
        window.showNotification?.(error, 'error', 'Có lỗi xảy ra khi đặt hàng!');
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
    const source = sessionStorage.getItem(CHECKOUT_SOURCE_KEY);

    if (source === 'drawer') {
        const backRoute = sessionStorage.getItem(CHECKOUT_BACK_ROUTE_KEY) || 'menu';
        navigateToRoute(backRoute, '../MenuPage/MenuPage.html');
        setTimeout(() => {
            if (typeof window.openCartDrawer === 'function') {
                window.openCartDrawer();
            }
        }, 120);
        return;
    }

    navigateToRoute('cart', '../CartPage/CartPage.html');
}

function goToMenuPage() {
    navigateToRoute('menu', '../MenuPage/MenuPage.html');
}

// ========== GLOBAL EXPOSE ==========
window.initCheckoutPage = initCheckoutPage;
