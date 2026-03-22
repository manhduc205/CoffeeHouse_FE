/**
 * index.js - Frontend Logic for User Dashboard (Customer Portal)
 * Handles navigation, cart management, and page routing
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';

// ========== STATE ==========
let cart = [];
let currentUser = null;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    checkAuthToken();
    loadUserProfile();
    initializeEventListeners();
    loadCart();
    loadHomePage();
});

// ========== AUTH CHECK ==========
function checkAuthToken() {
    const token = localStorage.getItem('authToken');
    if (!token) {
        window.location.href = '../Auth/Login.html';
        return;
    }
}

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Cart button
    document.getElementById('btnCart')?.addEventListener('click', openCartModal);

    // Cart modal
    document.getElementById('btnCloseCart')?.addEventListener('click', closeCartModal);
    document.getElementById('btnCloseCart2')?.addEventListener('click', closeCartModal);
    document.getElementById('btnCheckout')?.addEventListener('click', goToCheckout);

    // User menu
    document.getElementById('btnUserMenu')?.addEventListener('click', toggleUserDropdown);
    document.getElementById('btnLogout')?.addEventListener('click', logout);

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        const dropdown = document.getElementById('userDropdown');
        const userBtn = document.getElementById('btnUserMenu');
        if (dropdown && !dropdown.contains(e.target) && !userBtn.contains(e.target)) {
            dropdown.classList.remove('show');
        }
    });

    // Navigation links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const href = link.getAttribute('href');
            if (href.includes('Pages/')) {
                loadPage(href);
            }
        });
    });

    // Mobile menu links
    document.querySelectorAll('.mobile-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const href = link.getAttribute('href');
            if (href.includes('Pages/')) {
                loadPage(href);
            }
        });
    });

    // Close cart modal when clicking outside
    document.getElementById('cartModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'cartModal') closeCartModal();
    });
}

// ========== PAGE LOADING ==========
async function loadPage(pagePath) {
    try {
        const response = await fetch(pagePath);
        if (!response.ok) throw new Error(`Failed to load page: ${response.status}`);

        const html = await response.text();
        document.getElementById('pageContainer').innerHTML = html;

        // Execute any scripts in the loaded HTML
        const scripts = document.getElementById('pageContainer').querySelectorAll('script');
        scripts.forEach(script => {
            if (script.src) {
                const newScript = document.createElement('script');
                newScript.src = script.src;
                document.body.appendChild(newScript);
            } else {
                eval(script.textContent);
            }
        });
    } catch (error) {
        console.error('Error loading page:', error);
        document.getElementById('pageContainer').innerHTML = `
            <div style="text-align: center; padding: 40px; color: #999;">
                <p>Không thể tải trang. Vui lòng thử lại.</p>
            </div>
        `;
    }
}

function loadHomePage() {
    loadPage('./Pages/HomePage.html');
}

// ========== USER PROFILE ==========
function loadUserProfile() {
    try {
        const userStr = localStorage.getItem('user');
        currentUser = userStr ? JSON.parse(userStr) : {};

        const userName = currentUser.fullname || currentUser.username || 'Khách';
        const userInitial = userName.charAt(0).toUpperCase();

        document.getElementById('userInitial').textContent = userInitial;
    } catch (error) {
        console.error('Error loading user profile:', error);
    }
}

// ========== USER DROPDOWN ==========
function toggleUserDropdown(e) {
    e.stopPropagation();
    document.getElementById('userDropdown')?.classList.toggle('show');
}

// ========== LOGOUT ==========
function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    localStorage.removeItem('userType');
    localStorage.removeItem('cart');
    window.location.href = '../Auth/Login.html';
}

// ========== CART MANAGEMENT ==========
function loadCart() {
    try {
        const cartStr = localStorage.getItem('cart');
        cart = cartStr ? JSON.parse(cartStr) : [];
        updateCartBadge();
    } catch (error) {
        console.error('Error loading cart:', error);
        cart = [];
    }
}

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartBadge();
}

function addToCart(product, size, quantity = 1) {
    const cartItem = {
        id: product.id || product.productId,
        productName: product.name,
        price: size.price,
        size: size.size,
        quantity,
        productImage: product.image || '☕'
    };

    // Check if item already exists
    const existingItem = cart.find(item =>
        item.id === cartItem.id && item.size === cartItem.size
    );

    if (existingItem) {
        existingItem.quantity += quantity;
    } else {
        cart.push(cartItem);
    }

    saveCart();
    showNotification(`Đã thêm "${product.name}" vào giỏ hàng`);
}

function removeFromCart(index) {
    cart.splice(index, 1);
    saveCart();
    renderCartItems();
}

function updateCartBadge() {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    const badge = document.getElementById('cartCount');
    if (badge) {
        badge.textContent = count > 0 ? count : '0';
    }
}

// ========== CART MODAL ==========
function openCartModal() {
    renderCartItems();
    document.getElementById('cartModal').classList.add('show');
}

function closeCartModal() {
    document.getElementById('cartModal').classList.remove('show');
}

function renderCartItems() {
    const cartItems = document.getElementById('cartItems');
    if (!cartItems) return;

    if (!cart || cart.length === 0) {
        cartItems.innerHTML = `
            <div style="text-align: center; color: #999; padding: 40px 20px;">
                📭 Giỏ hàng trống
            </div>
        `;
        document.getElementById('btnCheckout').disabled = true;
        return;
    }

    document.getElementById('btnCheckout').disabled = false;

    cartItems.innerHTML = cart.map((item, idx) => `
        <div class="cart-item">
            <div class="cart-item-info">
                <div class="cart-item-name">${escapeHtml(item.productName)} (${escapeHtml(item.size)})</div>
                <div class="cart-item-price">
                    ${item.quantity}x ${formatCurrency(item.price)} = ${formatCurrency(item.quantity * item.price)}
                </div>
            </div>
            <button class="cart-item-remove" onclick="removeFromCart(${idx})">×</button>
        </div>
    `).join('');

    // Update total
    const total = cart.reduce((sum, item) => sum + (item.quantity * item.price), 0);
    document.getElementById('cartTotal').textContent = formatCurrency(total);
}

function goToCheckout() {
    if (cart.length === 0) {
        alert('Giỏ hàng trống!');
        return;
    }

    closeCartModal();
    loadPage('./Pages/CheckoutPage.html');
}

// ========== NOTIFICATION ==========
function showNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background-color: #dcfce7;
        color: #166534;
        padding: 14px 20px;
        border-radius: 6px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        z-index: 3000;
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 2000);
}

// ========== HELPER FUNCTIONS ==========
function formatCurrency(value) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND'
    }).format(value);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Make cart management functions available to loaded pages
window.addToCart = addToCart;
window.formatCurrency = formatCurrency;
window.escapeHtml = escapeHtml;
window.loadPage = loadPage;
window.showNotification = showNotification;
