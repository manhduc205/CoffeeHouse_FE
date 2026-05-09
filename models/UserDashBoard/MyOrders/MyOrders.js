const ordersContainer = document.getElementById('ordersContainer');
let cachedProducts = [];

function formatCurrency(value) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND'
    }).format(value || 0);
}

function formatDate(dateString) {
    if (!dateString) return 'Mới đặt';

    const date = new Date(dateString);
    return `${date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} - ${date.toLocaleDateString('vi-VN')}`;
}

function getStatusLabel(status) {
    const labels = {
        PENDING: 'Chờ Xác Nhận',
        CONFIRMED: 'Đã Xác Nhận',
        PREPARING: 'Đang Pha Chế',
        READY: 'Đã Pha Xong',
        SHIPPING: 'Đang Giao Hàng',
        COMPLETED: 'Hoàn Thành',
        CANCELLED: 'Đã Hủy'
    };

    return labels[status?.toUpperCase()] || 'Đang Xử Lý';
}

function getOrderTypeLabel(type) {
    const labels = {
        DELIVERY: 'Giao Hàng',
        PICKUP: 'Mang Đi',
        DINE_IN: 'Tại Bàn',
        AT_COUNTER: 'Tại Quầy'
    };

    return labels[type?.toUpperCase()] || 'Tại quán';
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}

async function fetchMyOrders() {
    try {
        const result = await window.fetchWithAuth('/orders/myOrder');
        return result?.data || result || [];
    } catch (error) {
        console.error('Lỗi khi lấy đơn hàng:', error);
        return [];
    }
}

async function fetchProducts() {
    try {
        const result = await window.fetchWithoutAuth('/products');
        cachedProducts = result?.data || result || [];
    } catch (error) {
        console.error('Lỗi khi lấy sản phẩm:', error);
        cachedProducts = [];
    }
}

function findProduct(item) {
    const productId = item.productId || item.product_id;
    const productSizeId = item.productSizeId || item.product_size_id;

    return cachedProducts.find(product => String(product.id) === String(productId)) ||
        cachedProducts.find(product => product.sizes?.some(size => String(size.id) === String(productSizeId)));
}

function getItemName(item, product) {
    const name = item.productName || item.product_name;
    return name && name !== 'Unknown' && name !== 'Unknown Product'
        ? name
        : product?.name || `Sản phẩm mã #${item.productId || '?'}`;
}

function getItemPrice(item, product, sizeName) {
    let price = item.price || item.unitPrice || item.unit_price || item.amount || item.productPrice || item.productSize?.price;
    if (price) return price;

    const productSizeId = item.productSizeId || item.product_size_id;
    const size = product?.sizes?.find(size =>
        String(size.id) === String(productSizeId) ||
        String(size.sizeName || size.size).toUpperCase() === String(sizeName).toUpperCase()
    );

    return size?.price || product?.price || product?.sizes?.[0]?.price || 0;
}

function renderLoading() {
    ordersContainer.innerHTML = `
        <div class="orders-loading">
            <i class="fa-solid fa-circle-notch fa-spin"></i>
            <h3>Đang đồng bộ dữ liệu...</h3>
        </div>
    `;
}

function renderEmptyOrder() {
    ordersContainer.innerHTML = `
        <div class="premium-empty">
            <div class="icon-empty">🛒</div>
            <h2>Bạn chưa có đơn hàng nào</h2>
            <p>Hãy khám phá menu tuyệt hảo của Coffee House và đặt món nhé!</p>
            <button class="btn-menu" onclick="if(window.navigateTo) window.navigateTo('menu')">
                Xem Menu Ngay
            </button>
        </div>
    `;
}

function renderOrderItems(order) {
    if (!order.items || order.items.length === 0) {
        return '<div class="empty-items">Chưa có chi tiết sản phẩm</div>';
    }

    return order.items.map(item => {
        const product = findProduct(item);
        const sizeName = item.size || item.sizeName || item.productSizeName || '';
        const quantity = item.quantity || item.qty || 1;
        const price = Number(getItemPrice(item, product, sizeName)) || 0;
        const name = getItemName(item, product);

        return `
            <div class="order-item-row">
                <div class="item-info">
                    <div class="item-name">${escapeHtml(name)} ${sizeName ? `(${escapeHtml(sizeName)})` : ''}</div>
                    <div class="item-meta">
                        <span>Số lượng: ${quantity}</span>
                        <span>•</span>
                        <span>Đơn giá: ${formatCurrency(price)}</span>
                    </div>
                </div>
                <div class="item-price-calc">${formatCurrency(price * quantity)}</div>
            </div>
        `;
    }).join('');
}

