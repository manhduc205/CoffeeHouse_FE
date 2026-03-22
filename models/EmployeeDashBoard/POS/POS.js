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
let cartItems = [];
let selectedCustomer = null;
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
}

// ========== LOAD DATA ==========
async function loadData() {
    try {
        const [productsRes, categoriesRes] = await Promise.all([
            fetch(PRODUCTS_ENDPOINT),
            fetch(CATEGORIES_ENDPOINT)
        ]);

        if (!productsRes.ok || !categoriesRes.ok) throw new Error('Failed to load data');

        allProducts = await productsRes.json();
        allCategories = await categoriesRes.json();

        renderCategories();
        renderProducts(allProducts);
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
        filtered = allProducts.filter(p => p.categoryId === parseInt(categoryId));
    }

    renderProducts(filtered);
}

// ========== PRODUCT RENDERING ==========
function renderProducts(products) {
    const grid = document.getElementById('productsGrid');
    if (!grid) return;

    grid.innerHTML = products.map(product => `
        <div class="product-card" onclick="selectProduct('${escapeHtml(product.id || product.productId)}')">
            <div class="product-image">☕</div>
            <div class="product-name">${escapeHtml(product.name)}</div>
            <div class="product-price">${formatCurrency(product.price || 0)}</div>
        </div>
    `).join('');
}

// ========== SEARCH HANDLER ==========
function handleSearch(e) {
    const keyword = e.target.value.toLowerCase();

    const filtered = allProducts.filter(p =>
        p.name.toLowerCase().includes(keyword) ||
        (p.description && p.description.toLowerCase().includes(keyword))
    );

    renderProducts(filtered);
}

// ========== PRODUCT SELECTION ==========
function selectProduct(productId) {
    const product = allProducts.find(p => (p.id || p.productId) === productId);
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
                    <button class="btn-remove" onclick="removeFromCart(${idx})">×</button>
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
    const discount = selectedVoucher ? (selectedVoucher.discountType === 'PERCENTAGE'
        ? subtotal * (selectedVoucher.discountValue / 100)
        : selectedVoucher.discountValue) : 0;
    const total = subtotal - discount;

    document.getElementById('subtotal').textContent = formatCurrency(subtotal);
    document.getElementById('discountAmount').textContent = formatCurrency(discount);
    document.getElementById('totalAmount').textContent = formatCurrency(total);

    // Update checkout modal
    document.getElementById('checkoutSubtotal').textContent = formatCurrency(subtotal);
    document.getElementById('checkoutDiscount').textContent = formatCurrency(discount);
    document.getElementById('checkoutTotal').textContent = formatCurrency(total);
}

// ========== VOUCHER MODAL ==========
function openVoucherModal() {
    if (cartItems.length === 0) {
        alert('Vui lòng thêm sản phẩm vào giỏ trước!');
        return;
    }

    loadVouchers();
    document.getElementById('voucherModal').classList.add('show');
}

async function loadVouchers() {
    try {
        const response = await fetch(VOUCHERS_ENDPOINT);
        const vouchers = await response.json();

        const voucherList = document.getElementById('voucherList');
        if (!voucherList) return;

        voucherList.innerHTML = vouchers.map(v => `
            <div class="voucher-item" onclick="selectVoucher(${v.id})">
                <div class="voucher-code">${escapeHtml(v.code)}</div>
                <div class="voucher-desc">
                    ${v.discountType === 'PERCENTAGE' ? `Giảm ${v.discountValue}%` : `Giảm ${formatCurrency(v.discountValue)}`}
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading vouchers:', error);
    }
}

function selectVoucher(voucherId) {
    const response = fetch(VOUCHERS_ENDPOINT);
    response.then(r => r.json()).then(vouchers => {
        selectedVoucher = vouchers.find(v => v.id === voucherId);
        updateCartSummary();
        closeVoucherModal();
    });
}

function closeVoucherModal() {
    document.getElementById('voucherModal').classList.remove('show');
}

// ========== SIZE MODAL ==========
function openSizeModal() {
    document.getElementById('sizeModal').classList.add('show');
}

function closeSizeModal() {
    document.getElementById('sizeModal').classList.remove('show');
}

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
        const discount = selectedVoucher ? (selectedVoucher.discountType === 'PERCENTAGE'
            ? subtotal * (selectedVoucher.discountValue / 100)
            : selectedVoucher.discountValue) : 0;
        const total = subtotal - discount;

        const orderData = {
            orderType,
            tableNumber,
            paymentMethod,
            totalAmount: total,
            discountAmount: discount,
            voucherId: selectedVoucher?.id || null,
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
    div.textContent = text;
    return div.innerHTML;
}
