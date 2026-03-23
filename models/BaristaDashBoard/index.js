/**
 * index.js - Frontend Logic for Barista Dashboard (Kanban Board)
 * Handles order fetching, status updates, and real-time board management
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const ORDERS_ENDPOINT = `${API_BASE_URL}/orders`;

// ========== STATE ==========
let allOrders = [];
let refreshInterval = null;
let selectedOrder = null;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    // checkAuthToken();
    initializeEventListeners();
    loadUserProfile();
    fetchAndRenderOrders();

    // Auto-refresh every 5 seconds
    refreshInterval = setInterval(fetchAndRenderOrders, 5000);
});

// ========== AUTH CHECK ==========
function checkAuthToken() {
    const token = localStorage.getItem('authToken');
    const userType = localStorage.getItem('userType');

    if (!token || userType !== 'bartender') {
        window.location.href = '../Auth/Login.html';
        return;
    }
}

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Sidebar toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);

    // Logout
    document.querySelector('.logout-link')?.addEventListener('click', (e) => {
        e.preventDefault();
        logout();
    });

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
        const response = await fetch(ORDERS_ENDPOINT);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        allOrders = await response.json();
        renderKanbanBoard();
    } catch (error) {
        console.error('Error fetching orders:', error);
    }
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
            <div style="text-align: center; color: #999; padding: 40px 20px;">
                📭 Không có đơn hàng
            </div>
        `;
        return;
    }

    column.innerHTML = orders.map(order => renderOrderCard(order, type)).join('');
}

function renderOrderCard(order, type) {
    const orderType = getOrderTypeLabel(order.orderType);
    const items = order.items || [];
    const itemsHtml = items.map(item =>
        `<div class="item-line"><span class="item-qty">${item.quantity}x</span><span>${escapeHtml(item.productName)}</span></div>`
    ).join('');

    const tableNumberDisplay = order.tableNumber ? `• Bàn ${escapeHtml(order.tableNumber)}` : '';

    let actionButtons = '';

    if (type === 'new') {
        actionButtons = `
            <div class="order-actions">
                <button class="btn-action" onclick="updateOrderStatus('${escapeHtml(order.id || order.orderId)}', 'PREPARING')">
                    ✅ Bắt đầu pha chế
                </button>
                <button class="btn-action btn-view-details" onclick="showOrderDetails('${escapeHtml(order.id || order.orderId)}')">
                    👁️ Chi tiết
                </button>
            </div>
        `;
    } else if (type === 'progress') {
        actionButtons = `
            <div class="order-actions">
                <button class="btn-action" onclick="updateOrderStatus('${escapeHtml(order.id || order.orderId)}', 'READY')">
                    🎉 Hoàn thành
                </button>
                <button class="btn-action btn-view-details" onclick="showOrderDetails('${escapeHtml(order.id || order.orderId)}')">
                    👁️ Chi tiết
                </button>
            </div>
        `;
    } else {
        actionButtons = `
            <div class="order-actions">
                <button class="btn-action btn-view-details" onclick="showOrderDetails('${escapeHtml(order.id || order.orderId)}')">
                    👁️ Chi tiết
                </button>
            </div>
        `;
    }

    return `
        <div class="order-card">
            <div class="order-card-header">
                <span class="order-id">#${escapeHtml(order.id || order.orderId)}</span>
                <span class="order-type-badge">${orderType}</span>
            </div>
            <div class="order-card-content">
                <div class="order-table">${tableNumberDisplay}</div>
                <div class="order-items">${itemsHtml}</div>
            </div>
            ${actionButtons}
        </div>
    `;
}

// ========== STATUS UPDATE ==========
async function updateOrderStatus(orderId, newStatus) {
    try {
        const token = localStorage.getItem('authToken');

        const response = await fetch(`${ORDERS_ENDPOINT}/${orderId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status: newStatus })
        });

        if (!response.ok) throw new Error('Failed to update order status');

        fetchAndRenderOrders();
    } catch (error) {
        console.error('Error updating order status:', error);
        alert('Cập nhật trạng thái thất bại!');
    }
}

// ========== ORDER DETAILS MODAL ==========
function showOrderDetails(orderId) {
    const order = allOrders.find(o => (o.id || o.orderId) === orderId);
    if (!order) return;

    selectedOrder = order;

    // Fill details
    document.getElementById('detailOrderId').textContent = escapeHtml(order.id || order.orderId || 'N/A');
    document.getElementById('detailOrderType').textContent = getOrderTypeLabel(order.orderType);
    document.getElementById('detailTableNumber').textContent = order.tableNumber || '-';
    document.getElementById('detailNotes').textContent = order.notes || '(Không có ghi chú)';

    // Fill items
    const itemsBody = document.getElementById('detailItemsBody');
    if (order.items && order.items.length > 0) {
        itemsBody.innerHTML = order.items.map(item => `
            <tr>
                <td>${escapeHtml(item.productName || 'Sản phẩm')}</td>
                <td style="text-align: center;">${item.quantity || 0}</td>
                <td style="text-align: right;">${item.notes || '-'}</td>
            </tr>
        `).join('');
    } else {
        itemsBody.innerHTML = '<tr><td colspan="3" style="text-align: center; color: #999;">Không có sản phẩm nào</td></tr>';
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
        const userStr = localStorage.getItem('user');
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
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
        sidebar.classList.toggle('collapsed');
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
function getOrderTypeLabel(type) {
    const labels = {
        'DELIVERY': 'Giao hàng',
        'PICKUP': 'Lấy tại quán',
        'DINE_IN': 'Tại bàn'
    };
    return labels[type] || type || 'Tại bàn';
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
