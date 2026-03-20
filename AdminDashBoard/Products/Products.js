/**
 * Products.js - Frontend Logic for Products Management
 * Handles CRUD operations, multi-size pricing, image upload, and modal management
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api'; // Spring Boot API endpoint
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/products`;
const CATEGORIES_ENDPOINT = `${API_BASE_URL}/categories`;

// ========== STATE ==========
let currentMode = 'add'; // 'add' or 'edit'
let currentProductId = null;
let allProducts = [];
let allCategories = [];

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadCategoriesForDropdown();
    fetchAndRenderProducts();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Modal Controls
    document.getElementById('btnAddProduct')?.addEventListener('click', () => openProductModal('add'));
    document.getElementById('btnCloseModal')?.addEventListener('click', closeProductModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeProductModal);
    document.getElementById('btnCloseDetailModal')?.addEventListener('click', closeProductDetailModal);
    document.getElementById('btnCloseDetailModal2')?.addEventListener('click', closeProductDetailModal);

    // Form Submission
    document.getElementById('productForm')?.addEventListener('submit', handleFormSubmit);

    // Search
    document.getElementById('btnSearch')?.addEventListener('click', handleSearch);
    document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });

    // Sidebar Toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);

    // Close modals when clicking outside
    document.getElementById('productModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'productModal') closeProductModal();
    });
    document.getElementById('productDetailModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'productDetailModal') closeProductDetailModal();
    });
}

// ========== FETCH CATEGORIES FOR DROPDOWN ==========
async function loadCategoriesForDropdown() {
    try {
        const response = await fetch(CATEGORIES_ENDPOINT);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        allCategories = await response.json();
        const categorySelect = document.getElementById('productCategory');

        allCategories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.id;
            option.textContent = cat.name;
            categorySelect.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

// ========== FETCH & RENDER PRODUCTS ==========
async function fetchAndRenderProducts(keyword = '') {
    try {
        let url = PRODUCTS_ENDPOINT;
        if (keyword.trim()) {
            url += `?search=${encodeURIComponent(keyword)}`;
        }

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        allProducts = await response.json();
        renderTable(allProducts);
        updateTotalCount(allProducts.length);
    } catch (error) {
        console.error('Error fetching products:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function renderTable(products) {
    const tbody = document.getElementById('productsTableBody');

    if (!products || products.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="6" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có sản phẩm nào!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = products.map((product, index) => {
        const categoryName = getCategoryName(product.category_id);
        const statusBadge = product.is_active
            ? '<span class="badge-success">Hoạt động</span>'
            : '<span class="badge-danger">Ngừng bán</span>';

        return `
            <tr>
                <td>${index + 1}</td>
                <td>
                    <div class="product-name">
                        <strong>${escapeHtml(product.name)}</strong>
                    </div>
                </td>
                <td>
                    <span style="color: #555; font-weight: 500;">${escapeHtml(categoryName)}</span>
                </td>
                <td>
                    <span style="color: #777; font-size: 0.95em;">
                        ${escapeHtml(truncateText(product.description, 50))}
                    </span>
                </td>
                <td>${statusBadge}</td>
                <td>
                    <button class="btn-info" onclick="openProductDetailModal(${escapeHtml(JSON.stringify(product))})" title="Xem chi tiết">
                        👁️ Xem
                    </button>
                    <button class="btn-edit" onclick="openProductModal('edit', ${escapeHtml(JSON.stringify(product))})" title="Sửa">
                        ✏️ Sửa
                    </button>
                    <button class="btn-delete" onclick="handleDeleteProduct(${product.id})" title="Xóa">
                        🗑️ Xóa
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

function showTableEmpty() {
    const tbody = document.getElementById('productsTableBody');
    tbody.innerHTML = `
        <tr id="emptyState">
            <td colspan="6" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có sản phẩm nào!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalProducts').textContent = count;
}

// ========== MODAL MANAGEMENT - DETAIL ==========
function openProductDetailModal(product) {
    const modal = document.getElementById('productDetailModal');
    document.getElementById('detailName').textContent = product.name;
    document.getElementById('detailDescription').textContent = product.description || 'Không có mô tả';
    document.getElementById('detailImage').src = product.image || 'https://via.placeholder.com/150';

    // Populate size select
    const sizeSelect = document.getElementById('detailSizeSelect');
    sizeSelect.innerHTML = '';

    const sizes = [
        { name: 'M', price: product.price_M },
        { name: 'L', price: product.price_L },
        { name: 'XL', price: product.price_XL }
    ];

    sizes.forEach(size => {
        if (size.price) {
            const option = document.createElement('option');
            option.value = size.price;
            option.textContent = `Size ${size.name}`;
            sizeSelect.appendChild(option);
        }
    });

    updateDetailPrice();
    modal.classList.add('active');
}

function closeProductDetailModal() {
    document.getElementById('productDetailModal').classList.remove('active');
}

function updateDetailPrice() {
    const sizeSelect = document.getElementById('detailSizeSelect');
    const price = sizeSelect.value || 0;
    document.getElementById('detailPriceDisplay').textContent = formatPrice(price);
}

// ========== MODAL MANAGEMENT - ADD/EDIT ==========
function openProductModal(mode, product = null) {
    currentMode = mode;
    const modal = document.getElementById('productModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('productForm');

    form.reset();

    if (mode === 'add') {
        modalTitle.textContent = 'Thêm sản phẩm mới';
        document.getElementById('productId').value = '';
        document.getElementById('currentImage').style.display = 'none';
        currentProductId = null;
    } else if (mode === 'edit' && product) {
        modalTitle.textContent = 'Sửa sản phẩm';
        document.getElementById('productId').value = product.id || '';
        document.getElementById('productName').value = product.name || '';
        document.getElementById('productCategory').value = product.category_id || '';
        document.getElementById('productDescription').value = product.description || '';
        document.getElementById('priceM').value = product.price_M || '';
        document.getElementById('priceL').value = product.price_L || '';
        document.getElementById('priceXL').value = product.price_XL || '';
        document.getElementById('productActive').checked = product.is_active !== false;

        if (product.image) {
            document.getElementById('currentImage').style.display = 'inline-block';
            document.querySelector('#currentImage img').src = product.image;
        }

        currentProductId = product.id;
    }

    modal.classList.add('active');
}

function closeProductModal() {
    document.getElementById('productModal').classList.remove('active');
    document.getElementById('productForm').reset();
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    const productId = document.getElementById('productId').value;
    const productName = document.getElementById('productName').value.trim();
    const categoryId = document.getElementById('productCategory').value;
    const priceM = document.getElementById('priceM').value;
    const priceL = document.getElementById('priceL').value;
    const priceXL = document.getElementById('priceXL').value;
    const description = document.getElementById('productDescription').value.trim();
    const isActive = document.getElementById('productActive').checked;
    const imageFile = document.getElementById('productImage').files[0];

    if (!productName || !categoryId) {
        alert('Tên sản phẩm và danh mục không được để trống!');
        return;
    }

    const formData = new FormData();
    formData.append('name', productName);
    formData.append('category_id', categoryId);
    formData.append('price_M', priceM || 0);
    formData.append('price_L', priceL || 0);
    formData.append('price_XL', priceXL || 0);
    formData.append('description', description);
    formData.append('is_active', isActive);

    if (imageFile) {
        formData.append('image', imageFile);
    }

    try {
        let url = PRODUCTS_ENDPOINT;
        let method = 'POST';

        if (currentMode === 'edit' && productId) {
            url += `/${productId}`;
            method = 'PUT';
        }

        const response = await fetch(url, {
            method: method,
            body: formData
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        alert(currentMode === 'add' ? 'Thêm sản phẩm thành công!' : 'Cập nhật sản phẩm thành công!');
        closeProductModal();
        fetchAndRenderProducts();
    } catch (error) {
        console.error('Error submitting form:', error);
        alert('Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteProduct(productId) {
    if (!confirm('Bạn có chắc chắn muốn xóa sản phẩm này không?')) {
        return;
    }

    try {
        const response = await fetch(`${PRODUCTS_ENDPOINT}/${productId}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        alert('Xóa sản phẩm thành công!');
        fetchAndRenderProducts();
    } catch (error) {
        console.error('Error deleting product:', error);
        alert('Có lỗi xảy ra khi xóa sản phẩm!');
    }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderProducts(keyword);
}

// ========== IMAGE HANDLING ==========
function previewImage(input) {
    const fileName = document.getElementById('fileName');
    const currentImageDiv = document.getElementById('currentImage');

    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = currentImageDiv.querySelector('img');
            img.src = e.target.result;
            currentImageDiv.style.display = 'inline-block';
            document.getElementById('deleteImageFlag').value = '0';
        };
        reader.readAsDataURL(input.files[0]);
        fileName.textContent = input.files[0].name;
    }
}

function removeImage() {
    document.getElementById('productImage').value = '';
    document.getElementById('currentImage').style.display = 'none';
    document.getElementById('deleteImageFlag').value = '1';
    document.getElementById('fileName').textContent = 'Chưa chọn tệp';
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('collapsed');
}

// ========== UTILITY FUNCTIONS ==========
function getCategoryName(categoryId) {
    const category = allCategories.find(cat => cat.id === categoryId);
    return category ? category.name : 'N/A';
}

function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function truncateText(text, length) {
    if (!text) return '';
    return text.length > length ? text.substring(0, length) + '...' : text;
}

function formatPrice(price) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND'
    }).format(price || 0);
}
