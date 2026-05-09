// ========== CONFIG ==========
import { BASE_URL } from '../../utils/config.js';

const PAGE_ROUTES = {
    home: '/models/UserDashBoard/HomePage/HomePage.html',
    menu: '/models/UserDashBoard/MenuPage/MenuPage.html',
    checkout: '/models/UserDashBoard/CheckoutPage/CheckoutPage.html',
    myOrders: '/models/UserDashBoard/MyOrders/MyOrders.html',
    productDetail: '/models/UserDashBoard/ProductDetail/ProductDetail.html',
    category: '/models/UserDashBoard/CategoryPage/CategoryPage.html',
    payment: '/models/UserDashBoard/PaymentPage/PaymentPage.html',
    orderSuccess: '/models/UserDashBoard/OrderSuccess/OrderSuccess.html',
    about: '/models/UserDashBoard/About/About.html',
    profile: '/models/UserDashBoard/ProfilePage/ProfilePage.html'
};

// ========== HELPERS ==========
const Helpers = {
    formatCurrency: (value) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value),
    escapeHtml: (text) => {
        const div = document.createElement('div');
        div.textContent = text ?? '';
        return div.innerHTML;
    },
    getFullImageUrl: (rawUrl) => {
        if (!rawUrl) return '';
        const trimmed = String(rawUrl).trim();
        if (/^https?:\/\//i.test(trimmed)) return trimmed;
        let cleanPath = trimmed.replace(/\\/g, '/').replace(/^src\/Assets\//i, 'Assets/').replace(/^\/+/, '');
        if (!cleanPath.startsWith('Assets/')) cleanPath = 'Assets/' + cleanPath;
        return `${BASE_URL}/${cleanPath}`;
    }
};

// ========== SPA ROUTER (Single Responsibility: Handle Navigation & Loading) ==========
class Router {
    constructor(routes) {
        this.routes = routes;
        this.currentRoute = null;
    }

    navigateTo(routeKey) {
        const path = routeKey?.startsWith('./') ? routeKey : (this.routes[routeKey] || null);
        if (!path) return console.warn(`Route not found: ${routeKey}`);
        this.currentRoute = routeKey;
        this.updateActiveNav(routeKey);
        this.loadPage(path);
    }

    updateActiveNav(routeKey) {
        document.querySelectorAll('.main-nav__link').forEach(link => {
            link.classList.toggle('active', link.dataset.route === routeKey);
        });
    }

    async loadPage(pagePath) {
        const container = document.getElementById('pageContainer');
        if (!container) return;
        container.innerHTML = `<div style="text-align:center;padding:80px;color:#9ca3af;">Đang tải...</div>`;

        try {
            const response = await fetch(pagePath);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const html = await response.text();

            const temp = document.createElement('div');
            temp.innerHTML = html;

            temp.querySelectorAll('style, link[rel="stylesheet"]').forEach(style => {
                const id = style.id || `style-${Math.random().toString(36).substring(2)}`;
                style.id = id;
                if (!document.getElementById(id)) document.head.appendChild(style.cloneNode(true));
                style.remove();
            });

            container.innerHTML = temp.innerHTML;

            temp.querySelectorAll('script').forEach(script => {
                if (script.src) {
                    if (!document.querySelector(`script[src="${script.src}"]`)) {
                        const s = document.createElement('script');
                        s.src = script.src;
                        s.onload = () => this.triggerPageInit(script.src);
                        document.body.appendChild(s);
                    } else {
                        setTimeout(() => this.triggerPageInit(script.src), 0);
                    }
                } else {
                    try { eval(script.textContent); } catch (e) { console.error(e); }
                }
            });
        } catch (error) {
            container.innerHTML = `<div style="text-align:center;padding:80px;">Không thể tải trang</div>`;
        }
    }

    triggerPageInit(src) {
        const inits = {
            'HomePage.js': () => { window.loadHpProducts?.(); window.loadHpCategories?.(); },
            'MenuPage.js': () => window.loadMenuData?.(),
            'MyOrders.js': () => window.loadUserOrders?.(),
            'ProductDetail.js': () => window.initProductDetailPage?.(),
            'CheckoutPage.js': () => window.initCheckoutPage?.(),
            'OrderSuccess.js': () => window.initOrderSuccess?.(),
            'ProfilePage.js': () => window.initProfilePage?.()
        };
        for (const [key, fn] of Object.entries(inits)) {
            if (src.includes(key)) fn();
        }
    }
}

// ========== AUTH MANAGER (Single Responsibility: Handle Auth state) ==========
class AuthManager {
    static isLoggedIn() {
        return Boolean(sessionStorage.getItem('authToken') && sessionStorage.getItem('user'));
    }

    static async loadProfile() {
        if (!this.isLoggedIn()) return this.syncUI(null);
        try {
            const res = await window.fetchWithAuth('/users/me');
            if (res?.success && res.data) {
                sessionStorage.setItem('user', JSON.stringify(res.data));
                this.syncUI(res.data);
            }
        } catch {
            const user = JSON.parse(sessionStorage.getItem('user') || 'null');
            this.syncUI(user);
        }
    }

    static syncUI(user) {
        const loggedIn = !!user;
        const els = {
            menuWrap: document.getElementById('userMenuWrap'),
            btnLogin: document.getElementById('btnLogin'),
            btnLogMob: document.getElementById('btnLoginMobile'),
            btnOutMob: document.getElementById('btnLogoutMobile')
        };

        if (els.menuWrap) els.menuWrap.style.display = loggedIn ? 'block' : 'none';
        if (els.btnLogin) els.btnLogin.style.display = loggedIn ? 'none' : 'inline-flex';
        if (els.btnLogMob) els.btnLogMob.style.display = loggedIn ? 'none' : 'flex';
        if (els.btnOutMob) els.btnOutMob.style.display = loggedIn ? 'flex' : 'none';

        if (loggedIn) {
            const name = user.fullName || user.username || 'User';
            const initial = document.getElementById('userInitial');
            if (initial) initial.textContent = name.charAt(0).toUpperCase();
            const nameEl = document.getElementById('dropdownUserName');
            if (nameEl) nameEl.textContent = name;
        }
    }

    static logout() {
        ['authToken', 'user', 'userType'].forEach(k => sessionStorage.removeItem(k));
        localStorage.removeItem('cart');
        window.location.href = '../Auth/Login.html';
    }
}

// ========== CART MANAGER (Single Responsibility: API/Local cart logic) ==========
class CartManager {
    constructor() {
        this.items = [];
    }

    async loadCart() {
        if (AuthManager.isLoggedIn()) {
            try {
                const res = await window.fetchWithAuth('/cart-items/myCart');
                if (res?.success && res.data) {
                    this.items = res.data.map(i => ({
                        cartItemId: i.id, productSizeId: i.productSizeId, id: i.productSizeId,
                        productName: i.productName || 'Sản phẩm', size: i.sizeName || 'M',
                        price: i.price || 0, quantity: i.quantity, productImage: i.productImageUrl || '☕'
                    }));
                }
            } catch { this.items = []; }
        } else {
            this.items = JSON.parse(localStorage.getItem('cart') || '[]');
        }
        this.saveLocally();
    }

    saveLocally() {
        localStorage.setItem('cart', JSON.stringify(this.items));
        window.cart = this.items;
        UIManager.updateCartBadge(this.items);
        UIManager.renderCartDrawer(this.items);
    }

    async add(product, size, quantity = 1) {
        if (!AuthManager.isLoggedIn()) {
            window.showNotification?.('Vui lòng đăng nhập!', 'error');
            return setTimeout(() => window.location.href = '/models/Auth/Login.html', 1500);
        }

        const user = JSON.parse(sessionStorage.getItem('user'));
        const existingIdx = this.items.findIndex(c => c.id === product.id && c.size === (size.sizeName || size.size));

        try {
            if (existingIdx >= 0) {
                const item = this.items[existingIdx];
                const newQty = item.quantity + quantity;
                await window.fetchWithAuth(item.cartItemId ? `/cart-items/${item.cartItemId}` : '/cart-items', {
                    method: item.cartItemId ? 'PUT' : 'POST',
                    body: JSON.stringify({ userId: user.id, productSizeId: size.id, quantity: newQty })
                });
            } else {
                await window.fetchWithAuth('/cart-items', {
                    method: 'POST',
                    body: JSON.stringify({ userId: user.id, productSizeId: size.id, quantity })
                });
            }
            await this.loadCart();
            window.showNotification?.('Thêm vào giỏ thành công!', 200);
        } catch {
            window.showNotification?.('Lỗi thêm giỏ hàng', 'error');
        }
    }

    async remove(index) {
        const item = this.items[index];
        if (AuthManager.isLoggedIn() && item?.cartItemId) {
            try { await window.fetchWithAuth(`/cart-items/${item.cartItemId}`, { method: 'DELETE' }); }
            catch { /* ignore */ }
        }
        this.items.splice(index, 1);
        this.saveLocally();
    }
}

// ========== UI MANAGER (Single Responsibility: Events and DOM manipulation) ==========
class UIManager {
    static initEvents() {
        document.getElementById('btnCart')?.addEventListener('click', this.openCartDrawer);
        document.querySelectorAll('#cartOverlay, #btnCloseCart, #btnCloseCart2').forEach(el =>
            el?.addEventListener('click', this.closeCartDrawer)
        );
        document.getElementById('btnCheckout')?.addEventListener('click', () => {
            if (!window.cart?.length) return window.showNotification?.('Giỏ trống!', 400);
            sessionStorage.setItem('checkoutEntrySource', 'drawer');
            sessionStorage.setItem('checkoutBackRoute', App.router.currentRoute || 'home');
            this.closeCartDrawer();
            App.router.navigateTo('checkout');
        });

        document.getElementById('btnUserMenu')?.addEventListener('click', (e) => {
            if (AuthManager.isLoggedIn()) { e.stopPropagation(); document.getElementById('userDropdown')?.classList.toggle('show'); }
        });
        document.querySelectorAll('#btnLogout, #btnLogoutMobile').forEach(el =>
            el?.addEventListener('click', (e) => { e.preventDefault(); AuthManager.logout(); })
        );
        document.getElementById('btnHamburger')?.addEventListener('click', () =>
            document.getElementById('mobileNav')?.classList.toggle('show')
        );

        document.addEventListener('click', e => {
            const d = document.getElementById('userDropdown'), b = document.getElementById('btnUserMenu');
            if (d && !d.contains(e.target) && !b?.contains(e.target)) d.classList.remove('show');
            const routeTarget = e.target.closest('[data-route]');
            if (routeTarget) {
                e.preventDefault();
                document.getElementById('mobileNav')?.classList.remove('show');
                App.router.navigateTo(routeTarget.dataset.route);
            }
        });

        // Search events simplified
        const sToggle = document.getElementById('btnSearchToggle'), sDrop = document.getElementById('searchDropdown'), sInp = document.getElementById('searchInput');
        if (sToggle && !sToggle.dataset.bound) {
            sToggle.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); sDrop.classList.toggle('show'); sInp.focus(); });
            sInp.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    if (sInp.value.trim()) { sessionStorage.setItem('menuSearchKeyword', sInp.value.trim()); App.router.navigateTo('menu'); sDrop.classList.remove('show'); }
                }
            });
            sToggle.dataset.bound = 'true';
        }
    }

    static openCartDrawer() {
        document.getElementById('cartDrawer')?.classList.add('open');
        document.getElementById('cartOverlay')?.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    static closeCartDrawer() {
        document.getElementById('cartDrawer')?.classList.remove('open');
        document.getElementById('cartOverlay')?.classList.remove('show');
        document.body.style.overflow = '';
    }

    static updateCartBadge(items) {
        const count = items.reduce((s, i) => s + i.quantity, 0);
        const b = document.getElementById('cartCount'), d = document.getElementById('drawerCartCount');
        if (b) b.textContent = count > 0 ? count : '0';
        if (d) d.textContent = `${count} sản phẩm`;
    }

    static renderCartDrawer(items) {
        const list = document.getElementById('cartItems');
        if (!list) return;

        if (!items || !items.length) {
            list.innerHTML = `<div class="cart-empty"><p>Giỏ hàng đang trống</p></div>`;
            return document.getElementById('cartTotal').textContent = Helpers.formatCurrency(0);
        }

        list.innerHTML = items.map((item, idx) => `
            <div class="cart-item">
                <div class="cart-item__icon">${item.productImage !== '☕' ? `<img src="${Helpers.getFullImageUrl(item.productImage)}" style="width:100%;height:100%;object-fit:cover;">` : '☕'}</div>
                <div class="cart-item__info">
                    <div class="cart-item-name">${Helpers.escapeHtml(item.productName)} - Size ${item.size}</div>
                    <div class="cart-item-price">${item.quantity} × ${Helpers.formatCurrency(item.price)}</div>
                </div>
                <button onclick="removeFromCart(${idx})" title="Xóa"><i class="fa-solid fa-xmark"></i></button>
            </div>`).join('');

        const total = items.reduce((s, i) => s + i.quantity * i.price, 0);
        if (document.getElementById('cartTotal')) document.getElementById('cartTotal').textContent = Helpers.formatCurrency(total);
    }
}

