/**
 * index.js - Frontend Logic for Shipper Dashboard
 * Handles delivery order fetching, filtering, and status updates
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const ORDERS_ENDPOINT = `${API_BASE_URL}/orders`;

// ========== STATE ==========
let allOrders = [];
let currentFilter = 'all';
let selectedOrder = null;
let refreshInterval = null;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    checkAuthToken();
    initializeEventListeners();
    loadUserProfile();
    fetchAndRenderOrders();

    // Auto-refresh every 10 seconds
    refreshInterval = setInterval(fetchAndRenderOrders, 10000);
});

// ========== AUTH CHECK ==========
function checkAuthToken() {
    const token = localStorage.getItem('authToken');
    const userType = localStorage.getItem('userType');

    if (!token || userType !== 'shipper') {
        window.location.href = '../Auth/Login.html';
        return;
    }
}

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Logout
    document.getElementById('btnLogout')?.addEventListener('click', logout);

    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentFilter = e.target.dataset.status || 'all';
            renderOrders();
        });
    });

    // Detail Modal
    document.getElementById('btnCloseDetailModal')?.addEventListener('click', closeDetailModal);
    document.getElementById('btnCloseDetailModal2')?.addEventListener('click', closeDetailModal);

    // Status Modal
    document.getElementById('btnCloseStatusModal')?.addEventListener('click', closeStatusModal);
    document.getElementById('btnCloseStatusModal2')?.addEventListener('click', closeStatusModal);
    document.getElementById('statusForm')?.addEventListener('submit', handleStatusSubmit);

    // Close modals when clicking outside
    document.getElementById('detailModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'detailModal') closeDetailModal();
    });

    document.getElementById('statusModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'statusModal') closeStatusModal();
    });
}

// ========== FETCH & RENDER DATA ==========
async function fetchAndRenderOrders() {
    try {
        const response = await fetch(ORDERS_ENDPOINT);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        // Filter only delivery orders
        const orders = await response.json();
        allOrders = orders.filter(o => o.orderType === 'DELIVERY');

        updateStats();
        renderOrders();
    } catch (error) {
        console.error('Error fetching orders:', error);
    }
}

function updateStats() {
    const totalCount = allOrders.length;
    const deliveringCount = allOrders.filter(o => o.status === 'SHIPPING').length;
    const completedCount = allOrders.filter(o => o.status === 'COMPLETED').length;

    document.getElementById('totalOrders').textContent = totalCount;
    document.getElementById('deliveringOrders').textContent = deliveringCount;
    document.getElementById('completedOrders').textContent = completedCount;
}

function renderOrders() {
    let filtered = allOrders;

    if (currentFilter !== 'all') {
        filtered = allOrders.filter(o => o.status === currentFilter);
    }

    const container = document.getElementById('ordersContainer');
    if (!container) return;

    if (!filtered || filtered.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; color: #999; padding: 40px; grid-column: 1 / -1;">
                📭 Không có đơn hàng nào
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(order => renderOrderCard(order)).join('');
}

function renderOrderCard(order) {
    const statusDisplay = getStatusDisplay(order.status);
    const totalAmount = formatCurrency(order.totalAmount || 0);

    return `
        <div class="order-card">
            <div class="order-card-header">
                <span class="order-id">#${escapeHtml(order.id || order.orderId)}</span>
                <span class="status-badge status-${order.status.toLowerCase()}">
                    ${statusDisplay}
                </span>
            </div>
            <div class="order-card-body">
                <div class="info-item">
                    <span class="info-label">Khách hàng:</span>
                    <span class="info-value">${escapeHtml(order.customerName || 'N/A')}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Số điện thoại:</span>
                    <span class="info-value">${escapeHtml(order.customerPhone || 'N/A')}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Địa chỉ:</span>
                    <span class="info-value">${escapeHtml(order.address || 'N/A')}</span>
                </div>
                <div class="total-amount">${totalAmount}</div>
            </div>
            <div class="order-actions">
                <button class="btn-action" onclick="showOrderDetails('${escapeHtml(order.id || order.orderId)}')">
                    👁️ Chi tiết
                </button>
                ${order.status !== 'COMPLETED' ? `
                    <button class="btn-action btn-action-danger" onclick="openStatusModal('${escapeHtml(order.id || order.orderId)}')">
                        ✏️ Cập nhật
                    </button>
                ` : ''}
            </div>
        </div>
    `;
}

// ========== ORDER DETAILS MODAL ==========
function showOrderDetails(orderId) {
    const order = allOrders.find(o => (o.id || o.orderId) === orderId);
    if (!order) return;

    selectedOrder = order;

    // Fill details
    document.getElementById('detailOrderId').textContent = escapeHtml(order.id || order.orderId || 'N/A');
    document.getElementById('detailCustomerName').textContent = escapeHtml(order.customerName || 'N/A');
    document.getElementById('detailCustomerPhone').textContent = escapeHtml(order.customerPhone || 'N/A');
    document.getElementById('detailAddress').textContent = escapeHtml(order.address || 'N/A');
    document.getElementById('detailTotal').textContent = formatCurrency(order.totalAmount || 0);
    document.getElementById('detailStatus').textContent = getStatusDisplay(order.status);

    // Fill items
    const itemsBody = document.getElementById('detailItemsBody');
    if (order.items && order.items.length > 0) {
        itemsBody.innerHTML = order.items.map(item => `
            <tr>
                <td>${escapeHtml(item.productName || 'Sản phẩm')}</td>
                <td style="text-align: center;">${item.quantity || 0}</td>
            </tr>
        `).join('');
    } else {
        itemsBody.innerHTML = '<tr><td colspan="2" style="text-align: center; color: #999;">Không có sản phẩm nào</td></tr>';
    }

    // Show modal
    document.getElementById('detailModal').classList.add('show');
}

function closeDetailModal() {
    document.getElementById('detailModal').classList.remove('show');
    selectedOrder = null;
}

// ========== STATUS UPDATE MODAL ==========
function openStatusModal(orderId) {
    const order = allOrders.find(o => (o.id || o.orderId) === orderId);
    if (!order) return;

    selectedOrder = order;
    document.getElementById('statusForm').reset();
    document.getElementById('statusModal').classList.add('show');
}

async function handleStatusSubmit(e) {
    e.preventDefault();

    if (!selectedOrder) return;

    const newStatus = document.getElementById('statusSelect')?.value;
    const notes = document.getElementById('statusNotes')?.value || '';

    if (!newStatus) {
        alert('Vui lòng chọn trạng thái');
        return;
    }

    try {
        const token = localStorage.getItem('authToken');

        const response = await fetch(
            `${ORDERS_ENDPOINT}/${selectedOrder.id || selectedOrder.orderId}/status`,
            {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ status: newStatus, notes })
            }
        );

        if (!response.ok) throw new Error('Failed to update order status');

        alert('Cập nhật trạng thái thành công!');
        closeStatusModal();
        fetchAndRenderOrders();
    } catch (error) {
        console.error('Error updating order status:', error);
        alert('Cập nhật trạng thái thất bại!');
    }
}

function closeStatusModal() {
    document.getElementById('statusModal').classList.remove('show');
    selectedOrder = null;
}

// ========== USER PROFILE ==========
function loadUserProfile() {
    try {
        const userStr = localStorage.getItem('user');
        const user = userStr ? JSON.parse(userStr) : {};

        const userName = user.fullname || user.username || 'Shipper';
        const userInitial = userName.charAt(0).toUpperCase();

        document.getElementById('userInitial').textContent = userInitial;
        document.getElementById('userName').textContent = userName;
    } catch (error) {
        console.error('Error loading user profile:', error);
    }
}

// ========== LOGOUT ==========
function logout() {
    clearInterval(refreshInterval);
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    localStorage.removeItem('userType');
    window.location.href = '../Auth/Login.html';
}

// ========== HELPER FUNCTIONS ==========
function getStatusDisplay(status) {
    const displays = {
        'PENDING': 'Chờ giao',
        'SHIPPING': 'Đang giao',
        'COMPLETED': 'Đã giao',
        'CANCELLED': 'Đã hủy'
    };
    return displays[status] || status;
}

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
