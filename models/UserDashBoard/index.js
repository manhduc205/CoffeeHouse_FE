/**
 * index.js – Frontend Logic for User Dashboard (Customer Portal)
 * Handles navigation, cart drawer, user menu, and page routing
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';

const PAGE_ROUTES = {
    home:          './HomePage/HomePage.html',
    menu:          './MenuPage/MenuPage.html',
    cart:          './CartPage/CartPage.html',
    checkout:      './CheckoutPage/CheckoutPage.html',
    myOrders:      './MyOrders/MyOrders.html',
    productDetail: './ProductDetail/ProductDetail.html',
    category:      './CategoryPage/CategoryPage.html',
    payment:       './PaymentPage/PaymentPage.html',
    orderSuccess:  './OrderSuccess/OrderSuccess.html',
    about:         './About/About.html'
};

// ========== STATE ==========
let cart = [];
let currentUser = null;
let currentRoute = null;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    // checkAuthToken();
    loadUserProfile();
    loadCart();
    initializeEventListeners();
    navigateTo('home');
});

// ========== AUTH CHECK ==========
function checkAuthToken() {
    const token = localStorage.getItem('authToken');
    if (!token) {
        window.location.href = '../Auth/Login.html';
    }
}

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Cart drawer triggers
    document.getElementById('btnCart')?.addEventListener('click', openCartDrawer);
    document.getElementById('cartOverlay')?.addEventListener('click', closeCartDrawer);
    document.getElementById('btnCloseCart')?.addEventListener('click', closeCartDrawer);
    document.getElementById('btnCloseCart2')?.addEventListener('click', closeCartDrawer);
    document.getElementById('btnCheckout')?.addEventListener('click', goToCheckout);

    // User menu
    document.getElementById('btnUserMenu')?.addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('userDropdown')?.classList.toggle('show');
    });
    document.getElementById('btnLogout')?.addEventListener('click', logout);
    document.addEventListener('click', (e) => {
        const dropdown = document.getElementById('userDropdown');
        const btn = document.getElementById('btnUserMenu');
        if (dropdown && !dropdown.contains(e.target) && !btn?.contains(e.target)) {
            dropdown.classList.remove('show');
        }
    });

    // Search toggle
    document.getElementById('btnSearchToggle')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const sd = document.getElementById('searchDropdown');
        sd?.classList.toggle('show');
        if (sd?.classList.contains('show')) document.getElementById('searchInput')?.focus();
    });
    document.addEventListener('click', (e) => {
        const sw = document.getElementById('searchWrap');
        if (sw && !sw.contains(e.target)) {
            document.getElementById('searchDropdown')?.classList.remove('show');
        }
    });

    // Hamburger mobile nav
    document.getElementById('btnHamburger')?.addEventListener('click', () => {
        document.getElementById('mobileNav')?.classList.toggle('show');
    });

    // Global nav-link delegation
    document.addEventListener('click', (event) => {
        const routeTarget = event.target.closest('[data-route]');
        if (!routeTarget) return;
        const routeKey = routeTarget.dataset.route;
        if (!routeKey) return;
        event.preventDefault();
        // Close mobile nav on route change
        document.getElementById('mobileNav')?.classList.remove('show');
        navigateTo(routeKey);
    });

    // Header scroll effect
    const header = document.getElementById('siteHeader');
    window.addEventListener('scroll', () => {
        if (header) {
            header.style.boxShadow = window.scrollY > 10
                ? '0 2px 20px rgba(0,0,0,0.08)'
                : '';
        }
    });
}

// ========== PAGE LOADING ==========
async function loadPage(pagePath) {
    const container = document.getElementById('pageContainer');
    if (!container) return;

    // Show spinner
    container.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:center;padding:80px 20px;color:#9ca3af;gap:12px;">
            <i class="fa-solid fa-spinner fa-spin" style="font-size:1.5rem;"></i>
            <span style="font-size:0.95rem;">Đang tải...</span>
        </div>`;

    try {
        const response = await fetch(pagePath);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const html = await response.text();
        container.innerHTML = html;

        // Execute inline & external scripts from loaded HTML
        container.querySelectorAll('script').forEach(script => {
            if (script.src) {
                const s = document.createElement('script');
                s.src = script.src;
                document.body.appendChild(s);
            } else {
                try { eval(script.textContent); } catch(e) { console.error('Script eval error:', e); }
            }
        });
    } catch (error) {
        console.error('Error loading page:', error);
        container.innerHTML = `
            <div style="text-align:center;padding:80px 20px;color:#9ca3af;">
                <div style="font-size:2.5rem;margin-bottom:12px;">😕</div>
                <p style="font-weight:600;color:#374151;margin-bottom:6px;">Không thể tải trang</p>
                <p style="font-size:0.88rem;">Vui lòng thử lại sau.</p>
            </div>`;
    }
}

function navigateTo(routeKey) {
    const path = routeKey?.startsWith('./') ? routeKey : (PAGE_ROUTES[routeKey] || null);
    if (!path) { console.warn(`Route not found: ${routeKey}`); return; }

    currentRoute = routeKey;
    updateActiveNav(routeKey);
    loadPage(path);
}

function updateActiveNav(routeKey) {
    document.querySelectorAll('.main-nav__link').forEach(link => {
        link.classList.toggle('active', link.dataset.route === routeKey);
    });
}

// ========== USER PROFILE ==========
function loadUserProfile() {
    try {
        const userStr = localStorage.getItem('user');
        currentUser = userStr ? JSON.parse(userStr) : {};
        const name = currentUser.fullname || currentUser.username || 'Khách';
        document.getElementById('userInitial').textContent = name.charAt(0).toUpperCase();
        const el = document.getElementById('dropdownUserName');
        if (el) el.textContent = name;
    } catch (e) { console.error('loadUserProfile:', e); }
}

// ========== LOGOUT ==========
function logout() {
    ['authToken','user','userType','cart'].forEach(k => localStorage.removeItem(k));
    window.location.href = '../Auth/Login.html';
}

// ========== CART MANAGEMENT ==========
function loadCart() {
    try {
        cart = JSON.parse(localStorage.getItem('cart') || '[]');
    } catch { cart = []; }
    updateCartBadge();
}

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartBadge();
}

function addToCart(product, size, quantity = 1) {
    const item = {
        id:          product.id || product.productId,
        productName: product.name,
        price:       size.price,
        size:        size.size,
        quantity,
        productImage: product.image || '☕'
    };

    const existing = cart.find(c => c.id === item.id && c.size === item.size);
    if (existing) {
        existing.quantity += quantity;
    } else {
        cart.push(item);
    }

    saveCart();
    showNotification(`✅ Đã thêm "${product.name}" vào giỏ!`);
}

function removeFromCart(index) {
    cart.splice(index, 1);
    saveCart();
    renderCartDrawer();
}

function updateCartBadge() {
    const count = cart.reduce((s, i) => s + i.quantity, 0);
    document.getElementById('cartCount').textContent = count > 0 ? count : '0';
    const dc = document.getElementById('drawerCartCount');
    if (dc) dc.textContent = `${count} sản phẩm`;
}

// ========== CART DRAWER ==========
function openCartDrawer() {
    renderCartDrawer();
    document.getElementById('cartDrawer').classList.add('open');
    document.getElementById('cartOverlay').classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeCartDrawer() {
    document.getElementById('cartDrawer').classList.remove('open');
    document.getElementById('cartOverlay').classList.remove('show');
    document.body.style.overflow = '';
}

function renderCartDrawer() {
    const list = document.getElementById('cartItems');
    if (!list) return;

    const checkoutBtn = document.getElementById('btnCheckout');

    if (!cart || cart.length === 0) {
        list.innerHTML = `
            <div class="cart-empty">
                <div class="cart-empty-icon">🛒</div>
                <p>Giỏ hàng của bạn đang trống</p>
                <button class="btn btn-primary" onclick="closeCartDrawer(); navigateTo('menu');" style="margin-top:8px;">Khám phá thực đơn</button>
            </div>`;
        if (checkoutBtn) checkoutBtn.disabled = true;
        updateCartTotal();
        return;
    }

    if (checkoutBtn) checkoutBtn.disabled = false;

    list.innerHTML = cart.map((item, idx) => `
        <div class="cart-item">
            <div class="cart-item__icon">${item.productImage || '☕'}</div>
            <div class="cart-item__info">
                <div class="cart-item-name">${escapeHtml(item.productName)} <span style="font-weight:500;color:#9ca3af;font-size:0.78em;">${escapeHtml(item.size)}</span></div>
                <div class="cart-item-price">${item.quantity} × ${formatCurrency(item.price)}</div>
            </div>
            <button class="cart-item-remove" onclick="removeFromCart(${idx})" title="Xóa">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
    `).join('');

    updateCartTotal();
    updateCartBadge();
}

function updateCartTotal() {
    const total = cart.reduce((s, i) => s + i.quantity * i.price, 0);
    const el = document.getElementById('cartTotal');
    if (el) el.textContent = formatCurrency(total);
}

function goToCheckout() {
    if (cart.length === 0) {
        showNotification('⚠️ Giỏ hàng trống!');
        return;
    }
    closeCartDrawer();
    navigateTo('checkout');
}

function getRoutePath(routeKey) {
    if (!routeKey) return null;
    if (routeKey.startsWith('./')) return routeKey;
    return PAGE_ROUTES[routeKey] || null;
}

// ========== NOTIFICATION ==========
function showNotification(message, type = 'success') {
    const existing = document.getElementById('globalNotification');
    if (existing) existing.remove();

    const n = document.createElement('div');
    n.id = 'globalNotification';

    const colors = {
        success: 'background:#f0fdf4;color:#15803d;border:1px solid #bbf7d0;',
        error:   'background:#fef2f2;color:#dc2626;border:1px solid #fecaca;',
        info:    'background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;',
    };

    n.style.cssText = `
        position:fixed;top:80px;right:24px;
        ${colors[type] || colors.success}
        padding:12px 18px;border-radius:12px;
        box-shadow:0 8px 24px rgba(0,0,0,0.1);
        z-index:9999;font-size:0.88rem;font-weight:600;
        font-family:'Plus Jakarta Sans','Inter',sans-serif;
        animation:slideInRight 0.3s ease;max-width:320px;line-height:1.4;
    `;
    n.textContent = message;
    document.body.appendChild(n);
    setTimeout(() => n.remove(), 3000);
}

// ========== HELPERS ==========
function formatCurrency(value) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
}

function escapeHtml(text) {
    const d = document.createElement('div');
    d.textContent = text ?? '';
    return d.innerHTML;
}

// ========== GLOBALS (for sub-pages) ==========
window.PAGE_ROUTES      = PAGE_ROUTES;
window.navigateTo       = navigateTo;
window.addToCart        = addToCart;
window.removeFromCart   = removeFromCart;
window.formatCurrency   = formatCurrency;
window.escapeHtml       = escapeHtml;
window.loadPage         = loadPage;
window.showNotification = showNotification;
window.updateCartBadge  = updateCartBadge;
window.openCartDrawer   = openCartDrawer;
window.closeCartDrawer  = closeCartDrawer;
window.cart             = cart;
