/**
 * MyOrders.js - My Orders Page Logic
 * Handles order history, status filtering, and order details
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080';
const ORDERS_ENDPOINT = `${API_BASE_URL}/orders`;

// ========== STATE ==========
let allOrders = [];
let filteredOrders = [];
let currentStatusFilter = 'all';

// ========== INITIALIZATION ==========
function initMyOrders() {
    loadOrders();
    initializeEventListeners();
}

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Status filter
    document.getElementById('statusFilter')?.addEventListener('change', handleStatusFilter);

    // Filter button
    document.getElementById('btnFilter')?.addEventListener('click', handleStatusFilter);
}

// ========== LOAD ORDERS ==========
async function loadOrders() {
    try {
        const token = sessionStorage.getItem('authToken') || sessionStorage.getItem('token');
        
        // Use the proper endpoint which is inside OrderController mapped to /api/orders
        const apiUrl = 'http://localhost:8080/orders/myOrder'; 
        
        const response = await fetch(apiUrl, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) throw new Error('Failed to load orders');

        const result = await response.json();
        
        // The API returns a wrapper: { success: true, message: "...", data: [...] }
        const data = result.data || result; // handle both wrapper and unwrapped just in case
        
        allOrders = Array.isArray(data) ? data : (data.content || []);
        
        // Sort orders by id or createdAt descending just in case they aren't sorted
        allOrders.sort((a, b) => b.id - a.id);
        
        filteredOrders = [...allOrders];
        renderOrders();
    } catch (error) {
        console.error('Error loading orders:', error);
        showEmptyState();
    }
}

// ========== HANDLE STATUS FILTER ==========
function handleStatusFilter() {
    currentStatusFilter = document.getElementById('statusFilter')?.value || 'all';
    applyFilters();
}

// ========== APPLY FILTERS ==========
function applyFilters() {
    filteredOrders = currentStatusFilter === 'all'
        ? [...allOrders]
        : allOrders.filter(order => order.status === currentStatusFilter);

    renderOrders();
}

// ========== RENDER ORDERS ==========
function renderOrders() {
    const container = document.getElementById('ordersList');
    if (!container) return;

    if (!filteredOrders || filteredOrders.length === 0) {
        showEmptyState();
        return;
    }

    container.innerHTML = filteredOrders.map(order => `
        <div class="order-card">
            <div class="order-header">
                <div>
                    <div class="order-id">ĐH-${String(order.id).padStart(6, '0')}</div>
                    <div class="order-date">${formatDate(order.createdAt)}</div>
                </div>
                <span class="order-status-badge status-${order.status?.toLowerCase() || 'pending'}">
                    ${getStatusLabel(order.status)}
                </span>
            </div>
            <div class="order-content">
                <div class="order-info">
                    <div class="info-item">
                        <div class="info-label">Người Nhận</div>
                        <div class="info-value">${escapeHtml(order.customerName)}</div>
                    </div>
                    <div class="info-item">
                        <div class="info-label">Điện Thoại</div>
                        <div class="info-value">${escapeHtml(order.phone)}</div>
                    </div>
                    <div class="info-item">
                        <div class="info-label">Địa Chỉ</div>
                        <div class="info-value">${escapeHtml(order.address)}</div>
                    </div>
                </div>

                <div class="order-items">
                    ${(order.items || []).slice(0, 3).map(item => `
                        <div class="order-item">
                            <div class="item-info">
                                <div class="item-name">${escapeHtml(item.productName || 'Sản phẩm')}</div>
                                <div class="item-size">${item.size || 'M'}</div>
                                <div class="item-qty">Số lượng: ${item.quantity}</div>
                            </div>
                            <div class="item-price">${formatCurrency(item.price * item.quantity)}</div>
                        </div>
                    `).join('')}
                    ${(order.items?.length || 0) > 3 ? `
                        <div style="text-align: center; padding: 8px; color: #666; font-size: 0.85rem;">
                            +${order.items.length - 3} sản phẩm khác
                        </div>
                    ` : ''}
                </div>

                <div class="order-footer">
                    <div class="order-total">
                        <div class="total-label">Tổng Cộng</div>
                        <div class="total-amount">${formatCurrency(order.totalAmount)}</div>
                    </div>
                    <div class="order-actions">
                        <button class="btn-action" onclick="viewOrderDetails(${order.id})">
                            Xem Chi Tiết
                        </button>
                        ${order.status === 'PENDING' ? `
                            <button class="btn-action primary" onclick="cancelOrder(${order.id})">
                                Hủy Đơn
                            </button>
                        ` : ''}
                    </div>
                </div>
            </div>
        </div>
    `).join('');
}

// ========== SHOW EMPTY STATE ==========
function showEmptyState() {
    const container = document.getElementById('ordersList');
    if (!container) return;

    container.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">📦</div>
            <div class="empty-title">Chưa có đơn hàng</div>
            <div class="empty-desc">Bạn chưa có đơn hàng nào. Hãy mua sắm ngay!</div>
            <button class="btn-shop" onclick="goToMenu()">Mua Sắm Ngay</button>
        </div>
    `;
}

// ========== VIEW ORDER DETAILS ==========
function viewOrderDetails(orderId) {
    const order = allOrders.find(o => o.id === orderId);
    if (!order) return;

    const modal = document.createElement('div');
    modal.className = 'modal show';
    modal.id = 'orderDetailModal';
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
        padding: 20px;
    `;

    modal.innerHTML = `
        <div style="background: white; border-radius: 12px; max-width: 600px; width: 100%; max-height: 80vh; overflow-y: auto; padding: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; padding-bottom: 12px; border-bottom: 2px solid #e0e0e0;">
                <h2 style="font-size: 1.3rem; font-weight: 800; margin: 0; color: #333;">Thông Tin Đơn Hàng</h2>
                <button onclick="this.closest('.modal').remove()" style="background: none; border: none; font-size: 1.5rem; cursor: pointer; color: #666;">&times;</button>
            </div>

            <div style="margin-bottom: 20px;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
                    <div>
                        <div style="font-size: 0.75rem; font-weight: 700; color: #999; text-transform: uppercase; margin-bottom: 4px;">Mã Đơn</div>
                        <div style="font-size: 0.95rem; font-weight: 600; color: #333;">ĐH-${String(order.id).padStart(6, '0')}</div>
                    </div>
                    <div>
                        <div style="font-size: 0.75rem; font-weight: 700; color: #999; text-transform: uppercase; margin-bottom: 4px;">Trạng Thái</div>
                        <div style="display: inline-block; padding: 4px 12px; border-radius: 12px; font-size: 0.75rem; font-weight: 700; background: linear-gradient(135deg, #B6DA9F, #9FC885); color: white;">${getStatusLabel(order.status)}</div>
                    </div>
                </div>

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 12px; background: #f5f7f5; border-radius: 8px; margin-bottom: 16px;">
                    <div>
                        <div style="font-size: 0.75rem; font-weight: 700; color: #999; text-transform: uppercase; margin-bottom: 4px;">Ngày Đặt</div>
                        <div style="font-size: 0.9rem; color: #333;">${formatDate(order.createdAt)}</div>
                    </div>
                    <div>
                        <div style="font-size: 0.75rem; font-weight: 700; color: #999; text-transform: uppercase; margin-bottom: 4px;">Phương Thức Thanh Toán</div>
                        <div style="font-size: 0.9rem; color: #333;">${getPaymentMethodLabel(order.paymentMethod)}</div>
                    </div>
                </div>
            </div>

            <div style="margin-bottom: 20px; padding: 12px; background: #f5f7f5; border-radius: 8px;">
                <div style="font-size: 0.9rem; font-weight: 700; color: #333; margin-bottom: 8px;">Địa Chỉ Giao Hàng</div>
                <div style="font-size: 0.9rem; color: #666; line-height: 1.6;">
                    <div>${escapeHtml(order.customerName)}</div>
                    <div>${escapeHtml(order.phone)}</div>
                    <div>${escapeHtml(order.address)}</div>
                </div>
            </div>

            <div style="margin-bottom: 20px;">
                <div style="font-size: 0.9rem; font-weight: 700; color: #333; margin-bottom: 12px;">Sản Phẩm</div>
                ${(order.items || []).map(item => `
                    <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e0e0e0;">
                        <div>
                            <div style="font-weight: 600; font-size: 0.9rem;">${escapeHtml(item.productName)}</div>
                            <div style="font-size: 0.85rem; color: #666;">${item.size} x ${item.quantity}</div>
                        </div>
                        <div style="font-weight: 700; color: #B6DA9F;">${formatCurrency(item.price * item.quantity)}</div>
                    </div>
                `).join('')}
            </div>

            <div style="padding: 12px; background: linear-gradient(135deg, rgba(182, 218, 159, 0.1), transparent); border-radius: 8px; text-align: right;">
                <div style="font-size: 1rem; font-weight: 700; color: #B6DA9F;">
                    Tổng Cộng: ${formatCurrency(order.totalAmount)}
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

// ========== CANCEL ORDER ==========
async function cancelOrder(orderId) {
    if (!confirm('Bạn có chắc chắn muốn hủy đơn hàng này?')) return;

    try {
        const response = await fetch(`${ORDERS_ENDPOINT}/${orderId}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status: 'CANCELLED' })
        });

        if (!response.ok) throw new Error('Failed to cancel order');

        showNotification('Đã hủy đơn hàng!', 'success');
        loadOrders();
    } catch (error) {
        console.error('Error cancelling order:', error);
        showNotification('Không thể hủy đơn hàng!', 'error');
    }
}

// ========== GO TO MENU ==========
function goToMenu() {
    // Navigate to menu page
    window.location.href = './MenuPage.html';
}

// ========== SHOW NOTIFICATION ==========
function showNotification(message, type = 'info') {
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

function formatDate(dateString) {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    }).format(date);
}

function getStatusLabel(status) {
    const labels = {
        'PENDING': 'Chờ Xử Lý',
        'AWAITING_PAYMENT': 'Chờ Thanh Toán',
        'PREPARING': 'Đang Chuẩn Bị',
        'READY': 'Sẵn Sàng',
        'SHIPPING': 'Đang Giao',
        'COMPLETED': 'Đã Giao',
        'CANCELLED': 'Đã Hủy'
    };
    return labels[status] || status;
}

function getPaymentMethodLabel(method) {
    const labels = {
        'CASH': 'Tiền Mặt',
        'CARD': 'Thẻ Tín Dụng',
        'BANKING': 'Chuyển Khoản / QR',
        'BANK_TRANSFER': 'Chuyển Khoản',
        'WALLET': 'Ví Điện Tử'
    };
    return labels[method] || method;
}

// ========== EXPOSE ==========
window.loadUserOrders = initMyOrders;