function getCustomerInfo(order) {
    const user = JSON.parse(sessionStorage.getItem('user') || '{}');

    return {
        name: order.receiverName || order.receiver_name || order.customerName || order.name || user.fullname || user.username || 'Khách',
        phone: order.receiverPhone || order.receiver_phone || order.phone || order.phoneNumber || order.customerPhone || user.phone || user.phoneNumber || 'Không có',
        address: order.shippingAddress || order.shipping_address || order.address || ''
    };
}

function renderOrderCard(order) {
    const orderId = order.id || order.orderId || order.order_code || order.orderCode;
    const status = (order.status || 'PENDING').toUpperCase();
    const customer = getCustomerInfo(order);

    return `
        <div class="order-card">
            <div class="order-header">
                <div class="order-header-info">
                    <div class="order-id">#${orderId}</div>
                    <div class="order-date">
                        <i class="fa-regular fa-clock"></i>
                        ${formatDate(order.createdDate || order.createdAt || order.created_at)}
                    </div>
                </div>
                <div class="status-badge status-${status.toLowerCase()}">${getStatusLabel(status)}</div>
            </div>

            <div class="order-body">
                <div class="order-items-list">${renderOrderItems(order)}</div>

                <div class="order-summary-box">
                    <div class="summary-row">
                        <span class="summary-label">Khách hàng</span>
                        <span class="summary-value">${escapeHtml(customer.name)}</span>
                    </div>
                    <div class="summary-row">
                        <span class="summary-label">Số điện thoại</span>
                        <span class="summary-value">${escapeHtml(customer.phone)}</span>
                    </div>
                    <div class="summary-row">
                        <span class="summary-label">Phương thức giao</span>
                        <span class="summary-value">${getOrderTypeLabel(order.orderType || order.order_type)}</span>
                    </div>
                    ${customer.address ? `
                        <div class="summary-row address-row">
                            <span class="summary-label">Địa chỉ giao hàng</span>
                            <span class="summary-value">${escapeHtml(customer.address)}</span>
                        </div>
                    ` : ''}
                    <div class="summary-row total">
                        <span>Tổng Tiền</span>
                        <span>${formatCurrency(order.totalAmount || order.total_amount || order.total || 0)}</span>
                    </div>
                </div>
            </div>

            <div class="order-footer">
                ${status === 'PENDING' && orderId ? `
                    <button class="btn-action btn-outline" onclick="cancelOrder('${orderId}')">
                        <i class="fa-solid fa-ban"></i> Hủy đơn
                    </button>
                ` : ''}
            </div>
        </div>
    `;
}

function renderOrders(orders) {
    if (!orders.length) {
        renderEmptyOrder();
        return;
    }

    orders.sort((a, b) => (b.id || 0) - (a.id || 0));
    ordersContainer.innerHTML = orders.map(renderOrderCard).join('');
}

async function loadOrders() {
    renderLoading();
    await fetchProducts();
    const orders = await fetchMyOrders();
    renderOrders(Array.isArray(orders) ? orders : []);
}

async function cancelOrder(orderId) {
    if (!confirm('Bạn có chắc chắn muốn hủy đơn hàng này không?')) return;

    try {
        const result = await window.fetchWithAuth(`/orders/${orderId}/cancel`, { method: 'PUT' });
        const status = result?.status || result?.code || 200;
        const message = result?.message || 'Hủy đơn hàng thành công.';

        if (window.showNotification) {
            window.showNotification({ status, message }, status, message);
        }

        loadOrders();
    } catch (error) {
        const status = error?.status || 500;
        const message = error?.data?.message || error?.message || 'Không thể hủy đơn hàng.';

        if (window.showNotification) {
            window.showNotification({ status, message }, status, message);
        }
    }
}

loadOrders();
