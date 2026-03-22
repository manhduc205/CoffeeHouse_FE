/**
 * MenuPage.js - Menu Page Logic
 * Handles product listing, filtering, sorting, and search
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/products`;
const CATEGORIES_ENDPOINT = `${API_BASE_URL}/categories`;

// ========== STATE ==========
let allProducts = [];
let filteredProducts = [];
let allCategories = [];
let currentSort = 'name';
let currentCategory = 'all';
let currentPage = 1;
const itemsPerPage = 12;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    loadCategories();
    loadProducts();
    initializeEventListeners();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Filter
    document.getElementById('categoryFilter')?.addEventListener('change', handleFilterChange);
    document.getElementById('searchInput')?.addEventListener('keyup', debounce(handleSearch, 300));
    document.getElementById('btnFilter')?.addEventListener('click', handleFilterChange);
    document.getElementById('btnResetFilter')?.addEventListener('click', resetFilters);

    // Sort
    document.querySelectorAll('.sort-btn').forEach(btn => {
        btn.addEventListener('click', handleSort);
    });
}

// ========== LOAD CATEGORIES ==========
async function loadCategories() {
    try {
        const response = await fetch(CATEGORIES_ENDPOINT);
        if (!response.ok) throw new Error('Failed to load categories');

        allCategories = await response.json();
        renderCategoryFilter();
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

// ========== RENDER CATEGORY FILTER ==========
function renderCategoryFilter() {
    const select = document.getElementById('categoryFilter');
    if (!select) return;

    select.innerHTML = '<option value="all">Tất Cả Danh Mục</option>';
    allCategories.forEach(category => {
        const option = document.createElement('option');
        option.value = category.id;
        option.textContent = category.name;
        select.appendChild(option);
    });
}

// ========== LOAD PRODUCTS ==========
async function loadProducts() {
    try {
        const response = await fetch(PRODUCTS_ENDPOINT);
        if (!response.ok) throw new Error('Failed to load products');

        allProducts = await response.json();
        filteredProducts = [...allProducts];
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

    // Pagination
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    const paginatedProducts = filteredProducts.slice(start, end);

    container.innerHTML = paginatedProducts.map(product => `
        <div class="product-card">
            <div class="product-image">☕</div>
            <div class="product-content">
                <div class="product-category">${getProductCategory(product.categoryId)}</div>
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

// ========== GET PRODUCT CATEGORY NAME ==========
function getProductCategory(categoryId) {
    const category = allCategories.find(c => c.id === categoryId);
    return category ? category.name : 'Khác';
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
        <div class="empty-state" style="grid-column: 1 / -1;">
            <span class="empty-icon">📭</span>
            <div class="empty-title">Không có sản phẩm</div>
            <div class="empty-desc">Vui lòng thử thay đổi bộ lọc hoặc quay lại sau</div>
            <button class="btn-back" onclick="resetFilters()">Đặt Lại Bộ Lọc</button>
        </div>
    `;
}

// ========== HANDLE FILTER CHANGE ==========
function handleFilterChange() {
    currentCategory = document.getElementById('categoryFilter')?.value || 'all';
    currentPage = 1;
    applyFilters();
}

// ========== HANDLE SEARCH ==========
function handleSearch() {
    currentPage = 1;
    applyFilters();
}

// ========== APPLY FILTERS ==========
function applyFilters() {
    const searchTerm = document.getElementById('searchInput')?.value.toLowerCase() || '';

    filteredProducts = allProducts.filter(product => {
        const matchesCategory = currentCategory === 'all' || product.categoryId == currentCategory;
        const matchesSearch = searchTerm === '' ||
            product.name.toLowerCase().includes(searchTerm) ||
            product.description?.toLowerCase().includes(searchTerm);

        return matchesCategory && matchesSearch;
    });

    // Apply sort
    sortProducts();
    renderProducts();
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
        case 'newest':
            filteredProducts.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
            break;
    }
}

// ========== RESET FILTERS ==========
function resetFilters() {
    document.getElementById('categoryFilter').value = 'all';
    document.getElementById('searchInput').value = '';
    currentCategory = 'all';
    currentPage = 1;
    currentSort = 'name';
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
    modal.innerHTML = `
        <div class="modal-content" style="max-width: 400px;">
            <div class="modal-header">
                <h2 class="modal-title">Chọn Size - ${escapeHtml(product.name)}</h2>
                <button class="modal-close" onclick="this.closest('.modal').remove()" style="background: none; border: none; font-size: 1.5rem; cursor: pointer; color: #666;">&times;</button>
            </div>
            <div class="modal-body">
                <div style="display: flex; flex-direction: column; gap: 10px;">
                    ${sizes.map((size, idx) => `
                        <button onclick="selectSize(${idx})" style="padding: 12px; border: 2px solid #e0e0e0; border-radius: 6px; background: white; cursor: pointer; font-weight: 600; transition: all 0.2s; font-size: 0.95rem; text-align: left;">
                            <strong>${size.size}</strong> - ${formatCurrency(size.price)}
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

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// ========== INITIALIZE ==========
window.addEventListener('load', updateCartBadge);
