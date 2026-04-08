/**
 * index.js – Frontend Logic for User Dashboard (Customer Portal)
 * Handles navigation, cart drawer, user menu, and page routing
 */

// ========== CONFIG ==========
const BASE_URL = 'http://localhost:8080';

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
    about:         './About/About.html',
    profile:       './ProfilePage/ProfilePage.html'
};

// ========== STATE ==========
let cart = [];
let currentUser = null;
let currentRoute = null;

// ========== IMAGE HELPER ==========
function getFullImageUrl(rawUrl) {
    if (!rawUrl) return '';
    const trimmed = String(rawUrl).trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    
    // Convert anything starting with src/Assets to Assets/
    let cleanPath = trimmed.replace(/\\/g, '/');
    cleanPath = cleanPath.replace(/^src\/Assets\//i, 'Assets/');
    cleanPath = cleanPath.replace(/^\/+/, ''); // remove heading slashes
    if (!cleanPath.startsWith('Assets/')) cleanPath = 'Assets/' + cleanPath;
    
    return `${BASE_URL}/${cleanPath}`;
}
window.getFullImageUrl = getFullImageUrl;


// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    // checkAuthToken();
    loadUserProfile();
    syncAuthUI();
    loadCart();
    initializeEventListeners();

    const handledPaymentReturn = handlePaymentGatewayReturn();
    if (!handledPaymentReturn) {
        navigateTo('home');
    }
});

function handlePaymentGatewayReturn() {
    const params = new URLSearchParams(window.location.search);
    const gateway = (params.get('paymentGateway') || '').toLowerCase();
    if (gateway !== 'vnpay') {
        return false;
    }

    const success = (params.get('success') || '').toLowerCase() === 'true';
    const orderCode = params.get('orderCode') || localStorage.getItem('pendingPaymentOrderCode') || '';
    const message = params.get('message') || (success ? 'Thanh toán thành công' : 'Thanh toán thất bại hoặc đã hủy');

    sessionStorage.setItem('lastPaymentResult', JSON.stringify({
        gateway: 'vnpay',
        success,
        orderCode,
        message
    }));

    if (success) {
        localStorage.removeItem('cart');
    }
    localStorage.removeItem('pendingPaymentOrderCode');

    window.history.replaceState({}, document.title, window.location.pathname);
    navigateTo('orderSuccess');
    return true;
}

// ========== AUTH CHECK ==========
function checkAuthToken() {
    const token = sessionStorage.getItem('authToken');
    if (!token) {
        window.location.href = '../Auth/Login.html';
    }
}

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    document.getElementById('btnCart')?.addEventListener('click', openCartDrawer);
    document.getElementById('cartOverlay')?.addEventListener('click', closeCartDrawer);
    document.getElementById('btnCloseCart')?.addEventListener('click', closeCartDrawer);
    document.getElementById('btnCloseCart2')?.addEventListener('click', closeCartDrawer);
    document.getElementById('btnCheckout')?.addEventListener('click', goToCheckout);

    document.getElementById('btnUserMenu')?.addEventListener('click', (e) => {
        if (!isLoggedIn()) return;
        e.stopPropagation();
        document.getElementById('userDropdown')?.classList.toggle('show');
    });
    document.getElementById('btnLogout')?.addEventListener('click', logout);
    document.getElementById('btnLogoutMobile')?.addEventListener('click', logout);
    document.addEventListener('click', (e) => {
        const dropdown = document.getElementById('userDropdown');
        const btn = document.getElementById('btnUserMenu');
        if (dropdown && !dropdown.contains(e.target) && !btn?.contains(e.target)) {
            dropdown.classList.remove('show');
        }
    });

    initHeaderSearchEvents();

    document.getElementById('btnHamburger')?.addEventListener('click', () => {
        document.getElementById('mobileNav')?.classList.toggle('show');
    });

    document.addEventListener('click', (event) => {
        const routeTarget = event.target.closest('[data-route]');
        if (!routeTarget) return;
        const routeKey = routeTarget.dataset.route;
        if (!routeKey) return;
        event.preventDefault();
        document.getElementById('mobileNav')?.classList.remove('show');
        navigateTo(routeKey);
    });

    const header = document.getElementById('siteHeader');
    window.addEventListener('scroll', () => {
        if (header) {
            header.style.boxShadow = window.scrollY > 10
                ? '0 2px 20px rgba(0,0,0,0.08)'
                : '';
        }
    });
}

