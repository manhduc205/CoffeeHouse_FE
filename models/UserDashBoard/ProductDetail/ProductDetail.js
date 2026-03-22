/**
 * ProductDetail.js - Product Detail Page Logic
 * Displays detailed product information with size and quantity selection
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/products`;
const CATEGORIES_ENDPOINT = `${API_BASE_URL}/categories`;
const SELECTED_PRODUCT_KEY = 'selectedProductData';

// ========== STATE ==========
let product = null;
let selectedSize = 'M';
let selectedQuantity = 1;
let allCategories = [];

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    getProductFromURL();
    loadCategories();
    loadProduct();
});

// ========== GET PRODUCT FROM URL ==========
function getProductFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    const productId = urlParams.get('id') || localStorage.getItem('selectedProductId');

    if (!productId) {
        showError('Không tìm thấy sản phẩm');
        return;
    }

    return productId;
}

// ========== LOAD CATEGORIES ==========
async function loadCategories() {
    try {
        const response = await fetch(CATEGORIES_ENDPOINT);
        if (!response.ok) throw new Error('Failed to load categories');
        allCategories = await response.json();
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

// ========== LOAD PRODUCT ==========
async function loadProduct() {
    const cachedProduct = getCachedProduct();
    if (cachedProduct) {
        product = cachedProduct;
        renderProduct();
        return;
    }

    try {
        const productId = getProductFromURL();
        if (!productId) return;

        const response = await fetch(`${PRODUCTS_ENDPOINT}/${productId}`);
        if (!response.ok) throw new Error('Failed to load product');

        product = await response.json();
        localStorage.setItem(SELECTED_PRODUCT_KEY, JSON.stringify(product));
        renderProduct();
    } catch (error) {
        console.error('Error loading product:', error);
        showError('Không thể tải sản phẩm');
    }
}

function getCachedProduct() {
    try {
        const cached = localStorage.getItem(SELECTED_PRODUCT_KEY);
        return cached ? JSON.parse(cached) : null;
    } catch (error) {
        console.warn('Không thể đọc cache sản phẩm:', error);
        return null;
    }
}

// ========== RENDER PRODUCT ==========
function renderProduct() {
    if (!product) return;

    const container = document.getElementById('productContainer');
    const categoryName = product.categoryName || getCategoryName(product.categoryId);

    container.innerHTML = `
        <div class="product-image-section">
            <div style="width: 100%;">
                <div class="product-image-large" id="mainImage" style="background-image: url('${product.imageUrl || ''}'); background-size: cover; background-position: center; border-radius: 20px;">
                    ${product.imageUrl ? '' : '☕'}
                </div>
                <div class="image-gallery">
                    <div class="thumbnail active" onclick="updateMainImage(this)" style="background-image: url('${product.imageUrl || ''}'); background-size: cover; background-position: center; border-radius: 12px;"></div>
                </div>
            </div>
            </div>
        </div>

        <div class="product-info-section">
            <div class="product-category-badge">${escapeHtml(categoryName)}</div>
            <h1 class="product-name-large">${escapeHtml(product.name)}</h1>

            <div class="product-rating">
                <span class="stars">★★★★★</span>
                <span class="rating-count">(245 đánh giá)</span>
            </div>

            <p class="product-description-large">
                ${escapeHtml(product.description || 'Sản phẩm chất lượng cao từ Coffee House')}
            </p>

            <div class="price-section">
                <span class="price-label">Giá:</span>
                <div class="price-current">${formatCurrency(product.price || 0)}</div>
            </div>

            <div class="size-selector">
                <label class="size-label">Chọn Kích Cỡ:</label>
                <div class="size-options">
                    <label class="size-option">
                        <input type="radio" name="size" value="M" checked onchange="selectSize('M', ${product.price})">
                        <div class="size-btn">
                            M
                            <span class="size-price">${formatCurrency(product.price)}</span>
                        </div>
                    </label>
                    <label class="size-option">
                        <input type="radio" name="size" value="L" onchange="selectSize('L', ${product.price * 1.1})">
                        <div class="size-btn">
                            L
                            <span class="size-price">${formatCurrency(product.price * 1.1)}</span>
                        </div>
                    </label>
                    <label class="size-option">
                        <input type="radio" name="size" value="XL" onchange="selectSize('XL', ${product.price * 1.2})">
                        <div class="size-btn">
                            XL
                            <span class="size-price">${formatCurrency(product.price * 1.2)}</span>
                        </div>
                    </label>
                </div>
            </div>

            <div class="quantity-selector">
                <label class="quantity-label">Số Lượng:</label>
                <div class="quantity-control">
                    <button class="quantity-btn" onclick="decreaseQuantity()">−</button>
                    <input type="number" class="quantity-input" id="quantityInput" value="1" min="1" max="100" onchange="updateQuantity(this.value)">
                    <button class="quantity-btn" onclick="increaseQuantity()">+</button>
                </div>
            </div>

            <div class="action-buttons">
                <button class="btn-add-to-cart" onclick="handleAddToCart()">
                    🛒 Thêm Vào Giỏ Hàng
                </button>
                <button class="btn-wishlist" onclick="addToWishlist()">
                    ♡ Yêu Thích
                </button>
            </div>

            <div class="product-details">
                <div class="detail-item">
                    <span class="detail-label">Thương Hiệu</span>
                    <span class="detail-value">Coffee House</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Tình Trạng</span>
                    <span class="detail-value" style="color: #22c55e; font-weight: 600;">✓ Còn Hàng</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Danh Mục</span>
                    <span class="detail-value">${escapeHtml(categoryName)}</span>
                </div>
                <div class="detail-item">
                    <span class="detail-label">Giao Hàng</span>
                    <span class="detail-value">2-3 giờ (Nội thành)</span>
                </div>
            </div>
        </div>
    `;

    updateCartBadge();
    localStorage.removeItem(SELECTED_PRODUCT_KEY);
}

// ========== GET CATEGORY NAME ==========
function getCategoryName(categoryId) {
    const category = allCategories.find(c => c.id === categoryId);
    return category ? category.name : 'Khác';
}

// ========== SELECT SIZE ==========
function selectSize(size, price) {
    selectedSize = size;
    document.getElementById('mainImage').textContent = '☕';
}

// ========== INCREASE QUANTITY ==========
function increaseQuantity() {
    selectedQuantity = Math.min(selectedQuantity + 1, 100);
    document.getElementById('quantityInput').value = selectedQuantity;
}

// ========== DECREASE QUANTITY ==========
function decreaseQuantity() {
    selectedQuantity = Math.max(selectedQuantity - 1, 1);
    document.getElementById('quantityInput').value = selectedQuantity;
}

// ========== UPDATE QUANTITY ==========
function updateQuantity(value) {
    selectedQuantity = Math.max(1, Math.min(parseInt(value) || 1, 100));
    document.getElementById('quantityInput').value = selectedQuantity;
}

// ========== UPDATE MAIN IMAGE ==========
function updateMainImage(element) {
    document.querySelectorAll('.thumbnail').forEach(thumb => {
        thumb.classList.remove('active');
    });
    element.classList.add('active');
}

// ========== HANDLE ADD TO CART ==========
function handleAddToCart() {
    if (!product) {
        alert('Lỗi khi tải sản phẩm!');
        return;
    }

    try {
        let cart = JSON.parse(localStorage.getItem('cart') || '[]');

        // Calculate price based on selected size
        let sizePrice = product.price;
        if (selectedSize === 'L') sizePrice *= 1.1;
        if (selectedSize === 'XL') sizePrice *= 1.2;

        const existingItem = cart.find(
            item => item.id === product.id && item.size === selectedSize
        );

        if (existingItem) {
            existingItem.quantity += selectedQuantity;
        } else {
            cart.push({
                id: product.id,
                name: product.name,
                price: sizePrice,
                size: selectedSize,
                quantity: selectedQuantity,
                image: '☕'
            });
        }

        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartBadge();
        showNotification(`Đã thêm ${selectedQuantity} ${product.name} (${selectedSize}) vào giỏ hàng!`);

        // Reset quantity
        selectedQuantity = 1;
        document.getElementById('quantityInput').value = 1;

    } catch (error) {
        console.error('Error adding to cart:', error);
        alert('Lỗi khi thêm vào giỏ hàng!');
    }
}

// ========== ADD TO WISHLIST ==========
function addToWishlist() {
    if (!product) return;

    try {
        let wishlist = JSON.parse(localStorage.getItem('wishlist') || '[]');
        const exists = wishlist.some(item => item.id === product.id);

        if (exists) {
            wishlist = wishlist.filter(item => item.id !== product.id);
            showNotification('Đã xóa khỏi danh sách yêu thích!', 'info');
        } else {
            wishlist.push({
                id: product.id,
                name: product.name,
                price: product.price
            });
            showNotification('Đã thêm vào danh sách yêu thích!', 'success');
        }

        localStorage.setItem('wishlist', JSON.stringify(wishlist));
    } catch (error) {
        console.error('Error adding to wishlist:', error);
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
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    const bgColor = type === 'error' ? 'linear-gradient(135deg, #f56565, #e53e3e)' :
                    type === 'success' ? 'linear-gradient(135deg, #B6DA9F, #9FC885)' :
                    'linear-gradient(135deg, #4299e1, #3182ce)';

    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${bgColor};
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

// ========== SHOW ERROR ==========
function showError(message) {
    const container = document.getElementById('productContainer');
    if (container) {
        container.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px;">
                <span style="font-size: 4rem; display: block; margin-bottom: 16px;">❌</span>
                <div style="font-size: 1.5rem; font-weight: 700; color: #333;">${escapeHtml(message)}</div>
                <button onclick="window.history.back()" style="margin-top: 24px; padding: 10px 24px; background: linear-gradient(135deg, #B6DA9F, #9FC885); color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 700;">Quay Lại</button>
            </div>
        `;
    }
}

// ========== UTILITY FUNCTIONS ==========
function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}

window.addEventListener('load', updateCartBadge);
