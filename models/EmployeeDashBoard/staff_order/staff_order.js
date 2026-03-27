/**
 * staff_order.js - POS Interface with API Integration
 * Tổng hợp logic cho giao diện POS với API backend
 */

import { initMasterLayout, formatCurrency } from '../MasterLayout.js';
import { fetchWithAuth } from '../../../utils/api.js';

// ========== PRODUCT API SERVICE FUNCTIONS ==========
/**
 * Search products by keyword and optional category
 * @param {string} keyword - Search keyword
 * @param {number} categoryId - Optional category ID
 * @returns {Promise}
 */
async function searchProducts(keyword, categoryId = null) {
    const params = new URLSearchParams({ q: keyword });
    if (categoryId) {
        params.append('categoryId', categoryId);
    }
    return await fetchWithAuth(`/products/search?${params.toString()}`, {
        method: 'GET'
    });
}

/**
 * Get all products
 * @returns {Promise}
 */
async function getAllProducts() {
    return await fetchWithAuth('/products', {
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

// ========================
// INITIALIZATION
// ========================
document.addEventListener("DOMContentLoaded", async () => {
    initMasterLayout('staff_order', 'Tạo Đơn Hàng - POS');

    await loadCategories();
    await loadProducts();

    setupEventListeners();
    updateCartUI();
});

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

            if (categories.length > 0) {
                currentCategoryId = categories[0].id;
            }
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
        const response = await getAllProducts();

        if (response.success && response.data) {
            menuItems = Array.isArray(response.data) ? response.data : [];

            if (currentCategoryId) {
                renderMenuByCategory(currentCategoryId);
            } else {
                renderMenuGrid(menuItems);
            }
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

    categoriesToShow.forEach((cat, idx) => {
        const isFirst = categoryStartIndex === 0 && idx === 0;
        const card = document.createElement("div");
        card.className = "category-card" + (isFirst ? " active" : "");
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

        const productImage = item.image || item.imageUrl || 'https://via.placeholder.com/100x100?text=Product';
        const productPrice = item.price || item.basePrice || 0;
        const productName = item.name || item.productName;

        itemEl.innerHTML = `
            <img src="${productImage}" alt="${productName}" onerror="this.src='https://via.placeholder.com/100x100?text=No+Image'">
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

    if (existingItem) {
        existingItem.qty++;
    } else {
        cart.push({
            cartId: cartItemId,
            id: item.id,
            product_size_id: Number(productSizeId),
            name: item.name || item.productName,
            image: item.image || item.imageUrl || 'https://via.placeholder.com/50',
            price: parseInt(price),
            size: size,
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
                <img src="${item.image}" alt="${item.name}" onerror="this.src='https://via.placeholder.com/50'">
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

    // Voucher discount calculation
    let voucherDiscount = 0;

    if (window.currentOrder && window.currentOrder.voucher) {
        const v = window.currentOrder.voucher;

        if (v) {
            const discVal = Number(v.discount_value) || 0;

            if (v.discount_type === "FIXED") {
                voucherDiscount = discVal;
            } else {
                voucherDiscount = subtotal * (discVal / 100.0);
            }

            if (v.max_discount_value && Number(v.max_discount_value) > 0) {
                voucherDiscount = Math.min(
                    voucherDiscount,
                    Number(v.max_discount_value)
                );
            }

            voucherDiscount = Math.min(voucherDiscount, subtotal);
            voucherDiscount = Math.round(voucherDiscount);
        }
    }

    const total = Math.max(0, subtotal - voucherDiscount);

    // Update UI Elements
    const subtotalEl = document.getElementById("subtotal-price");
    if (subtotalEl) subtotalEl.textContent = formatCurrency(subtotal);

    const discountRow = document.getElementById("discount-row");
    const discountNameEl = document.getElementById("discount-voucher-name");
    const discountPriceEl = document.getElementById("discount-price");

    if (voucherDiscount > 0) {
        if (discountRow) discountRow.style.display = "flex";
        if (discountNameEl && window.currentOrder.voucher) {
            discountNameEl.textContent =
                window.currentOrder.voucher.code ||
                window.currentOrder.voucher.name ||
                "Voucher";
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

        let voucherDiscount = 0;
        if (window.currentOrder && window.currentOrder.voucher) {
            const v = window.currentOrder.voucher;
            const discVal = Number(v.discount_value) || 0;

            if (v.discount_type === "FIXED") {
                voucherDiscount = discVal;
            } else {
                voucherDiscount = subtotal * (discVal / 100.0);
            }

            if (v.max_discount_value && Number(v.max_discount_value) > 0) {
                voucherDiscount = Math.min(
                    voucherDiscount,
                    Number(v.max_discount_value)
                );
            }
            voucherDiscount = Math.min(voucherDiscount, subtotal);
            voucherDiscount = Math.round(voucherDiscount);
        }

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

    // Get table number
    const tableNumberEl = document.getElementById("pos-table-select");
    const tableNumber = tableNumberEl ? tableNumberEl.value || "" : "";

    // Validation
    if (currentOrderType === "AT_COUNTER" && !tableNumber) {
        alert("Vui lòng chọn số bàn!");
        return;
    }

    // Prepare cart items matching OrderItemReq structure
    const cartItemsFormatted = cart.map((item) => {
        if (!item.product_size_id) {
            console.error("Missing product_size_id in cart item:", item);
            alert("Lỗi: Sản phẩm trong giỏ hàng thiếu thông tin kích thước.");
            throw new Error("Missing product_size_id");
        }
        return {
            productSizeId: Number(item.product_size_id),
            quantity: item.qty,
            price: Number(item.price),
            note: item.notes || ""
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
            const orderCode = response.data?.orderCode || response.data?.id || 'N/A';
            alert(`Đơn hàng đã được tạo thành công!\nMã đơn: ${orderCode}`);

            // Reset cart
            cart = [];
            updateCartUI();
            closePaymentModal();

            // Reset selections
            window.selectedCustomer = null;
            window.currentOrder = null;
            const nameInput = document.getElementById("pos-customer-name");
            if (nameInput) nameInput.value = "Khách Lẻ";
            const sel = document.getElementById("pos-selected-customer");
            if (sel) sel.textContent = "Khách lẻ";
            const voucherSel = document.getElementById("pos-selected-voucher");
            if (voucherSel) voucherSel.textContent = "Không có voucher";

            // Reset table selection
            if (tableNumberEl) tableNumberEl.value = "";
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
        openVoucherBtn.addEventListener("click", () => {
            alert('Chức năng Voucher đang được phát triển.');
        });
    }

    // Close modals on background click
    window.onclick = function(event) {
        const paymentModal = document.getElementById("payment-modal");
        const sizeModal = document.getElementById("size-modal");
        if (event.target == paymentModal) {
            closePaymentModal();
        }
        if (event.target == sizeModal) {
            closeSizeModal();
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
