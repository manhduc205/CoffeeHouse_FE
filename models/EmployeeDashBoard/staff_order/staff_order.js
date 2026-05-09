/**
 * staff_order.js - POS Interface with API Integration
 * Tổng hợp logic cho giao diện POS với API backend
 */

import { formatCurrency } from '../MasterLayout.js';
import { fetchWithAuth } from '../../../utils/api.js';
import { BASE_URL } from '../../../utils/config.js';

// ========== PRODUCT API SERVICE FUNCTIONS ==========
/**
 * Search products by keyword and optional category
 * @param {string} keyword - Search keyword
 * @param {number} categoryId - Optional category ID
 * @returns {Promise}
 */
async function searchProducts(keyword, categoryId = null) {
    const params = new URLSearchParams();
    const normalizedKeyword = typeof keyword === 'string' ? keyword.trim() : '';

    if (normalizedKeyword) {
        params.append('q', normalizedKeyword);
    }

    if (categoryId !== null && categoryId !== undefined && categoryId !== '') {
        params.append('categoryId', String(categoryId));
    }

    const endpoint = params.toString() ? `/products/search?${params.toString()}` : '/products/search';

    return await fetchWithAuth(endpoint, {
        method: 'GET'
    });
}

/**
 * Get all categories
 * @returns {Promise}
 */
async function getAllCategories() {
    return await fetchWithAuth('/categories', {
        method: 'GET'
    });
}

/**
 * Get vouchers by customer phone number
 * @param {string} phoneNumber - Customer phone number
 * @returns {Promise}
 */
async function getVouchersByPhoneNumber(phoneNumber) {
    return await fetchWithAuth(`/vouchers/phone/${encodeURIComponent(phoneNumber)}`, {
        method: 'GET'
    });
}

// ========== ORDER API SERVICE FUNCTIONS ==========
/**
 * Create order from cart (POS)
 * @param {Object} cartData - Cart data with items matching CreateOrderFromCartReq
 * @returns {Promise}
 */
async function createOrderFromCart(cartData) {
    return await fetchWithAuth('/orders/from-cart', {
        method: 'POST',
        body: JSON.stringify(cartData)
    });
}

// ========== DATA ==========
let menuItems = [];
let categories = [];
let currentCategoryId = null;
let categoryStartIndex = 0;

// ========== STATE ==========
let cart = [];
let currentOrderType = "AT_COUNTER";
let selectedPaymentMethod = null;
let currentProductForSize = null;
let voucherSearchResults = [];
let selectedVoucherToApply = null;

const PRODUCT_IMAGE_FALLBACK = createInlinePlaceholderImage(100, 100, 'No Image');
const CART_IMAGE_FALLBACK = createInlinePlaceholderImage(50, 50, 'No Image');

// ========================
// INITIALIZATION
// ========================
async function initStaffOrderPage() {
    await loadCategories();
    await loadProducts();

    setupEventListeners();
    updateCartUI();
}

function registerStaffOrderInit() {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            initStaffOrderPage();
        }, { once: true });
        return;
    }

    initStaffOrderPage();
}

registerStaffOrderInit();

// ========================
// LOAD DATA FROM API
// ========================
async function loadCategories() {
    try {
        showLoading();
        const response = await getAllCategories();

        if (response.success && response.data) {
            categories = Array.isArray(response.data) ? response.data : [];
            renderCategories();
        }
    } catch (error) {
        console.error('Error loading categories:', error);
        showError('Không thể tải danh mục sản phẩm');
    } finally {
        hideLoading();
    }
}

async function loadProducts() {
    try {
        showLoading();
        const response = await searchProducts();

        if (response.success && response.data) {
            menuItems = Array.isArray(response.data) ? response.data : [];
            renderMenuGrid(menuItems);
        }
    } catch (error) {
        console.error('Error loading products:', error);
        showError('Không thể tải danh sách sản phẩm');
    } finally {
        hideLoading();
    }
}

// ========================
// CATEGORY FUNCTIONS
// ========================
function renderCategories() {
    const container = document.getElementById("categories-container");
    if (!container) return;

    container.innerHTML = "";
    const maxVisible = 3;
    const categoriesToShow = categories.slice(
        categoryStartIndex,
        categoryStartIndex + maxVisible
    );

    categoriesToShow.forEach((cat) => {
        const isActive = String(currentCategoryId ?? '') === String(cat.id ?? '');
        const card = document.createElement("div");
        card.className = "category-card" + (isActive ? " active" : "");
        card.dataset.categoryId = cat.id;
        card.style.minWidth = "180px";
        card.style.flex = "0 0 auto";

        card.innerHTML = `
            <div class="category-status">Sẵn sàng</div>
            <div class="category-content">
                <h3>${cat.name || cat.categoryName}</h3>
            </div>
        `;

        card.addEventListener("click", () => {
            document
                .querySelectorAll(".category-card")
                .forEach((c) => c.classList.remove("active"));
            card.classList.add("active");
            currentCategoryId = cat.id;
            renderMenuByCategory(cat.id);
        });

        container.appendChild(card);
    });

    updateNavButtons();
}