function initHeaderSearchEvents() {
    const searchWrap = document.getElementById('searchWrap');
    const searchToggle = document.getElementById('btnSearchToggle');
    const searchDropdown = document.getElementById('searchDropdown');
    const searchInput = document.getElementById('searchInput');

    if (!searchWrap || !searchToggle || !searchDropdown || !searchInput) return;
    if (searchToggle.dataset.bound === 'true') return;

    const openSearchDropdown = () => {
        searchDropdown.classList.add('show');
        searchInput.focus();
    };

    const closeSearchDropdown = () => {
        searchDropdown.classList.remove('show');
    };

    searchToggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        searchDropdown.classList.toggle('show');
        if (searchDropdown.classList.contains('show')) {
            searchInput.focus();
        }
    });

    searchInput.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();

        const keyword = (searchInput.value || '').trim();
        if (!keyword) {
            openSearchDropdown();
            return;
        }

        sessionStorage.setItem('menuSearchKeyword', keyword);
        navigateTo('menu');
        closeSearchDropdown();
    });

    document.addEventListener('click', (e) => {
        if (!searchWrap.contains(e.target)) {
            closeSearchDropdown();
        }
    });

    searchToggle.dataset.bound = 'true';
}

// ========== PAGE LOADING ==========
async function loadPage(pagePath) {
    const container = document.getElementById('pageContainer');
    if (!container) return;

    container.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:center;padding:80px 20px;color:#9ca3af;gap:12px;">
            <i class="fa-solid fa-spinner fa-spin" style="font-size:1.5rem;"></i>
            <span style="font-size:0.95rem;">Đang tải...</span>
        </div>`;

    try {
        const response = await fetch(pagePath);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const html = await response.text();
        
        // Tạo một template tạm để xử lý HTML
        const temp = document.createElement('div');
        temp.innerHTML = html;

        // Xử lý Style tags: đưa lên head để đảm bảo load CSS mượt mà
        const styles = temp.querySelectorAll('style, link[rel="stylesheet"]');
        styles.forEach(style => {
            // Check nếu style này đã tồn tại chưa (tránh duplicate)
            const styleId = style.getAttribute('id') || `style-${Math.random().toString(36).substr(2, 9)}`;
            if (!style.getAttribute('id')) style.setAttribute('id', styleId);
            
            const existing = document.getElementById(styleId);
            if (!existing) {
                document.head.appendChild(style.cloneNode(true));
            }
            style.remove(); // Xóa khỏi temp để không chèn vào pageContainer
        });

        container.innerHTML = temp.innerHTML;

        // Xử lý script trong trang được load
        const scripts = temp.querySelectorAll('script');
        for (const script of scripts) {
            if (script.src) {
                const existing = document.querySelector(`script[src="${script.src}"]`);
                if (!existing) {
                    const s = document.createElement('script');
                    s.src = script.src;
                    s.async = false;
                    s.onload = () => { triggerPageInit(script.src); };
                    document.body.appendChild(s);
                } else {
                    triggerPageInit(script.src);
                }
            } else {
                try { eval(script.textContent); } catch(e) { console.error('Script eval error:', e); }
            }
        }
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

/**
 * Thủ công gọi lại hàm khởi tạo của các trang khi điều hướng SPA
 */
function triggerPageInit(scriptSrc) {
    if (scriptSrc.includes('HomePage.js')) {
        if (typeof window.loadHpProducts === 'function') {
            window.loadHpProducts();
            if (typeof window.loadHpCategories === 'function') window.loadHpCategories();
        }
    } else if (scriptSrc.includes('MenuPage.js')) {
        if (typeof window.loadMenuData === 'function') {
            window.loadMenuData();
        }
    } else if (scriptSrc.includes('MyOrders.js')) {
        if (typeof window.loadUserOrders === 'function') {
            window.loadUserOrders();
        }
    } else if (scriptSrc.includes('ProductDetail.js')) {
        if (typeof window.initProductDetailPage === 'function') {
            window.initProductDetailPage();
        }
    } else if (scriptSrc.includes('CheckoutPage.js')) {
        if (typeof window.initCheckoutPage === 'function') {
            window.initCheckoutPage();
        }
    } else if (scriptSrc.includes('CartPage.js')) {
        if (typeof window.refreshCartPage === 'function') {
            window.refreshCartPage();
        }
    } else if (scriptSrc.includes('OrderSuccess.js')) {
        if (typeof window.initOrderSuccess === 'function') {
            window.initOrderSuccess();
        }
    } else if (scriptSrc.includes('ProfilePage.js')) {
        if (typeof window.initProfilePage === 'function') {
            window.initProfilePage();
        }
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
async function loadUserProfile() {
    try {
        const token = sessionStorage.getItem('authToken');
        if (!token) {
            currentUser = null;
            sessionStorage.removeItem('user');
            syncAuthUI();
            return;
        }

        // Fetch user info from /users/me
        const res = await fetchWithAuth('/users/me');
        if (res && res.success && res.data) {
            currentUser = res.data;
            sessionStorage.setItem('user', JSON.stringify(currentUser));
            
            const name = currentUser.fullName || currentUser.username || 'Người dùng';
            const initialEl = document.getElementById('userInitial');
            if (initialEl) initialEl.textContent = name.charAt(0).toUpperCase();
            
            const nameEl = document.getElementById('dropdownUserName');
            if (nameEl) nameEl.textContent = name;
            
            // Nếu đang ở trang profile, có thể cần update UI
            if (currentRoute === 'profile' && typeof window.initProfilePage === 'function') {
                window.initProfilePage();
            }
        }
    } catch (e) { 
        console.error('loadUserProfile error:', e);
        // Fallback to local storage if API fails but token exists
        const userStr = sessionStorage.getItem('user');
        if (userStr) {
            currentUser = JSON.parse(userStr);
            const name = currentUser.fullname || currentUser.username || 'Người dùng';
            const initialEl = document.getElementById('userInitial');
            if (initialEl) initialEl.textContent = name.charAt(0).toUpperCase();
            const nameEl = document.getElementById('dropdownUserName');
            if (nameEl) nameEl.textContent = name;
        }
    }
    syncAuthUI();
}

function isLoggedIn() {
    return Boolean(sessionStorage.getItem('authToken') && sessionStorage.getItem('user'));
}

function syncAuthUI() {
    const loggedIn = isLoggedIn();
    const userMenuWrap = document.getElementById('userMenuWrap');
    const btnLogin = document.getElementById('btnLogin');
    const btnLoginMobile = document.getElementById('btnLoginMobile');
    const btnLogoutMobile = document.getElementById('btnLogoutMobile');

    if (userMenuWrap) userMenuWrap.style.display = loggedIn ? 'block' : 'none';
    if (btnLogin) btnLogin.style.display = loggedIn ? 'none' : 'inline-flex';
    if (btnLoginMobile) btnLoginMobile.style.display = loggedIn ? 'none' : 'flex';
    if (btnLogoutMobile) btnLogoutMobile.style.display = loggedIn ? 'flex' : 'none';
}

// ========== LOGOUT ==========
function logout(e) {
    e?.preventDefault();
    ['authToken', 'user', 'userType', 'menuSearchKeyword'].forEach(k => sessionStorage.removeItem(k));
    localStorage.removeItem('cart');
    currentUser = null;
    cart = [];
    syncAuthUI();
    updateCartBadge();
    window.location.href = '../Auth/Login.html';
}

// ========== GLOBAL API HELPERS (exposed cho sub-pages dùng) ==========
/**
 * Gọi API không cần JWT – sub-page tự truyền endpoint và options
 */
async function fetchWithoutAuth(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    console.log(`[API Request - No Auth] ${options.method || 'GET'} ${url}`, options.body ? JSON.parse(options.body) : '');
    const response = await fetch(url, {
        ...options,
        headers: { 'Content-Type': 'application/json', ...options.headers },
    });
    const data = await response.json();
    console.log(`[API Response] ${options.method || 'GET'} ${url}`, data);
    if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
    return data;
}

/**
 * Gọi API có JWT – sub-page tự truyền endpoint và options
 */
async function fetchWithAuth(endpoint, options = {}) {
    const token = sessionStorage.getItem('authToken');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const url = `${BASE_URL}${endpoint}`;
    console.log(`[API Request - Auth] ${options.method || 'GET'} ${url}`, options.body ? JSON.parse(options.body) : '');

    const response = await fetch(url, {
        ...options,
        headers: { ...headers, ...options.headers },
    });

    if (response.status === 401) {
        sessionStorage.removeItem('authToken');
        sessionStorage.removeItem('user');
        window.location.href = '../Auth/Login.html';
        throw new Error('Phiên đăng nhập hết hạn.');
    }

    const data = await response.json();
    console.log(`[API Response] ${options.method || 'GET'} ${url}`, data);
    if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`);
    return data;
}