// ========== APP INITIALIZATION (Entry Point) ==========
const App = {
    router: new Router(PAGE_ROUTES),
    cart: new CartManager(),
    init() {
        document.addEventListener('DOMContentLoaded', async () => {
            await AuthManager.loadProfile();
            UIManager.initEvents();
            await this.cart.loadCart();

            if (!this.handlePaymentReturn()) {
                this.router.navigateTo('home');
            }
        });
    },
    handlePaymentReturn() {
        const p = new URLSearchParams(window.location.search);
        if (p.get('paymentGateway')?.toLowerCase() !== 'vnpay') return false;
        const success = p.get('success')?.toLowerCase() === 'true';
        sessionStorage.setItem('lastPaymentResult', JSON.stringify({ gateway: 'vnpay', success, orderCode: p.get('orderCode'), message: p.get('message') }));
        if (success) { localStorage.removeItem('cart'); this.cart.items = []; }
        window.history.replaceState({}, document.title, window.location.pathname);
        this.router.navigateTo('orderSuccess');
        return true;
    }
};

App.init();

// ========== GLOBALS (Backward Compatibility for Views) ==========
window.PAGE_ROUTES = PAGE_ROUTES;
window.navigateTo = (route) => App.router.navigateTo(route);
window.addToCart = (p, s, q) => App.cart.add(p, s, q);
window.removeFromCart = (idx) => App.cart.remove(idx);
window.formatCurrency = Helpers.formatCurrency;
window.escapeHtml = Helpers.escapeHtml;
window.getFullImageUrl = Helpers.getFullImageUrl;
window.loadPage = (path) => App.router.loadPage(path);
window.openCartDrawer = UIManager.openCartDrawer;
window.closeCartDrawer = UIManager.closeCartDrawer;
window.loadCart = () => App.cart.loadCart();
window.loadUserProfile = () => AuthManager.loadProfile();
