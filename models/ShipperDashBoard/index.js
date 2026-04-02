/**
 * index.js - Frontend Logic for Shipper Dashboard
 * Handles delivery order fetching, filtering, and status updates
 */

import { fetchWithAuth } from '../../utils/api.js';

// ========== API CONFIGURATION ==========
const ORDERS_ENDPOINT = '/orders';
const FILTER_ORDERS_ENDPOINT = '/orders/getOrders';

// ========== STATE ==========
let allOrders = [];
let currentFilter = 'all';
let selectedOrder = null;
let refreshInterval = null;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    // checkAuthToken();
    initializeEventListeners();
    loadUserProfile();
    fetchAndRenderOrders();

    // Auto-refresh every 10 seconds
    refreshInterval = setInterval(fetchAndRenderOrders, 10000);
});

// ========== AUTH CHECK ==========
function checkAuthToken() {
    const token = sessionStorage.getItem('authToken');
    const userType = sessionStorage.getItem('userType');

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
        const [readyOrders, completedOrders] = await Promise.all([
            fetchOrdersByStatus('READY', 'DELIVERY'),
            fetchOrdersByStatus('COMPLETED', 'DELIVERY')
        ]);

        allOrders = [
            ...readyOrders,
            ...completedOrders
        ];

        updateStats();
        renderOrders();
    } catch (error) {
        console.error('Error fetching orders:', error);
    }
}

async function fetchOrdersByStatus(status, orderType = null) {
    const queryParams = new URLSearchParams();

    if (status) queryParams.append('status', status);
    if (orderType) queryParams.append('orderType', orderType);

    const endpoint = `${FILTER_ORDERS_ENDPOINT}?${queryParams.toString()}`;
    const response = await fetchWithAuth(endpoint);
    return response.data || response || [];
}

function updateStats() {
    const totalCount = allOrders.length;
    const readyCount = allOrders.filter(o => o.status === 'READY').length;
    const completedCount = allOrders.filter(o => o.status === 'COMPLETED').length;

    document.getElementById('totalOrders').textContent = totalCount;
    document.getElementById('readyOrders').textContent = readyCount;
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
    const phone = order.receiverPhone || order.customerPhone || 'N/A';
    const address = order.shippingAddress || order.address || 'N/A';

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
                    <span class="info-value">${escapeHtml(phone)}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Địa chỉ:</span>
                    <span class="info-value">${escapeHtml(address)}</span>
                </div>
                <div class="total-amount">${totalAmount}</div>
            </div>
            <div class="order-actions">
                <button class="btn-action" onclick="showOrderDetails('${escapeHtml(order.id || order.orderId)}')">
                    👁️ Chi tiết
                </button>
                ${order.status === 'READY' ? `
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
    const order = allOrders.find(o => String(o.id || o.orderId) === String(orderId));
    if (!order) return;

    selectedOrder = order;
    const phone = order.receiverPhone || order.customerPhone || 'N/A';
    const address = order.shippingAddress || order.address || 'N/A';

    // Fill details
    document.getElementById('detailOrderId').textContent = escapeHtml(order.id || order.orderId || 'N/A');
    document.getElementById('detailCustomerName').textContent = escapeHtml(order.customerName || 'N/A');
    document.getElementById('detailCustomerPhone').textContent = escapeHtml(phone);
    document.getElementById('detailAddress').textContent = escapeHtml(address);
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
    const order = allOrders.find(o => String(o.id || o.orderId) === String(orderId));
    if (!order) return;

    if (order.status !== 'READY') {
        alert('Chỉ có thể cập nhật đơn hàng ở trạng thái Sẵn sàng giao');
        return;
    }

    selectedOrder = order;
    const statusSelect = document.getElementById('statusSelect');
    if (statusSelect) {
        statusSelect.value = 'COMPLETED';
    }
    document.getElementById('statusForm').reset();
    if (statusSelect) {
        statusSelect.value = 'COMPLETED';
    }
    document.getElementById('statusModal').classList.add('show');
}

async function handleStatusSubmit(e) {
    e.preventDefault();

    if (!selectedOrder) return;

    const newStatus = document.getElementById('statusSelect')?.value;
    const note = document.getElementById('statusNotes')?.value || '';

    if (!newStatus) {
        alert('Vui lòng chọn trạng thái');
        return;
    }

    if (selectedOrder.status !== 'READY') {
        alert('Chỉ có thể chuyển từ Sẵn sàng giao sang Đã giao');
        return;
    }

    if (newStatus !== 'COMPLETED') {
        alert('Trạng thái hợp lệ duy nhất là Đã giao');
        return;
    }

    try {
        await fetchWithAuth(`${ORDERS_ENDPOINT}/${selectedOrder.id || selectedOrder.orderId}`, {
            method: 'PUT',
            body: JSON.stringify({
                status: newStatus,
                paymentStatus: 'PAID',
                note
            })
        });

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
        const userStr = sessionStorage.getItem('user');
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
    sessionStorage.removeItem('authToken');
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('userType');
    window.location.href = '../Auth/Login.html';
}

// ========== HELPER FUNCTIONS ==========
function getStatusDisplay(status) {
    const displays = {
        'READY': 'Sẵn sàng giao',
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

// Expose for inline onclick handlers in HTML when using ES module.
window.showOrderDetails = showOrderDetails;
window.openStatusModal = openStatusModal;