// ========== CART MANAGEMENT ==========

/**
 * Load giỏ hàng: gọi API /cart-items/myCart nếu có token, fallback localStorage
 */
async function loadCart() {
    const token = sessionStorage.getItem('authToken');
    if (token) {
        try {
            // Gọi endpoint myCart
            const res = await fetchWithAuth('/cart-items/myCart');
            if (res && res.success && Array.isArray(res.data)) {
                cart = await enrichCartItems(res.data);
                localStorage.setItem('cart', JSON.stringify(cart));
            } else {
                cart = [];
                localStorage.setItem('cart', '[]');
            }
        } catch {
            cart = [];
            localStorage.setItem('cart', '[]');
        }
    } else {
        cart = [];
        localStorage.setItem('cart', '[]');
    }
    updateCartBadge();
}

/**
 * Enrich cart item (chỉ có productSizeId) với thông tin tên/giá/ảnh từ sản phẩm
 */
async function enrichCartItems(cartItems) {
    if (!cartItems || cartItems.length === 0) return [];
    try {
        const res = await fetchWithoutAuth('/products');
        const products = Array.isArray(res) ? res : (res?.data || res?.content || []);

        return cartItems.map(item => {
            let foundProduct = null;
            let foundSize    = null;
            for (const p of products) {
                const size = (p.sizes || []).find(s => s.id === item.productSizeId);
                if (size) { foundProduct = p; foundSize = size; break; }
            }
            return {
                cartItemId:   item.id,
                userId:       item.userId,
                productSizeId: item.productSizeId,
                quantity:     item.quantity,
                id:           foundProduct?.id    ?? null,
                productName:  foundProduct?.name  ?? 'Sản phẩm',
                size:         foundSize?.sizeName  ?? 'M',
                price:        foundSize?.price     ?? 0,
                productImage: foundProduct?.imageUrl ?? '☕',
            };
        });
    } catch {
        return cartItems.map(item => ({
            cartItemId: item.id,
            userId: item.userId,
            productSizeId: item.productSizeId,
            quantity: item.quantity,
            productName: 'Sản phẩm', size: 'M', price: 0, productImage: '☕',
        }));
    }
}

