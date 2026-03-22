/**
 * CategoryPage.js - Category Page Logic
 * Filters and displays products by category
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/products`;
const CATEGORIES_ENDPOINT = `${API_BASE_URL}/categories`;

// ========== STATE ==========
let categoryId = null;
let categoryName = '';
let allProducts = [];
let filteredProducts = [];
let currentSort = 'name';
let currentPage = 1;
const itemsPerPage = 12;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    getCategoryFromURL();
    loadCategoryDetails();
    loadProducts();
    initializeEventListeners();
});

// ========== GET CATEGORY FROM URL ==========
function getCategoryFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    categoryId = urlParams.get('id') || localStorage.getItem('selectedCategoryId');

    if (!categoryId) {
        categoryId = 1; // Default category
    }
}

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    document.querySelectorAll('.sort-btn').forEach(btn => {
        btn.addEventListener('click', handleSort);
    });

    document.getElementById('btnReset')?.addEventListener('click', resetFilters);
}

// ========== LOAD CATEGORY DETAILS ==========
async function loadCategoryDetails() {
    try {
        const response = await fetch(`${CATEGORIES_ENDPOINT}/${categoryId}`);
        if (!response.ok) throw new Error('Failed to load category');

        const category = await response.json();
        categoryName = category.name;

        document.getElementById('categoryTitle').textContent = `☕ ${escapeHtml(category.name)}`;
        document.getElementById('categoryDesc').textContent = escapeHtml(category.description || 'Khám phá các sản phẩm đặc sắc từ danh mục này');
        document.getElementById('breadcrumbCategory').textContent = escapeHtml(category.name);
    } catch (error) {
        console.error('Error loading category:', error);
    }
}

// ========== LOAD PRODUCTS ==========
async function loadProducts() {
    try {
        const response = await fetch(PRODUCTS_ENDPOINT);
        if (!response.ok) throw new Error('Failed to load products');

        const products = await response.json();
        allProducts = products.filter(p => p.categoryId == categoryId);
        filteredProducts = [...allProducts];
        sortProducts();
        renderProducts();
    } catch (error) {
        console.error('Error loading products:', error);
        showEmptyState();
    }
}

// ========== RENDER PRODUCTS ==========
function renderProducts() {
    const container = document.getElementById('productsGrid');
    if (!container) return;

    if (!filteredProducts || filteredProducts.length === 0) {
        showEmptyState();
        return;
    }

    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    const paginatedProducts = filteredProducts.slice(start, end);

    container.innerHTML = paginatedProducts.map(product => `
        <div class="product-card">
            <div class="product-image">☕</div>
            <div class="product-content">
                <div class="product-name">${escapeHtml(product.name)}</div>
                <div class="product-description">${escapeHtml(product.description || 'Sản phẩm chất lượng cao')}</div>
                <div class="product-footer">
                    <div class="product-price">${formatCurrency(product.price || 0)}</div>
                    <button class="btn-add-to-cart" onclick="selectProductForOrder('${escapeJsonString(JSON.stringify(product))}')">
                        Thêm
                    </button>
                </div>
            </div>
        </div>
    `).join('');

    renderPagination();
}

// ========== RENDER PAGINATION ==========
function renderPagination() {
    const container = document.getElementById('paginationContainer');
    if (!container) return;

    const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    let html = '';
    for (let i = 1; i <= totalPages; i++) {
        const activeClass = i === currentPage ? 'active' : '';
        html += `<button class="pagination-btn ${activeClass}" onclick="goToPage(${i})">${i}</button>`;
    }

    container.innerHTML = html;
}

// ========== GO TO PAGE ==========
function goToPage(page) {
    currentPage = page;
    renderProducts();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ========== SHOW EMPTY STATE ==========
function showEmptyState() {
    const container = document.getElementById('productsGrid');
    if (!container) return;

    container.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px;">
            <span style="font-size: 4rem; display: block; margin-bottom: 16px;">📭</span>
            <div style="font-size: 1.5rem; font-weight: 700; color: #333; margin-bottom: 8px;">Không có sản phẩm</div>
            <div style="color: #666; margin-bottom: 24px;">Danh mục này chưa có sản phẩm nào</div>
            <button onclick="window.history.back()" style="padding: 10px 24px; background: linear-gradient(135deg, #B6DA9F, #9FC885); color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 700;">Quay Lại</button>
        </div>
    `;
}

// ========== HANDLE SORT ==========
function handleSort(e) {
    document.querySelectorAll('.sort-btn').forEach(btn => btn.classList.remove('active'));
    e.target.classList.add('active');

    currentSort = e.target.dataset.sort || 'name';
    currentPage = 1;
    sortProducts();
    renderProducts();
}

// ========== SORT PRODUCTS ==========
function sortProducts() {
    switch (currentSort) {
        case 'name':
            filteredProducts.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
            break;
        case 'price-low':
            filteredProducts.sort((a, b) => (a.price || 0) - (b.price || 0));
            break;
        case 'price-high':
            filteredProducts.sort((a, b) => (b.price || 0) - (a.price || 0));
            break;
    }
}

// ========== RESET FILTERS ==========
function resetFilters() {
    currentSort = 'name';
    currentPage = 1;
    filteredProducts = [...allProducts];
    sortProducts();
    renderProducts();
    document.querySelectorAll('.sort-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector('[data-sort="name"]')?.classList.add('active');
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

// ========== SHOW SIZE SELECTOR ==========
function showSizeSelector(product, sizes) {
    const modal = document.createElement('div');
    modal.className = 'modal show';
    modal.id = 'sizeModal';
    modal.style.display = 'flex';
    modal.style.cssText += `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        z-index: 9999;
        justify-content: center;
        align-items: center;
    `;

    modal.innerHTML = `
        <div style="background: white; border-radius: 12px; max-width: 400px; width: 90%; padding: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 2px solid #e0e0e0;">
                <h2 style="font-size: 1.1rem; font-weight: 800; margin: 0; color: #333;">Chọn Size</h2>
                <button onclick="this.closest('.modal').remove()" style="background: none; border: none; font-size: 1.5rem; cursor: pointer; color: #666;">&times;</button>
            </div>
            <div style="display: flex; flex-direction: column; gap: 10px;">
                ${sizes.map((size, idx) => `
                    <button onclick="selectSize(${idx})" style="padding: 12px; border: 2px solid #e0e0e0; border-radius: 6px; background: white; cursor: pointer; font-weight: 600; transition: all 0.2s; font-size: 0.95rem; text-align: left;">
                        <strong>${size.size}</strong> - ${formatCurrency(size.price)}
                    </button>
                `).join('')}
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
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
        const existingItem = cart.find(item => item.id === product.id && item.size === size.size);

        if (existingItem) {
            existingItem.quantity += quantity;
        } else {
            cart.push({
                id: product.id,
                name: product.name,
                price: size.price,
                size: size.size,
                quantity: quantity,
                image: '☕'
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

window.addEventListener('load', updateCartBadge);