function setupCategoryNavigation() {
    const prevBtn = document.getElementById("cat-prev");
    const nextBtn = document.getElementById("cat-next");

    if (prevBtn) {
        prevBtn.addEventListener("click", () => {
            if (categoryStartIndex > 0) {
                categoryStartIndex -= 3;
                if (categoryStartIndex < 0) categoryStartIndex = 0;
                renderCategories();
            }
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener("click", () => {
            if (categoryStartIndex + 3 < categories.length) {
                categoryStartIndex += 3;
                renderCategories();
            }
        });
    }
}

function updateNavButtons() {
    const prevBtn = document.getElementById("cat-prev");
    const nextBtn = document.getElementById("cat-next");

    if (prevBtn) {
        prevBtn.disabled = categoryStartIndex === 0;
        prevBtn.style.opacity = categoryStartIndex === 0 ? "0.3" : "1";
        prevBtn.style.cursor = categoryStartIndex === 0 ? "not-allowed" : "pointer";
    }

    if (nextBtn) {
        const hasMore = categoryStartIndex + 3 < categories.length;
        nextBtn.disabled = !hasMore;
        nextBtn.style.opacity = hasMore ? "1" : "0.3";
        nextBtn.style.cursor = hasMore ? "pointer" : "not-allowed";
    }
}

// ========================
// MENU FUNCTIONS
// ========================
function renderMenuByCategory(categoryId) {
    const filteredItems = menuItems.filter(
        (item) => item.categoryId == categoryId || item.category_id == categoryId
    );
    renderMenuGrid(filteredItems);
}

async function setupSearchByCategory() {
    const searchForm = document.getElementById('search-form');
    const searchBtn = document.getElementById('search-btn');

    const doSearch = async () => {
        const searchTerm = document.getElementById('search-input').value.trim();

        if (!searchTerm) {
            // Nếu xóa hết từ khóa → hiện lại theo category hoặc tất cả
            if (currentCategoryId) {
                renderMenuByCategory(currentCategoryId);
            } else {
                renderMenuGrid(menuItems);
            }
            return;
        }

        try {
            showLoading();
            const response = await searchProducts(searchTerm, currentCategoryId);
            if (response.success && response.data) {
                const results = Array.isArray(response.data) ? response.data : [];
                renderMenuGrid(results);
            } else {
                renderMenuGrid([]);
            }
        } catch (error) {
            console.error('Search error:', error);
            renderMenuGrid([]);
        } finally {
            hideLoading();
        }
    };

    if (searchForm) {
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            doSearch();
        });
    }

    if (searchBtn) {
        searchBtn.addEventListener('click', doSearch);
    }
}


function renderMenuGrid(items) {
    const grid = document.getElementById("menu-grid");
    if (!grid) return;

    grid.innerHTML = "";

    if (items.length === 0) {
        grid.innerHTML = '<div style="text-align: center; padding: 40px; color: #999;">Không tìm thấy sản phẩm</div>';
        return;
    }

    items.forEach((item) => {
        const itemEl = document.createElement("div");
        itemEl.className = "menu-item";

        const productImage = normalizeProductImageUrl(item.image || item.imageUrl);
        const productPrice = getDefaultProductPrice(item);
        const productName = item.name || item.productName;

        itemEl.innerHTML = `
            <img src="${productImage}" alt="${productName}" onerror="this.onerror=null;this.src='${PRODUCT_IMAGE_FALLBACK}'">
            <div class="menu-item-info">
                <h4>${productName}</h4>
                <span class="price">${formatCurrency(productPrice)}</span>
            </div>
            <button class="add-btn">
                <i class="fas fa-plus"></i>
            </button>
        `;

        const addBtn = itemEl.querySelector('.add-btn');
        addBtn.addEventListener('click', () => openSizeModal(item.id));

        grid.appendChild(itemEl);
    });
}