function loadCartFromStorage() {
    try { cart = JSON.parse(localStorage.getItem('cart') || '[]'); }
    catch { cart = []; }
}

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
    window.cart = cart;
    updateCartBadge();
}

/**
 * Thêm vào giỏ hàng – gọi POST /cart-items nếu có token
 * @param {object} product - ProductResp { id, name, imageUrl, ... }
 * @param {object} size    - ProductSizeResp { id, sizeName, price }
 * @param {number} quantity
 */
async function addToCart(product, size, quantity = 1) {
    const token = sessionStorage.getItem('authToken');
    const user  = JSON.parse(sessionStorage.getItem('user') || '{}');

    if (!token || !user.id) {
        showNotification('Vui lòng đăng nhập để thêm vào giỏ hàng.', 'error');
        setTimeout(() => {
            window.location.href = '../Auth/Login.html';
        }, 1500);
        return;
    }

    const newItem = {
        cartItemId:    null,
        id:            product.id,
        productName:   product.name,
        price:         size.price,
        size:          size.sizeName || size.size,
        quantity,
        productImage:  product.imageUrl || product.image || '☕',
        productSizeId: size.id,
        userId:        user.id || null,
    };

    const existingIdx = cart.findIndex(c =>
        c.id === newItem.id && c.size === newItem.size
    );

    try {
        if (existingIdx >= 0) {
            const existing = cart[existingIdx];
            const newQty   = existing.quantity + quantity;
            if (existing.cartItemId) {
                // Gọi PUT /cart-items/{id}
                await fetchWithAuth(`/cart-items/${existing.cartItemId}`, {
                    method: 'PUT',
                    body: JSON.stringify({ quantity: newQty }),
                });
            } else {
                // Gọi POST /cart-items
                await fetchWithAuth('/cart-items', {
                    method: 'POST',
                    body: JSON.stringify({ userId: user.id, productSizeId: size.id, quantity: newQty }),
                });
            }
            cart[existingIdx].quantity = newQty;
        } else {
            // Gọi POST /cart-items
            await fetchWithAuth('/cart-items', {
                method: 'POST',
                body: JSON.stringify({ userId: user.id, productSizeId: size.id, quantity }),
            });
            cart.push(newItem);
        }
    } catch {
        existingIdx >= 0 ? (cart[existingIdx].quantity += quantity) : cart.push(newItem);
    }

    saveCart();
    showNotification(`✅ Đã thêm "${product.name}" vào giỏ!`);
}

