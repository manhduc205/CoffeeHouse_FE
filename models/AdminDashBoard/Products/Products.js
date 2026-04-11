/**
 * Products.js - Frontend Logic for Products Management
 * Handles CRUD operations, multi-size pricing, image upload, and modal management
 */
import { exportToExcel } from '../../../utils/excel.js';
import { fetchWithAuth, fetchProductWithAuthFormData } from '../../../utils/api.js';
import { BASE_URL } from '../../../utils/config.js';
import { showNotification } from '../../../utils/notification.js';

// ========== API CONFIGURATION ==========
const PRODUCTS_ENDPOINT = '/products';
const CATEGORIES_ENDPOINT = '/categories';
const IMAGE_PLACEHOLDER = buildInlinePlaceholderImage();

// ========== STATE ==========
let currentMode = 'add'; // 'add' or 'edit'
let currentProductId = null;
let allProducts = [];
let allCategories = [];
let hasExistingImage = false;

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

    // Export Excel
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);
}

// ========== FETCH CATEGORIES FOR DROPDOWN ==========
async function loadCategoriesForDropdown() {
    try {
        const data = await fetchWithAuth(CATEGORIES_ENDPOINT);
        allCategories = extractListData(data);
        const categorySelect = document.getElementById('productCategory');

        categorySelect.innerHTML = '<option value="">-- Chọn danh mục --</option>';

        allCategories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.id;
            option.textContent = cat.name;
            categorySelect.appendChild(option);
        });

        if (allProducts.length > 0) {
            const keyword = document.getElementById('searchInput')?.value?.trim() || '';
            const filteredProducts = filterProductsByKeyword(allProducts, keyword);
            renderTable(filteredProducts);
        }
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

// ========== FETCH & RENDER PRODUCTS ==========
async function fetchAndRenderProducts(keyword = '') {
    try {
        const data = await fetchWithAuth(PRODUCTS_ENDPOINT);
        allProducts = extractListData(data);
        const filteredProducts = filterProductsByKeyword(allProducts, keyword);

        renderTable(filteredProducts);
        updateTotalCount(filteredProducts.length);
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
        const categoryName = getCategoryName(product.categoryId);
        const statusBadge = product.isActive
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
                    <button class="btn-info" onclick='openProductDetailModal(${escapeJson(product)})' title="Xem chi tiết">
                        👁️ Xem
                    </button>
                    <button class="btn-edit" onclick='openProductModal("edit", ${escapeJson(product)})' title="Sửa">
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
    setImageSourceWithFallback(document.getElementById('detailImage'), product.imageUrl);

    // Populate size select
    const sizeSelect = document.getElementById('detailSizeSelect');
    sizeSelect.innerHTML = '';

    const sizes = Array.isArray(product.sizes) ? product.sizes : [];
    sizes.forEach(size => {
        if (size && size.price) {
            const option = document.createElement('option');
            option.value = size.price || 0;
            option.textContent = `Size ${size.sizeName || 'N/A'}`;
            sizeSelect.appendChild(option);
        }
    });

    if (sizeSelect.options.length === 0) {
        const option = document.createElement('option');
        option.value = 0;
        option.textContent = 'Không có size';
        sizeSelect.appendChild(option);
    }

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
        document.getElementById('deleteImageFlag').value = '0';
        document.getElementById('currentImage').style.display = 'none';
        document.getElementById('fileName').textContent = 'Chưa chọn tệp';
        hasExistingImage = false;
        currentProductId = null;
    } else if (mode === 'edit' && product) {
        const sizes = mapSizesToForm(product.sizes);

        modalTitle.textContent = 'Sửa sản phẩm';
        document.getElementById('productId').value = product.id || '';
        document.getElementById('productName').value = product.name || '';
        document.getElementById('productCategory').value = product.categoryId || '';
        document.getElementById('productDescription').value = product.description || '';
        document.getElementById('priceM').value = sizes.M || '';
        document.getElementById('priceL').value = sizes.L || '';
        document.getElementById('priceXL').value = sizes.XL || '';
        document.getElementById('productActive').checked = product.isActive !== false;
        document.getElementById('deleteImageFlag').value = '0';
        hasExistingImage = Boolean(product.imageUrl);

        if (product.imageUrl) {
            document.getElementById('currentImage').style.display = 'inline-block';
            setImageSourceWithFallback(document.querySelector('#currentImage img'), product.imageUrl);
            document.getElementById('fileName').textContent = 'Ảnh hiện tại';
        } else {
            document.getElementById('currentImage').style.display = 'none';
            document.getElementById('fileName').textContent = 'Chưa chọn tệp';
        }

        currentProductId = product.id;
    }

    modal.classList.add('active');
}

