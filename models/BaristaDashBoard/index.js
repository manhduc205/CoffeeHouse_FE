/**
 * index.js - Frontend Logic for Barista Dashboard (Kanban Board)
 * Sử dụng api.js và config.js theo chuẩn dự án
 */

import { fetchWithAuth } from '../../utils/api.js';

// ========== ENDPOINTS ==========
const ORDERS_ENDPOINT = '/orders';
const FILTER_ORDERS_ENDPOINT = '/orders/getOrders';

// ========== STATE ==========
let allOrders = [];
let refreshInterval = null;
let selectedOrder = null;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadUserProfile();
    fetchAndRenderOrders();

    // Auto-refresh every 5 seconds
    refreshInterval = setInterval(fetchAndRenderOrders, 5000);
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Sidebar toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);

    // Logout
    document.querySelector('.logout-btn')?.addEventListener('click', logout);

    // Detail Modal
    document.getElementById('btnCloseDetailModal')?.addEventListener('click', closeDetailModal);
    document.getElementById('btnCloseDetailModal2')?.addEventListener('click', closeDetailModal);

    // Close modal when clicking outside
    document.getElementById('detailModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'detailModal') closeDetailModal();
    });
}

// ========== FETCH & RENDER DATA ==========
async function fetchAndRenderOrders() {
    try {
        const [pendingOrders, preparingOrders, readyOrders] = await Promise.all([
            fetchOrdersByStatus('PENDING'),
            fetchOrdersByStatus('PREPARING'),
            fetchOrdersByStatus('READY')
        ]);

        allOrders = [
            ...pendingOrders,
            ...preparingOrders,
            ...readyOrders
        ];

        renderKanbanBoard();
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

function renderKanbanBoard() {
    // Filter orders by status
    const newOrders = allOrders.filter(o => o.status === 'PENDING');
    const inProgressOrders = allOrders.filter(o => o.status === 'PREPARING');
    const completedOrders = allOrders.filter(o => o.status === 'READY');

    // Render columns
    renderColumn('newOrdersColumn', newOrders, 'new');
    renderColumn('inProgressColumn', inProgressOrders, 'progress');
    renderColumn('completedColumn', completedOrders, 'completed');

    // Update badges
    document.getElementById('newOrdersBadge').textContent = newOrders.length;
    document.getElementById('inProgressBadge').textContent = inProgressOrders.length;
    document.getElementById('completedBadge').textContent = completedOrders.length;
    document.getElementById('notificationBadge').textContent = newOrders.length + inProgressOrders.length;
}

function renderColumn(columnId, orders, type) {
    const column = document.getElementById(columnId);
    if (!column) return;

    if (!orders || orders.length === 0) {
        column.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">☕</div>
                <p>Không có đơn hàng</p>
            </div>
        `;
        return;
    }

    column.innerHTML = orders.map(order => renderOrderCard(order, type)).join('');
}

function renderOrderCard(order, type) {
    const orderType = getOrderTypeLabel(order.orderType);
    const items = order.items || [];

    // ✅ Hiển thị danh sách sản phẩm với size
    const itemsHtml = items.map(item => {
        const sizeName = item.sizeName ? ` (${escapeHtml(item.sizeName)})` : '';
        const itemNote = item.note ? `<span class="item-note">- ${escapeHtml(item.note)}</span>` : '';
        return `
            <div class="item-line">
                <span class="item-qty">${item.quantity}x</span> 
                <span class="item-name">${escapeHtml(item.productName)}${sizeName}</span>
                ${itemNote}
            </div>
        `;
    }).join('');

    const tableNumberDisplay = order.tableNumber ? `Bàn ${escapeHtml(order.tableNumber)}` : '';
    const orderId = order.id || order.orderId;

    // ✅ Hiển thị tên khách hàng
    const customerName = order.customerName || 'Khách vãng lai';

    // ✅ Hiển thị ghi chú đơn hàng
    const orderNote = order.note ? `
        <div class="order-note">
            <span class="note-label">📝 Ghi chú:</span> 
            <span class="note-text">${escapeHtml(order.note)}</span>
        </div>
    ` : '';

    let actionButtons = '';

    if (type === 'new') {
        actionButtons = `
            <div class="order-actions">
                <button class="btn-action btn-start" onclick="updateOrderStatus(${orderId}, 'PREPARING')">
                    ✅ Bắt đầu pha chế
                </button>
            </div>
        `;
    } else if (type === 'progress') {
        actionButtons = `
            <div class="order-actions">
                <button class="btn-action btn-complete" onclick="updateOrderStatus(${orderId}, 'READY')">
                    🎉 Hoàn thành
                </button>
            </div>
        `;
    }

    return `
        <div class="order-card">
            <div class="order-card-header">
                <span class="order-id">#${escapeHtml(orderId)}</span>
                <span class="order-type-badge">${orderType}</span>
            </div>
            <div class="order-card-content">
                <div class="order-customer">
                    <span class="customer-label">👤</span>
                    <span class="customer-name">${escapeHtml(customerName)}</span>
                </div>
                ${tableNumberDisplay ? `<div class="order-table">🪑 ${tableNumberDisplay}</div>` : ''}
                <div class="order-items-section">
                    <div class="items-label">📋 Sản phẩm:</div>
                    <div class="order-items">${itemsHtml}</div>
                </div>
                ${orderNote}
            </div>
            ${actionButtons}
        </div>
    `;
}

// ========== STATUS UPDATE ==========
async function updateOrderStatus(orderId, newStatus) {
    try {
        await fetchWithAuth(`${ORDERS_ENDPOINT}/${orderId}`, {
            method: 'PUT',
            body: JSON.stringify({ status: newStatus })
        });

        fetchAndRenderOrders();
    } catch (error) {
        console.error('Error updating order status:', error);
        alert('Cập nhật trạng thái thất bại!');
    }
}

// ========== ORDER DETAILS MODAL ==========
function showOrderDetails(orderId) {
    const order = allOrders.find(o => (o.id || o.orderId) == orderId);
    if (!order) return;

    selectedOrder = order;

    // Fill details
    document.getElementById('detailOrderId').textContent = escapeHtml(order.id || order.orderId || 'N/A');
    document.getElementById('detailOrderType').textContent = getOrderTypeLabel(order.orderType);
    document.getElementById('detailTableNumber').textContent = order.tableNumber || '-';
    document.getElementById('detailNotes').textContent = order.note || order.notes || '(Không có ghi chú)';

    // Fill items
    const itemsBody = document.getElementById('detailItemsBody');
    if (order.items && order.items.length > 0) {
        itemsBody.innerHTML = order.items.map(item => `
            <div class="detail-item">
                <span class="item-name">${escapeHtml(item.productName || 'Sản phẩm')}</span>
                <span class="item-qty">x${item.quantity || 0}</span>
                <span class="item-note">${item.notes || item.note || ''}</span>
            </div>
        `).join('');
    } else {
        itemsBody.innerHTML = '<p style="text-align: center; color: #999;">Không có sản phẩm nào</p>';
    }

    // Show modal
    document.getElementById('detailModal').classList.add('show');
}

function closeDetailModal() {
    document.getElementById('detailModal').classList.remove('show');
    selectedOrder = null;
}

// ========== USER PROFILE ==========
function loadUserProfile() {
    try {
        const userStr = sessionStorage.getItem('user');
        const user = userStr ? JSON.parse(userStr) : {};

        const userName = user.fullname || user.username || 'Barista';
        const userInitial = userName.charAt(0).toUpperCase();

        document.getElementById('userInitial').textContent = userInitial;
        document.getElementById('userName').textContent = userName;
    } catch (error) {
        console.error('Error loading user profile:', error);
    }
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.toggle('collapsed');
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
function getOrderTypeLabel(type) {
    const labels = {
        'DELIVERY': 'Giao hàng',
        'PICKUP': 'Lấy tại quán',
        'DINE_IN': 'Tại bàn',
        'AT_COUNTER': 'Tại quầy',
        'TAKEAWAY': 'Mang về'
    };
    return labels[type] || type || 'Tại bàn';
}

function escapeHtml(text) {
    if (text == null) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ========== EXPOSE FUNCTIONS FOR ONCLICK ==========
window.updateOrderStatus = updateOrderStatus;
window.showOrderDetails = showOrderDetails;