/**
 * Xóa cart item – gọi DELETE /cart-items/{id} nếu có token
 */
async function removeFromCart(index) {
    const item  = cart[index];
    if (!item) return;
    const token = sessionStorage.getItem('authToken');
    if (token && item.cartItemId) {
        try {
            await fetchWithAuth(`/cart-items/${item.cartItemId}`, { method: 'DELETE' });
        } catch { /* fallback local */ }
    }
    cart.splice(index, 1);
    saveCart();
    renderCartDrawer();
}

function updateCartBadge() {
    const count = cart.reduce((s, i) => s + i.quantity, 0);
    const badge = document.getElementById('cartCount');
    if (badge) badge.textContent = count > 0 ? count : '0';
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

    list.innerHTML = cart.map((item, idx) => {
        const fullImg = item.productImage && item.productImage !== '☕' 
            ? window.getFullImageUrl(item.productImage) 
            : null;

        return `
        <div class="cart-item">
            <div class="cart-item__icon">
                ${fullImg
                    ? `<img src="${fullImg}" alt="${escapeHtml(item.productName)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;">`
                    : `☕`
                }
            </div>
            <div class="cart-item__info">
                <div class="cart-item-name">${escapeHtml(item.productName)} <span style="font-weight:500;color:#9ca3af;font-size:0.78em;">${escapeHtml(item.size || 'M')}</span></div>
                <div class="cart-item-price">${item.quantity} × ${formatCurrency(item.price)}</div>
            </div>
            <button class="cart-item-remove" onclick="removeFromCart(${idx})" title="Xóa">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
        `;
    }).join('');

    updateCartTotal();
    updateCartBadge();
}

function updateCartTotal() {
    const total = cart.reduce((s, i) => s + i.quantity * i.price, 0);
    const el = document.getElementById('cartTotal');
    if (el) el.textContent = formatCurrency(total);
}

function goToCheckout() {
    if (cart.length === 0) { showNotification('⚠️ Giỏ hàng trống!'); return; }
    closeCartDrawer();
    navigateTo('checkout');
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
window.PAGE_ROUTES       = PAGE_ROUTES;
window.navigateTo        = navigateTo;
window.addToCart         = addToCart;
window.removeFromCart    = removeFromCart;
window.formatCurrency    = formatCurrency;
window.escapeHtml        = escapeHtml;
window.loadPage          = loadPage;
window.showNotification  = showNotification;
window.updateCartBadge   = updateCartBadge;
window.openCartDrawer    = openCartDrawer;
window.closeCartDrawer   = closeCartDrawer;
window.loadCart          = loadCart;
window.cart              = cart;
// Expose 2 fetch helpers cho sub-page dùng trực tiếp (truyền endpoint tùy ý)
window.fetchWithoutAuth  = fetchWithoutAuth;
window.fetchWithAuth     = fetchWithAuth;
window.loadUserProfile   = loadUserProfile;