function closeProductModal() {
    document.getElementById('productModal').classList.remove('active');
    document.getElementById('productForm').reset();
    document.getElementById('deleteImageFlag').value = '0';
    document.getElementById('fileName').textContent = 'Chưa chọn tệp';
    hasExistingImage = false;
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    const productId = document.getElementById('productId').value;
    const productName = document.getElementById('productName').value.trim();
    const categoryId = document.getElementById('productCategory').value;
    const description = document.getElementById('productDescription').value.trim();
    const isActive = document.getElementById('productActive').checked;
    const removeImage = document.getElementById('deleteImageFlag').value === '1';
    const imageFile = document.getElementById('productImage').files[0];
    const sizes = buildSizesPayload();

    if (!productName || !categoryId) {
        showNotification('Tên sản phẩm và danh mục không được để trống!', 'error');
        return;
    }

    if (sizes.length === 0) {
        showNotification('Vui lòng nhập ít nhất 1 giá size hợp lệ!', 'error');
        return;
    }

    const formData = new FormData();
    const productPayload = {
        categoryId: Number(categoryId),
        name: productName,
        description: description,
        isActive: isActive,
        removeImage: removeImage,
        sizes: sizes
    };

    formData.append('product', new Blob([JSON.stringify(productPayload)], { type: 'application/json' }));

    if (imageFile) {
        formData.append('image', imageFile);
    }

    try {
        let endpoint = PRODUCTS_ENDPOINT;
        let method = 'POST';

        if (currentMode === 'edit' && productId) {
            endpoint += `/${productId}`;
            method = 'PUT';
        }

        const result = await fetchProductWithAuthFormData(endpoint, formData, {
            method: method,
        });

        showNotification(result, 200, currentMode === 'add' ? 'Thêm sản phẩm thành công!' : 'Cập nhật sản phẩm thành công!');
        closeProductModal();
        fetchAndRenderProducts();
    } catch (error) {
        console.error('Error submitting form:', error);
        showNotification(error.data || error.message || 'Có lỗi xảy ra. Vui lòng thử lại!', error.status || 500, 'Cập nhật sản phẩm thất bại!');
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteProduct(productId) {
    if (!confirm('Bạn có chắc chắn muốn xóa sản phẩm này không?')) {
        return;
    }

    try {
        const result = await fetchWithAuth(`${PRODUCTS_ENDPOINT}/${productId}`, {
            method: 'DELETE'
        });

        showNotification(result, 200, 'Xóa sản phẩm thành công!');
        fetchAndRenderProducts();
    } catch (error) {
        console.error('Error deleting product:', error);
        showNotification(error.data || error.message || 'Có lỗi xảy ra. Vui lòng thử lại!', error.status || 500, 'Có lỗi xảy ra khi xóa sản phẩm!');
    }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderProducts(keyword);
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    if (!allProducts || allProducts.length === 0) {
        showNotification('Không có dữ liệu để xuất!', 'error');
        return;
    }

    exportToExcel({
        filename: 'quan-ly-san-pham',
        sheetName: 'Sản Phẩm',
        title: 'DANH SÁCH SẢN PHẨM – COFFEEHOUSE',
        headers: ['STT', 'Mã SP', 'Tên Sản Phẩm', 'Danh Mục', 'Trạng Thái', 'Giá Size M', 'Giá Size L', 'Giá Size XL', 'Mô Tả'],
        rows: allProducts.map((p, idx) => {
            const sizes = mapSizesToForm(p.sizes);
            return [
                idx + 1,
                p.id,
                p.name || '-',
                getCategoryName(p.categoryId),
                p.isActive ? 'Đang hoạt động' : 'Ngừng bán',
                sizes.M || 0,
                sizes.L || 0,
                sizes.XL || 0,
                p.description || '-'
            ];
        })
    });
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
    document.getElementById('fileName').textContent = 'Chưa chọn tệp';
    document.getElementById('deleteImageFlag').value = currentMode === 'edit' && hasExistingImage ? '1' : '0';
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('collapsed');
}

// ========== UTILITY FUNCTIONS ==========
function getCategoryName(categoryId) {
    const category = allCategories.find(cat => Number(cat.id) === Number(categoryId));
    return category ? category.name : 'N/A';
}

function setImageSourceWithFallback(imgElement, rawImageUrl) {
    if (!imgElement) return;

    const candidates = buildImageCandidates(rawImageUrl);
    let index = 0;

    const applyNext = () => {
        if (index >= candidates.length) {
            imgElement.src = IMAGE_PLACEHOLDER;
            return;
        }

        imgElement.src = candidates[index];
        index += 1;
    };

    imgElement.onerror = applyNext;
    applyNext();
}

function buildImageCandidates(rawImageUrl) {
    if (!rawImageUrl) return [];

    const trimmed = String(rawImageUrl).trim();
    const candidates = [];
    const API_BASE_URL = String(BASE_URL || '').replace(/\/+$/, '');

    // Already full URL
    if (/^https?:\/\//i.test(trimmed)) {
        candidates.push(trimmed);

        // If backend returned localhost URL, rewrite to deployed API host as fallback.
        try {
            const parsed = new URL(trimmed);
            if (/^localhost$|^127\.0\.0\.1$/i.test(parsed.hostname)) {
                const rewrittenPath = parsed.pathname.replace(/^\/+/, '');
                if (rewrittenPath) {
                    candidates.push(`${API_BASE_URL}/${rewrittenPath}`);
                }
            }
        } catch (error) {
            // Ignore malformed URL and keep existing candidate list.
        }

        return candidates;
    }

    // Handle file:// protocol
    if (/^file:\/\//i.test(trimmed)) {
        const fileName = extractFileNameFromPath(trimmed);
        if (fileName) {
            candidates.push(`${API_BASE_URL}/Assets/products/${fileName}`);
            candidates.push(`${API_BASE_URL}/assets/products/${fileName}`);
        }
        return candidates;
    }

    // Handle Windows absolute path (C:\Users\...) or Unix absolute path (/var/...)
    if (/^[a-zA-Z]:\\/.test(trimmed) || /^\/var\/|^\/home\/|^\/usr\//i.test(trimmed)) {
        const fileName = extractFileNameFromPath(trimmed);
        if (fileName) {
            candidates.push(`${API_BASE_URL}/Assets/products/${fileName}`);
            candidates.push(`${API_BASE_URL}/assets/products/${fileName}`);
        }
        return candidates;
    }

    // Handle relative paths from backend (e.g., "src/Assets/products/..." or "Assets/products/...")
    let cleanPath = trimmed.replace(/\\/g, '/'); // Normalize backslashes
    cleanPath = cleanPath.replace(/^src\/Assets\//i, 'Assets/'); // Strip "src/" prefix
    cleanPath = cleanPath.replace(/^\/+/, ''); // Remove leading slashes

    // Try with the cleaned path
    candidates.push(`${API_BASE_URL}/${cleanPath}`);

    // If path already starts with Assets/, also try without it
    if (/^Assets\//i.test(cleanPath)) {
        candidates.push(`${API_BASE_URL}/${cleanPath}`);
        // Also try lowercase variant
        candidates.push(`${API_BASE_URL}/${cleanPath.replace(/^Assets\//i, 'assets/')}`);
    }

    return candidates;
}

function buildInlinePlaceholderImage() {
    const svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150">',
        '<rect width="150" height="150" fill="#f3f4f6"/>',
        '<rect x="15" y="15" width="120" height="120" rx="8" fill="#e5e7eb"/>',
        '<path d="M38 103l24-25 18 16 14-13 18 22H38z" fill="#9ca3af"/>',
        '<circle cx="63" cy="58" r="8" fill="#d1d5db"/>',
        '<text x="75" y="130" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" fill="#6b7280">No image</text>',
        '</svg>'
    ].join('');

    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function extractFileNameFromPath(path) {
    try {
        const normalized = decodeURIComponent(path).replace(/\\/g, '/');
        return normalized.split('/').pop() || '';
    } catch (error) {
        return '';
    }
}

function extractListData(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.content)) return data.content;
    return [];
}

function filterProductsByKeyword(products, keyword) {
    const normalized = (keyword || '').trim().toLowerCase();
    if (!normalized) return products;

    return products.filter((product) => {
        const name = (product.name || '').toLowerCase();
        const desc = (product.description || '').toLowerCase();
        return name.includes(normalized) || desc.includes(normalized);
    });
}

function mapSizesToForm(sizes) {
    const mapped = { M: '', L: '', XL: '' };
    if (!Array.isArray(sizes)) return mapped;

    sizes.forEach((size) => {
        const key = (size?.sizeName || '').toUpperCase();
        if (Object.prototype.hasOwnProperty.call(mapped, key)) {
            mapped[key] = size.price || '';
        }
    });

    return mapped;
}

function buildSizesPayload() {
    const candidates = [
        { sizeName: 'M', price: document.getElementById('priceM').value },
        { sizeName: 'L', price: document.getElementById('priceL').value },
        { sizeName: 'XL', price: document.getElementById('priceXL').value }
    ];

    return candidates
        .filter((item) => item.price !== '' && !Number.isNaN(Number(item.price)) && Number(item.price) > 0)
        .map((item) => ({ sizeName: item.sizeName, price: Number(item.price) }));
}

function escapeJson(value) {
    return JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026')
        .replace(/'/g, '&#39;');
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

// Expose functions to window
window.openProductDetailModal = openProductDetailModal;
window.openProductModal = openProductModal;
window.handleDeleteProduct = handleDeleteProduct;
window.updateDetailPrice = updateDetailPrice;
window.previewImage = previewImage;
window.removeImage = removeImage;