function createInlinePlaceholderImage(width, height, label) {
    const safeLabel = String(label || 'No Image');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#f3f4f6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" fill="#9ca3af">${safeLabel}</text></svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function normalizeProductImageUrl(imagePath) {
    if (!imagePath || typeof imagePath !== 'string') {
        return PRODUCT_IMAGE_FALLBACK;
    }

    const trimmedPath = imagePath.trim();
    if (!trimmedPath) {
        return PRODUCT_IMAGE_FALLBACK;
    }

    if (/^https?:\/\//i.test(trimmedPath) || trimmedPath.startsWith('data:')) {
        return trimmedPath;
    }

    let cleanPath = trimmedPath.replace(/\\/g, '/');
    cleanPath = cleanPath.replace(/^src\/Assets\//i, 'Assets/');
    cleanPath = cleanPath.replace(/^\/+/, '');

    if (!cleanPath.startsWith('Assets/')) {
        cleanPath = `Assets/${cleanPath}`;
    }

    return `${BASE_URL}/${cleanPath}`;
}

function getDefaultProductPrice(item) {
    const sizes = Array.isArray(item?.sizes) ? item.sizes : Array.isArray(item?.productSizes) ? item.productSizes : [];

    if (sizes.length > 0) {
        const sizeM = sizes.find((size) => String(size?.sizeName || size?.size || size?.name || '').toUpperCase() === 'M');
        const fallbackSize = sizeM || sizes[0];
        return Number(fallbackSize?.price ?? 0);
    }

    return Number(item?.price ?? item?.basePrice ?? 0);
}

function extractListData(response) {
    if (Array.isArray(response)) {
        return response;
    }

    if (!response || typeof response !== 'object') {
        return [];
    }

    const possibleList = [
        response.data,
        response.data?.data,
        response.data?.list,
        response.data?.content,
        response.data?.vouchers,
        response.data?.items,
        response.list,
        response.content,
        response.vouchers,
        response.items,
    ];

    for (const candidate of possibleList) {
        if (Array.isArray(candidate)) {
            return candidate;
        }
    }

    return [];
}

function normalizeVoucher(voucher) {
    if (!voucher) {
        return null;
    }

    return {
        ...voucher,
        id: voucher.id,
        name: voucher.name || voucher.code || `Voucher #${voucher.id}`,
        code: voucher.code || voucher.name || '',
        pointCost: Number(voucher.pointCost ?? voucher.point_cost ?? 0),
        discountType: String(voucher.discountType ?? voucher.discount_type ?? 'FIXED').toUpperCase(),
        discountValue: Number(voucher.discountValue ?? voucher.discount_value ?? 0),
        maxDiscountValue: Number(voucher.maxDiscountValue ?? voucher.max_discount_value ?? 0),
        minBillTotal: Number(voucher.minBillTotal ?? voucher.min_bill_total ?? 0),
        quantity: Number(voucher.quantity ?? 0),
        usedCount: Number(voucher.usedCount ?? voucher.used_count ?? 0),
        isActive: voucher.isActive ?? voucher.is_active,
        description: voucher.description || '',
    };
}

function getVoucherDisplayName(voucher) {
    if (!voucher) {
        return 'Voucher';
    }

    return voucher.code || voucher.name || `Voucher #${voucher.id}`;
}

function getVoucherDiscountLabel(voucher) {
    if (!voucher) {
        return '';
    }

    if (voucher.discountType === 'FIXED') {
        return formatCurrency(voucher.discountValue || 0);
    }

    return `${voucher.discountValue || 0}%`;
}

function isVoucherMinBillSatisfied(subtotal, voucher) {
    const normalizedVoucher = normalizeVoucher(voucher);
    if (!normalizedVoucher) {
        return false;
    }

    return subtotal >= (normalizedVoucher.minBillTotal || 0);
}

function calculateVoucherDiscount(subtotal, voucher) {
    if (!voucher || subtotal <= 0) {
        return 0;
    }

    const normalizedVoucher = normalizeVoucher(voucher);
    if (!normalizedVoucher) {
        return 0;
    }

    if (!isVoucherMinBillSatisfied(subtotal, normalizedVoucher)) {
        return 0;
    }

    let voucherDiscount = 0;

    if (normalizedVoucher.discountType === 'FIXED') {
        voucherDiscount = normalizedVoucher.discountValue;
    } else {
        voucherDiscount = subtotal * (normalizedVoucher.discountValue / 100.0);
    }

    if (normalizedVoucher.maxDiscountValue > 0) {
        voucherDiscount = Math.min(voucherDiscount, normalizedVoucher.maxDiscountValue);
    }

    voucherDiscount = Math.min(voucherDiscount, subtotal);

    return Math.round(voucherDiscount);
}

function updateVoucherSelectionLabel() {
    const voucherSel = document.getElementById('pos-selected-voucher');

    if (!voucherSel) {
        return;
    }

    if (window.currentOrder?.voucher) {
        const voucher = normalizeVoucher(window.currentOrder.voucher);
        voucherSel.textContent = `${getVoucherDisplayName(voucher)}${voucher?.discountValue ? ` (${getVoucherDiscountLabel(voucher)})` : ''}`;
        return;
    }

    voucherSel.textContent = 'Không có voucher';
}

function renderVoucherSearchResults() {
    const list = document.getElementById('posVoucherList');
    if (!list) {
        return;
    }

    if (!voucherSearchResults.length) {
        list.innerHTML = '<div style="text-align:center; color:#999; padding:24px 12px;">Không có voucher khả dụng</div>';
        return;
    }

    list.innerHTML = voucherSearchResults.map((voucher, index) => {
        const selected = selectedVoucherToApply && String(selectedVoucherToApply.id) === String(voucher.id);
        const statusLabel = voucher.isActive === false ? 'Đã tắt' : 'Khả dụng';
        const expiryLabel = voucher.endDate ? `Hết hạn: ${voucher.endDate}` : '';

        return `
            <div class="voucher-card ${selected ? 'selected' : ''}" data-voucher-index="${index}" style="cursor:pointer;">
                <div style="display:flex; justify-content:space-between; gap:12px; align-items:flex-start;">
                    <div style="min-width:0;">
                        <div style="font-weight:700; color:#222; margin-bottom:4px;">${getVoucherDisplayName(voucher)}</div>
                        <div style="font-size:13px; color:#666; margin-bottom:4px;">Giảm ${getVoucherDiscountLabel(voucher)}${voucher.pointCost > 0 ? ` | ${voucher.pointCost} điểm` : ''}</div>
                        <div style="font-size:12px; color:#888;">${voucher.minBillTotal > 0 ? `Đơn tối thiểu ${formatCurrency(voucher.minBillTotal)}` : 'Không yêu cầu giá trị đơn'}${expiryLabel ? ` | ${expiryLabel}` : ''}</div>
                    </div>
                    <div style="flex-shrink:0; font-size:12px; padding:4px 10px; border-radius:999px; background:${voucher.isActive === false ? '#fee2e2' : '#e8f5e9'}; color:${voucher.isActive === false ? '#b91c1c' : '#166534'};">${statusLabel}</div>
                </div>
            </div>
        `;
    }).join('');

    list.querySelectorAll('[data-voucher-index]').forEach((card) => {
        card.addEventListener('click', () => {
            const index = Number(card.dataset.voucherIndex);
            selectedVoucherToApply = voucherSearchResults[index] || null;
            renderVoucherSearchResults();
        });
    });
}

function setVoucherMessage(message, type = 'info') {
    const messageEl = document.getElementById('posVoucherMessage');
    if (!messageEl) {
        return;
    }

    if (!message) {
        messageEl.textContent = '';
        messageEl.style.color = '#c00';
        return;
    }

    messageEl.textContent = message;
    messageEl.style.color = type === 'error' ? '#c00' : type === 'success' ? '#166534' : '#555';
}

function openVoucherModal() {
    const modal = document.getElementById('posVoucherModal');
    const phoneInput = document.getElementById('posVoucherPhone');

    if (!modal) {
        return;
    }

    const initialPhone = window.selectedCustomer?.phoneNumber || window.selectedCustomer?.phone || '';
    if (phoneInput) {
        phoneInput.value = initialPhone;
    }

    voucherSearchResults = [];
    selectedVoucherToApply = window.currentOrder?.voucher ? normalizeVoucher(window.currentOrder.voucher) : null;
    updateVoucherSelectionLabel();
    renderVoucherSearchResults();
    setVoucherMessage('');

    modal.style.display = 'flex';

    if (phoneInput) {
        phoneInput.focus();
        phoneInput.select();
    }
}

function closeVoucherModal() {
    const modal = document.getElementById('posVoucherModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

async function searchVouchersByPhoneNumber() {
    const phoneInput = document.getElementById('posVoucherPhone');
    const phoneNumber = phoneInput ? phoneInput.value.trim() : '';

    if (!phoneNumber) {
        setVoucherMessage('Vui lòng nhập số điện thoại để tìm voucher.', 'error');
        return;
    }

    try {
        setVoucherMessage('Đang tìm voucher...', 'info');
        const response = await getVouchersByPhoneNumber(phoneNumber);
        const vouchers = extractListData(response).map(normalizeVoucher).filter(Boolean);

        voucherSearchResults = vouchers;
        selectedVoucherToApply = vouchers.length > 0 ? vouchers[0] : null;
        renderVoucherSearchResults();

        if (vouchers.length === 0) {
            setVoucherMessage('Không tìm thấy voucher nào cho số điện thoại này.', 'error');
            return;
        }

        setVoucherMessage(`Tìm thấy ${vouchers.length} voucher khả dụng.`, 'success');
    } catch (error) {
        console.error('Error loading vouchers by phone:', error);
        voucherSearchResults = [];
        selectedVoucherToApply = null;
        renderVoucherSearchResults();
        setVoucherMessage(error.message || 'Không thể tải voucher theo số điện thoại.', 'error');
    }
}

function applySelectedVoucher() {
    if (!selectedVoucherToApply) {
        setVoucherMessage('Vui lòng chọn một voucher để áp dụng.', 'error');
        return;
    }

    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const selectedVoucher = normalizeVoucher(selectedVoucherToApply);
    if (!selectedVoucher || !isVoucherMinBillSatisfied(subtotal, selectedVoucher)) {
        setVoucherMessage(
            `Đơn hàng tối thiểu ${formatCurrency(selectedVoucher?.minBillTotal || 0)} để áp dụng voucher này.`,
            'error'
        );
        return;
    }

    window.currentOrder = window.currentOrder || {};
    window.currentOrder.voucher = selectedVoucher;
    updateVoucherSelectionLabel();
    updateCartUI();
    closeVoucherModal();
}

function clearAppliedVoucher() {
    selectedVoucherToApply = null;
    voucherSearchResults = [];

    if (window.currentOrder) {
        delete window.currentOrder.voucher;
        if (Object.keys(window.currentOrder).length === 0) {
            window.currentOrder = null;
        }
    }

    updateVoucherSelectionLabel();
    updateCartUI();
    closeVoucherModal();
}

// ========================
// SIZE MODAL
// ========================
function openSizeModal(itemId) {
    const item = menuItems.find((i) => i.id == itemId);
    if (!item) {
        console.error("Product not found:", itemId);
        return;
    }

    currentProductForSize = item;
    const modal = document.getElementById("size-modal");
    const title = document.getElementById("size-modal-title");
    const optionsContainer = document.getElementById("size-options");

    if (modal && title && optionsContainer) {
        title.textContent = `Chọn Size: ${item.name || item.productName}`;
        optionsContainer.innerHTML = "";

        const sizes = item.sizes || item.productSizes || [];

        if (sizes.length > 0) {
            sizes.forEach((sizeObj) => {
                const btn = document.createElement("button");
                btn.className = "size-option-btn";
                btn.style.cssText = `
                    padding: 15px;
                    border: 1px solid #ddd;
                    border-radius: 8px;
                    cursor: pointer;
                    background-color: #fff;
                    font-size: 1rem;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    transition: background-color 0.2s;
                `;

                btn.onmouseover = () => (btn.style.backgroundColor = "#f0f9eb");
                btn.onmouseout = () => (btn.style.backgroundColor = "#fff");

                const sizeName = sizeObj.size || sizeObj.sizeName || sizeObj.name;
                const sizePrice = sizeObj.price || 0;

                btn.innerHTML = `<span>Size ${sizeName}</span> <b>${formatCurrency(sizePrice)}</b>`;

                btn.onclick = () => {
                    const sizeId = sizeObj.id || sizeObj.sizeId;
                    if (!sizeId) {
                        console.error("Missing product_size_id for", sizeObj);
                        alert("Lỗi: Không tìm thấy ID kích thước sản phẩm");
                        return;
                    }
                    addToCart(item, Number(sizeId), sizeName, sizePrice);
                    closeSizeModal();
                };
                optionsContainer.appendChild(btn);
            });
        } else {
            // No sizes, add directly with default product price
            console.log("Product has no sizes array, using default price");
            addToCart(item, item.id, 'M', item.price || item.basePrice || 0);
            return;
        }
        modal.style.display = "flex";
    }
}

function closeSizeModal() {
    const modal = document.getElementById("size-modal");
    if (modal) modal.style.display = "none";
    currentProductForSize = null;
}

// ========================
// CART FUNCTIONS
// ========================
function addToCart(item, productSizeId, size, price) {
    const cartItemId = `${item.id}-${productSizeId}`;
    const existingItem = cart.find((i) => i.cartId === cartItemId);
    const normalizedSize = String(size || 'M').trim() || 'M';

    if (existingItem) {
        existingItem.qty++;
        existingItem.size = existingItem.size || normalizedSize;
    } else {
        cart.push({
            cartId: cartItemId,
            id: item.id,
            product_size_id: Number(productSizeId),
            name: item.name || item.productName,
            image: normalizeProductImageUrl(item.image || item.imageUrl),
            price: parseInt(price),
            size: normalizedSize,
            qty: 1,
            notes: "",
        });
    }
    updateCartUI();
}

function removeFromCart(cartItemId) {
    const index = cart.findIndex((i) => i.cartId === cartItemId);
    if (index > -1) {
        cart.splice(index, 1);
    }
    updateCartUI();
}

function updateQty(cartItemId, change) {
    const item = cart.find((i) => i.cartId === cartItemId);
    if (item) {
        item.qty += change;
        if (item.qty <= 0) {
            removeFromCart(cartItemId);
        } else {
            updateCartUI();
        }
    }
}

function updateNote(cartItemId, note) {
    const item = cart.find((i) => i.cartId === cartItemId);
    if (item) {
        item.notes = note;
    }
}

function updateCartUI() {
    const list = document.getElementById("order-list");
    if (!list) return;
    list.innerHTML = "";

    if (cart.length === 0) {
        list.innerHTML =
            '<div style="text-align: center; color: #999; margin-top: 50px;">Chưa có món nào</div>';
    } else {
        cart.forEach((item) => {
            const itemEl = document.createElement("div");
            itemEl.className = "order-item";
            itemEl.innerHTML = `
                <img src="${item.image}" alt="${item.name}" onerror="this.onerror=null;this.src='${CART_IMAGE_FALLBACK}'">
                <div class="item-info">
                    <h4>${item.name} (${item.size})</h4>
                    <span class="price">${formatCurrency(item.price)}</span>
                    <input type="text" class="note-input" placeholder="Ghi chú..." value="${
                        item.notes
                    }" onchange="window.updateNote('${item.cartId}', this.value)">
                </div>
                <div class="qty-controls">
                    <button class="qty-btn" onclick="window.updateQty('${item.cartId}', -1)">-</button>
                    <span>${item.qty}</span>
                    <button class="qty-btn" onclick="window.updateQty('${item.cartId}', 1)">+</button>
                </div>
                <div class="item-actions">
                    <button class="remove-btn" onclick="window.removeFromCart('${item.cartId}')" title="Xóa" aria-label="Xóa món" style="background:#ff4d4f;color:#fff;border:none;border-radius:8px;padding:6px 10px;cursor:pointer;margin-left:8px;font-weight:700;">&times;</button>
                </div>
            `;
            list.appendChild(itemEl);
        });
    }

    // Calculate totals
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    const voucherDiscount = calculateVoucherDiscount(subtotal, window.currentOrder?.voucher);

    const total = Math.max(0, subtotal - voucherDiscount);

    // Update UI Elements
    const subtotalEl = document.getElementById("subtotal-price");
    if (subtotalEl) subtotalEl.textContent = formatCurrency(subtotal);

    const discountRow = document.getElementById("discount-row");
    const discountNameEl = document.getElementById("discount-voucher-name");
    const discountPriceEl = document.getElementById("discount-price");

    if (voucherDiscount > 0) {
        if (discountRow) discountRow.style.display = "flex";
        if (discountNameEl && window.currentOrder?.voucher) {
            discountNameEl.textContent = getVoucherDisplayName(normalizeVoucher(window.currentOrder.voucher));
        }
        if (discountPriceEl)
            discountPriceEl.textContent = "-" + formatCurrency(voucherDiscount);
    } else {
        if (discountRow) discountRow.style.display = "none";
    }

    const totalEl = document.getElementById("total-price");
    if (totalEl) totalEl.textContent = formatCurrency(total);

    const btnTotalEl = document.getElementById("btn-total");
    if (btnTotalEl) btnTotalEl.textContent = formatCurrency(total);

    const modalTotalEl = document.getElementById("modal-total");
    if (modalTotalEl) modalTotalEl.textContent = formatCurrency(total);
}

// ========================
// ORDER TYPE
// ========================
function setOrderType(type) {
    currentOrderType = type;

    const dineInBtn = document.getElementById("btn-dine-in");
    const takeAwayBtn = document.getElementById("btn-take-away");

    dineInBtn.classList.remove("active");
    takeAwayBtn.classList.remove("active");

    if (type === "AT_COUNTER") {
        dineInBtn.classList.add("active");
    } else if (type === "TAKEAWAY") {
        takeAwayBtn.classList.add("active");
    }

    const tableSelect = document.getElementById("pos-table-select");
    if (tableSelect) {
        if (type === "TAKEAWAY") {
            tableSelect.disabled = true;
            tableSelect.value = "";
            tableSelect.style.background = "#f5f5f5";
            tableSelect.style.cursor = "not-allowed";
        } else {
            tableSelect.disabled = false;
            tableSelect.style.background = "white";
            tableSelect.style.cursor = "pointer";
        }
    }
}

// ========================
// PAYMENT MODAL
// ========================
function openPaymentModal() {
    if (cart.length === 0) {
        alert("Vui lòng chọn món trước khi thanh toán.");
        return;
    }
    const modal = document.getElementById("payment-modal");
    if (modal) {
        modal.style.display = "flex";

        const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

        const voucherDiscount = calculateVoucherDiscount(subtotal, window.currentOrder?.voucher);

        const total = Math.max(0, subtotal - voucherDiscount);

        const modalTotalEl = document.getElementById("modal-total");
        if (modalTotalEl) modalTotalEl.textContent = formatCurrency(total);
    }
}

function closePaymentModal() {
    const modal = document.getElementById("payment-modal");
    if (modal) modal.style.display = "none";
    selectedPaymentMethod = null;
    updatePaymentSelection();
}

function selectPayment(method) {
    selectedPaymentMethod = method;
    updatePaymentSelection();
}

function updatePaymentSelection() {
    const cashBtn = document.getElementById("pay-cash");
    const cardBtn = document.getElementById("pay-card");

    if (cashBtn) {
        cashBtn.style.borderColor =
            selectedPaymentMethod === "CASH" ? "var(--primary-green)" : "#eee";
        cashBtn.style.backgroundColor =
            selectedPaymentMethod === "CASH" ? "#f0f9eb" : "white";
    }

    if (cardBtn) {
        cardBtn.style.borderColor =
            selectedPaymentMethod === "BANKING" ? "var(--primary-green)" : "#eee";
        cardBtn.style.backgroundColor =
            selectedPaymentMethod === "BANKING" ? "#f0f9eb" : "white";
    }
}

async function processPayment() {
    if (!selectedPaymentMethod) {
        alert("Vui lòng chọn phương thức thanh toán.");
        return;
    }

    if (cart.length === 0) {
        alert("Giỏ hàng trống!");
        return;
    }

    // Get customer ID
    const customerId = window.selectedCustomer ? window.selectedCustomer.id : null;

    // Get phone number (from voucher search input or selectedCustomer)
    const phoneInputEl = document.getElementById("posVoucherPhone");
    const phoneFromInput = phoneInputEl ? phoneInputEl.value.trim() : '';
    const phoneFromCustomer = window.selectedCustomer?.phoneNumber || window.selectedCustomer?.phone || '';
    const receiverPhone = phoneFromInput || phoneFromCustomer || '';

    // Get table number
    const tableNumberEl = document.getElementById("pos-table-select");
    const tableNumber = tableNumberEl ? tableNumberEl.value || "" : "";

    // Validation
    if (currentOrderType === "AT_COUNTER" && !tableNumber) {
        alert("Vui lòng chọn số bàn!");
        return;
    }

    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const voucherDiscount = calculateVoucherDiscount(subtotal, window.currentOrder?.voucher);
    const totalAmount = Math.max(0, subtotal - voucherDiscount);

    // Prepare cart items matching OrderItemReq structure
    const cartItemsFormatted = cart.map((item) => {
        if (!item.product_size_id) {
            console.error("Missing product_size_id in cart item:", item);
            alert("Lỗi: Sản phẩm trong giỏ hàng thiếu thông tin kích thước.");
            throw new Error("Missing product_size_id");
        }

        const sizeName = String(item.size || 'M').trim() || 'M';

        return {
            productSizeId: Number(item.product_size_id),
            quantity: item.qty,
            price: Number(item.price),
            note: item.notes || "",
            sizeName,
        };
    });

    // Prepare order data matching CreateOrderFromCartReq structure
    const orderData = {
        orderType: currentOrderType,
        paymentMethod: selectedPaymentMethod,
        cart_items: cartItemsFormatted,
        shippingFee: 0,
        note: ""
    };

    // Add userId if customer is selected
    if (customerId) {
        orderData.userId = customerId;
    }

    // Add receiverPhone if available (for voucher and user context)
    if (receiverPhone) {
        orderData.receiverPhone = receiverPhone;
    }

    // Add tableNumber if AT_COUNTER
    if (currentOrderType === "AT_COUNTER") {
        orderData.tableNumber = tableNumber;
    }

    // Add voucher_id if voucher is selected (snake_case as per backend)
    if (window.currentOrder?.voucher?.id) {
        orderData.voucher_id = window.currentOrder.voucher.id;
    }

    console.log('Sending order data:', orderData);

    try {
        showLoading();
        const response = await createOrderFromCart(orderData);

        if (response.success) {
            const orderCode = response.data?.orderCode || response.data?.id;

            if (!orderCode) {
                throw new Error('Không nhận được mã đơn hàng từ hệ thống');
            }

            const resetPosStateAfterSuccess = () => {
                cart = [];
                updateCartUI();
                closePaymentModal();

                window.selectedCustomer = null;
                window.currentOrder = null;

                const nameInput = document.getElementById("pos-customer-name");
                if (nameInput) nameInput.value = "Khách Lẻ";

                const selectedCustomerEl = document.getElementById("pos-selected-customer");
                if (selectedCustomerEl) selectedCustomerEl.textContent = "Khách lẻ";

                const voucherSel = document.getElementById("pos-selected-voucher");
                if (voucherSel) voucherSel.textContent = "Không có voucher";

                if (tableNumberEl) tableNumberEl.value = "";
            };

            if (selectedPaymentMethod === "BANKING") {
                const BANK_ID = "TPB";
                const ACCOUNT_NO = "88260305888";
                const ACCOUNT_NAME = "NGUYEN MANH DUC";

                const addInfo = encodeURIComponent(orderCode);
                const qrUrl = `https://img.vietqr.io/image/${BANK_ID}-${ACCOUNT_NO}-compact2.png?amount=${totalAmount}&addInfo=${addInfo}&accountName=${encodeURIComponent(ACCOUNT_NAME)}`;

                if (window.qrPolling) {
                    clearInterval(window.qrPolling);
                }

                const oldQrOverlay = document.getElementById('qr-overlay');
                if (oldQrOverlay) {
                    oldQrOverlay.remove();
                }

                const qrOverlay = document.createElement('div');
                qrOverlay.id = 'qr-overlay';
                qrOverlay.style.cssText = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); z-index:10000; display:flex; align-items:center; justify-content:center; font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;";

                qrOverlay.innerHTML = `
                    <div style="background:#fff; padding:30px; border-radius:15px; text-align:center; box-shadow:0 10px 25px rgba(0,0,0,0.2); max-width:400px; width:90%;">
                        <h3 style="color:#4a235a; margin-bottom:5px;">Quét Mã Thanh Toán</h3>
                        <p style="color:#666; font-size:14px; margin-bottom:20px;">Hệ thống tự động xác nhận sau khi nhận tiền</p>

                        <div style="background:#f8f9fa; padding:15px; border-radius:10px; margin-bottom:20px;">
                            <img src="${qrUrl}" alt="VietQR" style="width:100%; max-width:250px; border-radius:5px; border:1px solid #eee;">
                        </div>

                        <div style="text-align:left; background:#fff9db; padding:10px; border-radius:8px; border-left:4px solid #fcc419; margin-bottom:20px;">
                            <div style="font-size:13px;"><b>Đơn hàng:</b> ${orderCode}</div>
                            <div style="font-size:13px;"><b>Số tiền:</b> <span style="color:#e03131; font-weight:bold;">${formatCurrency(totalAmount)}</span></div>
                        </div>

                        <div style="color:#1c7ed6; font-size:14px; margin-bottom:20px;">
                            <i class="fas fa-sync fa-spin"></i> Đang chờ xác nhận từ ngân hàng...
                        </div>

                        <button id="test-pay-btn" style="width:100%; padding:12px; border:none; background:#2f9e44; color:white; border-radius:8px; cursor:pointer; font-weight:600; margin-bottom:10px;">
                            Test đã thanh toán
                        </button>

                        <button id="cancel-qr-payment-btn" style="width:100%; padding:12px; border:none; background:#adb5bd; color:white; border-radius:8px; cursor:pointer; font-weight:600;">
                            Hủy Giao Dịch
                        </button>
                    </div>
                `;

                document.body.appendChild(qrOverlay);

                const testPayBtn = document.getElementById('test-pay-btn');
                if (testPayBtn) {
                    testPayBtn.addEventListener('click', async () => {
                        try {
                            const testWebhookRes = await fetchWithAuth('/orders/webhook/vietqr', {
                                method: 'POST',
                                body: JSON.stringify({
                                    description: orderCode,
                                    amount: totalAmount,
                                }),
                            });

                            if (testWebhookRes?.success !== false) {
                                console.log('Đã gửi lệnh giả lập thanh toán!');
                                testPayBtn.innerText = 'Dang xu ly...';
                                testPayBtn.disabled = true;
                            }
                        } catch (err) {
                            alert('Lỗi khi gửi lệnh Test: ' + (err.message || 'Không thể gọi webhook test'));
                        }
                    });
                }

                const cancelQrBtn = document.getElementById('cancel-qr-payment-btn');
                if (cancelQrBtn) {
                    cancelQrBtn.addEventListener('click', () => {
                        const overlay = document.getElementById('qr-overlay');
                        if (overlay) {
                            overlay.remove();
                        }
                        if (window.qrPolling) {
                            clearInterval(window.qrPolling);
                            window.qrPolling = null;
                        }
                    });
                }

                window.qrPolling = setInterval(async () => {
                    try {
                        const statusRes = await fetchWithAuth(`/orders/code/${encodeURIComponent(orderCode)}`, { method: 'GET' });
                        const paymentStatus = String(
                            statusRes?.data?.paymentStatus ?? statusRes?.data?.payment_status ?? ''
                        ).toUpperCase();

                        if (statusRes.success && paymentStatus === 'PAID') {
                            clearInterval(window.qrPolling);
                            window.qrPolling = null;

                            const overlay = document.getElementById('qr-overlay');
                            if (overlay) {
                                overlay.remove();
                            }

                            alert(`Thanh toán thành công đơn hàng ${orderCode}!`);
                            resetPosStateAfterSuccess();
                        }
                    } catch (pollingError) {
                        console.log('Vẫn đang đợi tiền về...', pollingError);
                    }
                }, 3000);
            } else {
                alert(`Tạo đơn hàng thành công!\nMã đơn: ${orderCode}`);
                resetPosStateAfterSuccess();
            }
        } else {
            throw new Error(response.message || 'Tạo đơn hàng thất bại');
        }
    } catch (error) {
        console.error('Error creating order:', error);
        alert('Lỗi: ' + (error.message || 'Không thể tạo đơn hàng'));
    } finally {
        hideLoading();
    }
}

// ========================
// EVENT LISTENERS
// ========================
function setupEventListeners() {
    // Category navigation
    setupCategoryNavigation();

    // Search
    setupSearchByCategory();

    // Order type buttons
    const dineInBtn = document.getElementById("btn-dine-in");
    const takeAwayBtn = document.getElementById("btn-take-away");

    if (dineInBtn) {
        dineInBtn.addEventListener("click", () => setOrderType("AT_COUNTER"));
    }

    if (takeAwayBtn) {
        takeAwayBtn.addEventListener("click", () => setOrderType("TAKEAWAY"));
    }

    // Place order button
    const placeOrderBtn = document.getElementById("place-order-btn");
    if (placeOrderBtn) {
        placeOrderBtn.addEventListener("click", openPaymentModal);
    }

    // Payment modal
    const closePaymentBtn = document.getElementById("close-payment-modal");
    if (closePaymentBtn) {
        closePaymentBtn.addEventListener("click", closePaymentModal);
    }

    const payCashBtn = document.getElementById("pay-cash");
    if (payCashBtn) {
        payCashBtn.addEventListener("click", () => selectPayment("CASH"));
    }

    const payCardBtn = document.getElementById("pay-card");
    if (payCardBtn) {
        payCardBtn.addEventListener("click", () => selectPayment("BANKING"));
    }

    const confirmPaymentBtn = document.getElementById("confirm-payment-btn");
    if (confirmPaymentBtn) {
        confirmPaymentBtn.addEventListener("click", processPayment);
    }

    // Size modal
    const closeSizeBtn = document.getElementById("close-size-modal");
    if (closeSizeBtn) {
        closeSizeBtn.addEventListener("click", closeSizeModal);
    }

    // Customer modal
    const openCustomerBtn = document.getElementById("open-customer-modal");
    if (openCustomerBtn) {
        openCustomerBtn.addEventListener("click", () => {
            alert('Chức năng quản lý khách hàng đang được phát triển.');
        });
    }

    // Voucher modal
    const openVoucherBtn = document.getElementById("open-voucher-modal");
    if (openVoucherBtn) {
        openVoucherBtn.addEventListener("click", openVoucherModal);
    }

    const closeVoucherBtn = document.getElementById("closePosVoucherBtn");
    if (closeVoucherBtn) {
        closeVoucherBtn.addEventListener("click", closeVoucherModal);
    }

    const searchVoucherBtn = document.getElementById("posVoucherSearchBtn");
    if (searchVoucherBtn) {
        searchVoucherBtn.addEventListener("click", searchVouchersByPhoneNumber);
    }

    const voucherPhoneInput = document.getElementById("posVoucherPhone");
    if (voucherPhoneInput) {
        voucherPhoneInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                searchVouchersByPhoneNumber();
            }
        });
    }

    const applyVoucherBtn = document.getElementById("applyPosVoucherBtn");
    if (applyVoucherBtn) {
        applyVoucherBtn.addEventListener("click", applySelectedVoucher);
    }

    const clearVoucherBtn = document.getElementById("clearPosVoucherBtn");
    if (clearVoucherBtn) {
        clearVoucherBtn.addEventListener("click", clearAppliedVoucher);
    }

    // Close modals on background click
    window.onclick = function(event) {
        const paymentModal = document.getElementById("payment-modal");
        const sizeModal = document.getElementById("size-modal");
        const voucherModal = document.getElementById("posVoucherModal");
        if (event.target == paymentModal) {
            closePaymentModal();
        }
        if (event.target == sizeModal) {
            closeSizeModal();
        }
        if (event.target == voucherModal) {
            closeVoucherModal();
        }
    };
}

// ========================
// LOADING & ERROR HANDLING
// ========================
function showLoading() {
    console.log('Loading...');
}

function hideLoading() {
    console.log('Loading complete');
}

function showError(message) {
    alert('Lỗi: ' + message);
}

// ========================
// EXPOSE FUNCTIONS TO GLOBAL SCOPE
// ========================
window.updateQty = updateQty;
window.updateNote = updateNote;
window.removeFromCart = removeFromCart;
