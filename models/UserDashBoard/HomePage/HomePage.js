/**
 * HomePage.js - Home Page Logic
 * Handles featured products, slideshow, and page initialization
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';

// ========== STATE ==========
let featuredProducts = [];
let slideIndex = 0;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    loadFeaturedProducts();
    startSlideshow();
});

// ========== LOAD FEATURED PRODUCTS ==========
async function loadFeaturedProducts() {
    try {
        const response = await fetch(`${API_BASE_URL}/products?limit=8`);
        if (!response.ok) throw new Error('Failed to load products');

        const products = await response.json();
        featuredProducts = products.slice(0, 8);
        renderFeaturedProducts();
    } catch (error) {
        console.error('Error loading featured products:', error);
        showEmptyState();
    }
}

// ========== RENDER FEATURED PRODUCTS ==========
function renderFeaturedProducts() {
    const container = document.getElementById('featuredProducts');
    if (!container) return;

    if (!featuredProducts || featuredProducts.length === 0) {
        showEmptyState();
        return;
    }

    container.innerHTML = featuredProducts.map(product => `
        <div class="product-card">
            <div class="product-image">☕</div>
            <div class="product-content">
                <div class="product-name">${escapeHtml(product.name)}</div>
                <div class="product-price">${formatCurrency(product.price || 0)}</div>
                <button class="btn-product" onclick="selectProductForOrder('${escapeJsonString(JSON.stringify(product))}')">
                    Thêm vào giỏ
                </button>
            </div>
        </div>
    `).join('');
}

// ========== SHOW EMPTY STATE ==========
function showEmptyState() {
    const container = document.getElementById('featuredProducts');
    if (!container) return;

    container.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
            <span class="empty-icon">📭</span>
            <div class="empty-title">Không có sản phẩm</div>
            <div class="empty-desc">Vui lòng quay lại sau</div>
        </div>
    `;
}

// ========== START SLIDESHOW ==========
function startSlideshow() {
    // Slideshow logic if needed
    setInterval(() => {
        // Rotate through featured products
        slideIndex = (slideIndex + 1) % Math.max(1, featuredProducts.length);
    }, 5000);
}

// ========== SELECT PRODUCT FOR ORDER ==========
function selectProductForOrder(productJson) {
    try {
        const product = JSON.parse(productJson);
        const sizes = [
            { size: 'M', price: product.price },
            { size: 'L', price: product.price * 1.1 },
            { size: 'XL', price: product.price * 1.2 }
        ];

        window.selectedProductForOrder = product;
        window.availableSizes = sizes;

        showSizeSelector(product, sizes);
    } catch (error) {
        console.error('Error parsing product:', error);
        alert('Lỗi khi xử lý sản phẩm!');
    }
}

// ========== SHOW SIZE SELECTOR MODAL ==========
function showSizeSelector(product, sizes) {
    const modal = document.createElement('div');
    modal.className = 'modal show';
    modal.id = 'sizeModal';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 400px;">
            <div class="modal-header">
                <h2 class="modal-title">Chọn Size</h2>
                <button class="modal-close" onclick="this.closest('.modal').remove()" style="background: none; border: none; font-size: 1.5rem; cursor: pointer; color: #666;">&times;</button>
            </div>
            <div class="modal-body">
                <div style="display: flex; flex-direction: column; gap: 10px;">
                    ${sizes.map((size, idx) => `
                        <button onclick="selectSize(${idx})" style="padding: 12px; border: 2px solid #e0e0e0; border-radius: 6px; background: white; cursor: pointer; font-weight: 600; transition: all 0.2s; font-size: 0.95rem;">
                            ${size.size} - ${formatCurrency(size.price)}
                        </button>
                    `).join('')}
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
}

// ========== SELECT SIZE ==========
function selectSize(sizeIndex) {
    const product = window.selectedProductForOrder;
    const sizes = window.availableSizes;
    const selectedSize = sizes[sizeIndex];

    addToCart(product, selectedSize, 1);
    document.getElementById('sizeModal')?.remove();
}

// ========== ADD TO CART ==========
function addToCart(product, size, quantity) {
    try {
        let cart = JSON.parse(localStorage.getItem('cart') || '[]');

        // Check if product with same size already exists
        const existingItem = cart.find(item =>
            item.id === product.id && item.size === size.size
        );

        if (existingItem) {
            existingItem.quantity += quantity;
        } else {
            cart.push({
                id: product.id,
                name: product.name,
                price: size.price,
                size: size.size,
                quantity: quantity,
                image: product.image || '☕'
            });
        }

        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartBadge();
        showNotification(`Đã thêm ${product.name} (${size.size}) vào giỏ hàng!`);
    } catch (error) {
        console.error('Error adding to cart:', error);
        alert('Lỗi khi thêm vào giỏ hàng!');
    }
}

// ========== UPDATE CART BADGE ==========
function updateCartBadge() {
    try {
        const cart = JSON.parse(localStorage.getItem('cart') || '[]');
        const badge = document.getElementById('cartBadge');
        if (badge) {
            const total = cart.reduce((sum, item) => sum + item.quantity, 0);
            badge.textContent = total;
        }
    } catch (error) {
        console.error('Error updating cart badge:', error);
    }
}

// ========== SHOW NOTIFICATION ==========
function showNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #B6DA9F, #9FC885);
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

function escapeJsonString(jsonString) {
    return jsonString.replace(/'/g, '&#39;').replace(/"/g, '&quot;');
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}

// ========== INITIALIZE CART BADGE ==========
window.addEventListener('load', updateCartBadge);
