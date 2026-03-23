/**
 * POS.js - Frontend Logic for Point of Sale (POS) System
 * Handles product listing, cart management, customer selection, and order creation
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/products`;
const CATEGORIES_ENDPOINT = `${API_BASE_URL}/categories`;
const CUSTOMERS_ENDPOINT = `${API_BASE_URL}/customers`;
const VOUCHERS_ENDPOINT = `${API_BASE_URL}/vouchers`;
const ORDERS_ENDPOINT = `${API_BASE_URL}/orders`;

// ========== STATE ==========
let allProducts = [];
let allCategories = [];
let allCustomers = [];
let allVouchers = [];
let cartItems = [];
let selectedCustomer = null;
let highlightedCustomerId = null;
let selectedVoucher = null;
let selectedProduct = null;
let selectedSize = null;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadData();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Search
    document.getElementById('menuSearch')?.addEventListener('input', handleSearch);

    // Category filter
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('category-btn')) {
            handleCategoryFilter(e.target);
        }
    });

    // Cart
    document.getElementById('btnNewOrder')?.addEventListener('click', clearCart);
    document.getElementById('btnClearCart')?.addEventListener('click', clearCart);
    document.getElementById('btnCheckout')?.addEventListener('click', openCheckoutModal);

    // Customer Modal
    document.getElementById('btnOpenCustomer')?.addEventListener('click', openCustomerModal);
    document.getElementById('btnCloseCustomerModal')?.addEventListener('click', closeCustomerModal);
    document.getElementById('btnCloseCustomerModal2')?.addEventListener('click', closeCustomerModal);
    document.getElementById('customerSearch')?.addEventListener('input', handleCustomerSearch);
    document.getElementById('btnSelectCustomer')?.addEventListener('click', applySelectedCustomer);

    // Voucher Modal
    document.getElementById('btnApplyVoucher')?.addEventListener('click', openVoucherModal);
    document.getElementById('btnCloseVoucherModal')?.addEventListener('click', closeVoucherModal);
    document.getElementById('btnCloseVoucherModal2')?.addEventListener('click', closeVoucherModal);

    // Checkout Modal
    document.getElementById('checkoutForm')?.addEventListener('submit', handleCheckout);
    document.getElementById('btnCloseCheckoutModal')?.addEventListener('click', closeCheckoutModal);
    document.getElementById('btnCloseCheckoutModal2')?.addEventListener('click', closeCheckoutModal);

    // Order Type change
    document.getElementById('orderType')?.addEventListener('change', (e) => {
        const tableGroup = document.getElementById('tableNumberGroup');
        if (tableGroup) {
            tableGroup.style.display = e.target.value === 'DINE_IN' ? 'block' : 'none';
        }
    });

    // Payment method selection
    document.querySelectorAll('.payment-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.payment-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById('paymentMethod').value = btn.dataset.method;
        });
    });

    // Size Modal
    document.getElementById('btnQtyMinus')?.addEventListener('click', () => {
        const input = document.getElementById('qtyInput');
        if (input.value > 1) input.value--;
    });

    document.getElementById('btnQtyPlus')?.addEventListener('click', () => {
        const input = document.getElementById('qtyInput');
        input.value = parseInt(input.value) + 1;
    });

    document.getElementById('btnAddToCart')?.addEventListener('click', addSelectedProductToCart);
    document.getElementById('btnCloseSizeModal')?.addEventListener('click', closeSizeModal);
    document.getElementById('btnCloseSizeModal2')?.addEventListener('click', closeSizeModal);

    // Close modals on backdrop click
    document.querySelectorAll('.modal').forEach((modal) => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('show');
            }
        });
    });
}

// ========== LOAD DATA ==========
async function loadData() {
    try {
        const [productsRes, categoriesRes, customersRes, vouchersRes] = await Promise.allSettled([
            fetch(PRODUCTS_ENDPOINT),
            fetch(CATEGORIES_ENDPOINT),
            fetch(CUSTOMERS_ENDPOINT),
            fetch(VOUCHERS_ENDPOINT)
        ]);

        if (productsRes.status === 'fulfilled' && productsRes.value.ok) {
            allProducts = await productsRes.value.json();
        }

        if (categoriesRes.status === 'fulfilled' && categoriesRes.value.ok) {
            allCategories = await categoriesRes.value.json();
        }

        if (customersRes.status === 'fulfilled' && customersRes.value.ok) {
            allCustomers = await customersRes.value.json();
        }

        if (vouchersRes.status === 'fulfilled' && vouchersRes.value.ok) {
            allVouchers = await vouchersRes.value.json();
        }

        if (allProducts.length === 0) throw new Error('Failed to load products');

        renderCategories();
        renderProducts(allProducts);
        renderCustomerList(allCustomers);
    } catch (error) {
        console.error('Error loading data:', error);
        alert('Lỗi tải dữ liệu!');
    }
}

// ========== CATEGORY RENDERING ==========
function renderCategories() {
    const categoryList = document.querySelector('.category-list');
    if (!categoryList) return;

    categoryList.innerHTML = allCategories.map(cat => `
        <button class="category-btn" data-category="${cat.id}">
            ${escapeHtml(cat.name)}
        </button>
    `).join('');
}

function handleCategoryFilter(btn) {
    document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const categoryId = btn.dataset.category;

    let filtered = allProducts;
    if (categoryId !== 'all') {
        filtered = allProducts.filter(p => String(p.categoryId || p.category_id) === String(categoryId));
    }

    renderProducts(filtered);
}

// ========== PRODUCT RENDERING ==========
function renderProducts(products) {
    const grid = document.getElementById('productsGrid');
    if (!grid) return;

    grid.innerHTML = products.map(product => `
        <div class="product-card" onclick="selectProduct('${escapeHtml(String(product.id || product.productId))}')">
            <img class="product-image" src="${escapeHtml(product.image || '../../../assets/img/default-product.png')}" alt="${escapeHtml(product.name || 'Sản phẩm')}" onerror="this.src='../../../assets/img/default-product.png'">
            <div class="product-name">${escapeHtml(product.name)}</div>
            <div class="product-price">${formatCurrency(product.price || 0)}</div>
        </div>
    `).join('');
}

// ========== SEARCH HANDLER ==========
function handleSearch(e) {
    const keyword = e.target.value.toLowerCase();

    const filtered = allProducts.filter(p =>
        String(p.name || '').toLowerCase().includes(keyword) ||
        (p.description && p.description.toLowerCase().includes(keyword))
    );

    renderProducts(filtered);
}

// ========== PRODUCT SELECTION ==========
function selectProduct(productId) {
    const product = allProducts.find(p => String(p.id || p.productId) === String(productId));
    if (!product) return;

    selectedProduct = product;
    document.getElementById('qtyInput').value = 1;

    // Render sizes (M, L, XL)
    const sizeOptions = document.getElementById('sizeOptions');
    if (sizeOptions) {
        const sizes = product.sizes || [
            { size: 'M', price: product.price },
            { size: 'L', price: (product.price || 0) * 1.1 },
            { size: 'XL', price: (product.price || 0) * 1.2 }
        ];

        sizeOptions.innerHTML = sizes.map((s, idx) => `
            <div class="size-option ${idx === 0 ? 'selected' : ''}" onclick="selectSize(${idx})">
                <span class="size-name">${escapeHtml(s.size || 'Size')}</span>
                <span class="size-price">${formatCurrency(s.price)}</span>
            </div>
        `).join('');

        selectedSize = sizes[0];
    }

    openSizeModal();
}

function selectSize(index) {
    const sizes = selectedProduct.sizes || [
        { size: 'M', price: selectedProduct.price },
        { size: 'L', price: (selectedProduct.price || 0) * 1.1 },
        { size: 'XL', price: (selectedProduct.price || 0) * 1.2 }
    ];

    document.querySelectorAll('.size-option').forEach((el, idx) => {
        el.classList.toggle('selected', idx === index);
    });

    selectedSize = sizes[index];
}

// ========== CART MANAGEMENT ==========
function addSelectedProductToCart() {
    if (!selectedProduct || !selectedSize) return;

    const qty = parseInt(document.getElementById('qtyInput').value) || 1;

    const cartItem = {
        id: selectedProduct.id || selectedProduct.productId,
        productName: selectedProduct.name,
        size: selectedSize.size,
        price: selectedSize.price,
        quantity: qty
    };

    // Check if item already exists
    const existingItem = cartItems.find(item =>
        item.id === cartItem.id && item.size === cartItem.size
    );

    if (existingItem) {
        existingItem.quantity += qty;
    } else {
        cartItems.push(cartItem);
    }

    renderCart();
    closeSizeModal();
}

function removeFromCart(index) {
    cartItems.splice(index, 1);
    renderCart();
}

function clearCart() {
    if (confirm('Xóa tất cả sản phẩm trong giỏ?')) {
        cartItems = [];
        selectedVoucher = null;
        updateSelectedVoucherUI();
        renderCart();
    }
}

function renderCart() {
    const tbody = document.getElementById('cartItemsBody');
    const emptyCart = document.getElementById('emptyCart');

    if (!cartItems || cartItems.length === 0) {
        if (tbody) tbody.innerHTML = '';
        if (emptyCart) emptyCart.style.display = 'block';
        updateCartSummary();
        return;
    }

    if (emptyCart) emptyCart.style.display = 'none';

    if (tbody) {
        tbody.innerHTML = cartItems.map((item, idx) => `
            <tr>
                <td>${escapeHtml(item.productName)} (${escapeHtml(item.size)})</td>
                <td style="text-align: center;">
                    <input type="number" value="${item.quantity}" min="1"
                        onchange="updateQuantity(${idx}, this.value)"
                        style="width: 50px; padding: 4px; border: 1px solid #e0e0e0; border-radius: 4px;">
                </td>
                <td class="text-right">${formatCurrency(item.price)}</td>
                <td class="text-right">${formatCurrency(item.quantity * item.price)}</td>
                <td style="text-align: center;">
                    <button class="remove-btn" onclick="removeFromCart(${idx})">×</button>
                </td>
            </tr>
        `).join('');
    }

    updateCartSummary();
}

function updateQuantity(index, value) {
    const qty = parseInt(value) || 1;
    if (qty > 0) {
        cartItems[index].quantity = qty;
        renderCart();
    }
}

function updateCartSummary() {
    const subtotal = cartItems.reduce((sum, item) => sum + (item.quantity * item.price), 0);
    const voucherType = String(selectedVoucher?.discountType || selectedVoucher?.discount_type || '').toUpperCase();
    const voucherValue = Number(selectedVoucher?.discountValue || selectedVoucher?.discount_value || 0);
    const discount = selectedVoucher
        ? ((voucherType === 'PERCENTAGE' || voucherType === 'PERCENT')
            ? subtotal * (voucherValue / 100)
            : voucherValue)
        : 0;
    const total = Math.max(0, subtotal - discount);

    document.getElementById('subtotal').textContent = formatCurrency(subtotal);
    document.getElementById('discountAmount').textContent = formatCurrency(discount);
    document.getElementById('totalAmount').textContent = formatCurrency(total);

    // Update checkout modal
    document.getElementById('checkoutSubtotal').textContent = formatCurrency(subtotal);
    document.getElementById('checkoutDiscount').textContent = formatCurrency(discount);
    document.getElementById('checkoutTotal').textContent = formatCurrency(total);
}

// ========== CUSTOMER MODAL ==========
function openCustomerModal() {
    highlightedCustomerId = selectedCustomer?.id || null;
    renderCustomerList(allCustomers);
    document.getElementById('customerModal')?.classList.add('show');
}

function closeCustomerModal() {
    document.getElementById('customerModal')?.classList.remove('show');
}

function handleCustomerSearch(e) {
    const keyword = String(e.target.value || '').toLowerCase();
    const filtered = allCustomers.filter((customer) => {
        const name = String(customer.fullName || customer.name || '').toLowerCase();
        const phone = String(customer.phone || '').toLowerCase();
        return name.includes(keyword) || phone.includes(keyword);
    });
    renderCustomerList(filtered);
}

function renderCustomerList(customers) {
    const container = document.getElementById('customerList');
    if (!container) return;

    if (!customers || customers.length === 0) {
        container.innerHTML = '<p style="color:#999;text-align:center;">Không có khách hàng phù hợp</p>';
        return;
    }

    container.innerHTML = customers.map((customer) => {
        const id = customer.id || customer.customerId;
        const fullName = customer.fullName || customer.name || 'Khách hàng';
        const phone = customer.phone || 'Không có SĐT';
        const isSelected = String(highlightedCustomerId) === String(id);
        return `
            <div class="customer-item ${isSelected ? 'selected' : ''}" data-customer-id="${escapeHtml(String(id))}" onclick="highlightCustomer('${escapeHtml(String(id))}')">
                <div class="customer-name">${escapeHtml(fullName)}</div>
                <div class="customer-phone">${escapeHtml(phone)}</div>
            </div>
        `;
    }).join('');
}

function highlightCustomer(customerId) {
    highlightedCustomerId = customerId;
    document.querySelectorAll('#customerList .customer-item').forEach((item) => {
        item.classList.toggle('selected', item.dataset.customerId === String(customerId));
    });
}

async function applySelectedCustomer() {
    const newName = document.getElementById('newCustomerName')?.value?.trim();
    const newPhone = document.getElementById('newCustomerPhone')?.value?.trim();

    if (newPhone && newName) {
        try {
            const token = localStorage.getItem('authToken');
            const headers = {
                'Content-Type': 'application/json'
            };
            if (token) {
                headers.Authorization = `Bearer ${token}`;
            }

            const response = await fetch(CUSTOMERS_ENDPOINT, {
                method: 'POST',
                headers,
                body: JSON.stringify({ fullName: newName, phone: newPhone })
            });

            if (!response.ok) throw new Error('Failed to create customer');

            const customer = await response.json();
            selectedCustomer = customer;
            allCustomers.unshift(customer);
        } catch (error) {
            console.error('Create customer failed:', error);
            alert('Tạo khách hàng thất bại. Vui lòng kiểm tra lại dữ liệu.');
            return;
        }
    } else {
        if (!highlightedCustomerId) {
            selectedCustomer = null;
            updateSelectedCustomerUI();
            closeCustomerModal();
            return;
        }
        selectedCustomer = allCustomers.find((customer) => String(customer.id || customer.customerId) === String(highlightedCustomerId)) || null;
    }

    updateSelectedCustomerUI();
    closeCustomerModal();
}

function updateSelectedCustomerUI() {
    const el = document.getElementById('selectedCustomerText');
    if (!el) return;

    if (!selectedCustomer) {
        el.textContent = 'Khách lẻ';
        return;
    }

    const fullName = selectedCustomer.fullName || selectedCustomer.name || 'Khách hàng';
    const phone = selectedCustomer.phone || '';
    el.textContent = phone ? `${fullName} - ${phone}` : fullName;
}

// ========== VOUCHER MODAL ==========
function openVoucherModal() {
    if (cartItems.length === 0) {
        alert('Vui lòng thêm sản phẩm vào giỏ trước!');
        return;
    }

    if (!selectedCustomer) {
        alert('Vui lòng chọn khách hàng trước khi áp voucher.');
        return;
    }

    renderVoucherList(allVouchers);
    document.getElementById('voucherModal').classList.add('show');
}

function renderVoucherList(vouchers) {
    const voucherList = document.getElementById('voucherList');
    if (!voucherList) return;

    if (!vouchers || vouchers.length === 0) {
        voucherList.innerHTML = '<p style="color:#999;text-align:center;">Không có voucher khả dụng</p>';
        return;
    }

    voucherList.innerHTML = vouchers.map((voucher) => {
        const id = voucher.id || voucher.voucherId;
        const code = voucher.code || voucher.name || 'VOUCHER';
        const discountType = voucher.discountType || voucher.discount_type || 'FIXED';
        const discountValue = Number(voucher.discountValue || voucher.discount_value || 0);
        const isActive = String(selectedVoucher?.id || selectedVoucher?.voucherId) === String(id);
        const discountText = discountType === 'PERCENTAGE'
            ? `Giảm ${discountValue}%`
            : `Giảm ${formatCurrency(discountValue)}`;

        return `
            <div class="voucher-card ${isActive ? 'selected' : ''}" onclick="selectVoucher('${escapeHtml(String(id))}')">
                <div class="voucher-badge">${escapeHtml(code)}</div>
                <div style="font-weight:600; color:#333;">${discountText}</div>
            </div>
        `;
    }).join('');
}

function selectVoucher(voucherId) {
    selectedVoucher = allVouchers.find((voucher) => String(voucher.id || voucher.voucherId) === String(voucherId)) || null;
    updateSelectedVoucherUI();
    updateCartSummary();
    closeVoucherModal();
}

function closeVoucherModal() {
    document.getElementById('voucherModal').classList.remove('show');
}

function updateSelectedVoucherUI() {
    const el = document.getElementById('selectedVoucherText');
    if (!el) return;

    if (!selectedVoucher) {
        el.textContent = 'Không có voucher';
        return;
    }

    const code = selectedVoucher.code || selectedVoucher.name || 'Voucher';
    const discountType = selectedVoucher.discountType || selectedVoucher.discount_type || 'FIXED';
    const discountValue = Number(selectedVoucher.discountValue || selectedVoucher.discount_value || 0);
    const discountText = discountType === 'PERCENTAGE'
        ? `${discountValue}%`
        : formatCurrency(discountValue);

    el.textContent = `${code} - ${discountText}`;
}

// ========== SIZE MODAL ==========
function openSizeModal() {
    document.getElementById('sizeModal').classList.add('show');
}

function closeSizeModal() {
    document.getElementById('sizeModal').classList.remove('show');
}

// ========== CHECKOUT ==========
function openCheckoutModal() {
    if (cartItems.length === 0) {
        alert('Vui lòng thêm sản phẩm vào giỏ!');
        return;
    }

    document.getElementById('checkoutModal').classList.add('show');
    updateCartSummary();
}

async function handleCheckout(e) {
    e.preventDefault();

    if (cartItems.length === 0) {
        alert('Giỏ hàng trống!');
        return;
    }

    try {
        const orderType = document.getElementById('orderType').value;
        const tableNumber = orderType === 'DINE_IN' ? document.getElementById('tableNumber').value : null;
        const paymentMethod = document.getElementById('paymentMethod').value;
        const notes = document.getElementById('orderNotes').value;

        const subtotal = cartItems.reduce((sum, item) => sum + (item.quantity * item.price), 0);
        const voucherType = String(selectedVoucher?.discountType || selectedVoucher?.discount_type || '').toUpperCase();
        const voucherValue = Number(selectedVoucher?.discountValue || selectedVoucher?.discount_value || 0);
        const discount = selectedVoucher
            ? ((voucherType === 'PERCENTAGE' || voucherType === 'PERCENT')
                ? subtotal * (voucherValue / 100)
                : voucherValue)
            : 0;
        const total = subtotal - discount;

        const orderData = {
            orderType,
            tableNumber,
            paymentMethod,
            totalAmount: total,
            discountAmount: discount,
            voucherId: selectedVoucher?.id || null,
            customerId: selectedCustomer?.id || selectedCustomer?.customerId || null,
            notes,
            items: cartItems.map(item => ({
                productId: item.id,
                productName: item.productName,
                quantity: item.quantity,
                price: item.price,
                size: item.size
            }))
        };

        const token = localStorage.getItem('authToken');

        const response = await fetch(ORDERS_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(orderData)
        });

        if (!response.ok) throw new Error('Failed to create order');

        const result = await response.json();
        alert(`Tạo đơn hàng thành công! Mã: ${result.id}`);

        // Clear cart and close modal
        cartItems = [];
        selectedVoucher = null;
        updateSelectedVoucherUI();
        renderCart();
        closeCheckoutModal();
    } catch (error) {
        console.error('Error creating order:', error);
        alert('Tạo đơn hàng thất bại!');
    }
}

function closeCheckoutModal() {
    document.getElementById('checkoutModal').classList.remove('show');
    document.getElementById('checkoutForm').reset();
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
    div.textContent = text ?? '';
    return div.innerHTML;
}

window.selectProduct = selectProduct;
window.selectSize = selectSize;
window.updateQuantity = updateQuantity;
window.removeFromCart = removeFromCart;
window.selectVoucher = selectVoucher;
window.highlightCustomer = highlightCustomer;
