/**
 * Orders.js - Frontend Logic for Orders Management
 * Handles CRUD operations, modal management, search, filtering, and API integration
 */
import { exportToExcel, formatDateVN } from '../../../utils/excel.js';

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const ORDERS_ENDPOINT = `${API_BASE_URL}/orders`;

// ========== STATE ==========
let allOrders = [];

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    fetchAndRenderOrders();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Details Modal Controls
    document.getElementById('btnCloseDetailsModal')?.addEventListener('click', closeDetailsModal);
    document.getElementById('btnCloseDetailsModal2')?.addEventListener('click', closeDetailsModal);

    // Status Modal Controls
    document.getElementById('btnCloseStatusModal')?.addEventListener('click', closeStatusModal);
    document.getElementById('btnCancelStatusModal')?.addEventListener('click', closeStatusModal);

    // Form Submission
    document.getElementById('statusForm')?.addEventListener('submit', handleStatusSubmit);

    // Search
    document.getElementById('btnSearch')?.addEventListener('click', handleSearch);
    document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });

    // Export Excel
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);

    // Sidebar Toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);

    // Close modals when clicking outside
    document.getElementById('detailsModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'detailsModal') closeDetailsModal();
    });

    document.getElementById('statusModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'statusModal') closeStatusModal();
    });
}

// ========== FETCH & RENDER DATA ==========
async function fetchAndRenderOrders(keyword = '', dateFrom = '', dateTo = '') {
    try {
        let url = ORDERS_ENDPOINT;
        const params = [];

        if (keyword.trim()) {
            params.push(`search=${encodeURIComponent(keyword)}`);
        }

        if (dateFrom) {
            params.push(`dateFrom=${encodeURIComponent(dateFrom)}`);
        }

        if (dateTo) {
            params.push(`dateTo=${encodeURIComponent(dateTo)}`);
        }

        if (params.length > 0) {
            url += `?${params.join('&')}`;
        }

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        allOrders = await response.json();
        renderTable(allOrders);
        updateTotalCount(allOrders.length);
    } catch (error) {
        console.error('Error fetching orders:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function renderTable(orders) {
    const tbody = document.getElementById('ordersTableBody');

    if (!orders || orders.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="8" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có đơn hàng nào!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = orders.map((order, index) => `
        <tr>
            <td>${index + 1}</td>
            <td><strong>#${escapeHtml(order.id || '')}</strong></td>
            <td>${escapeHtml(order.customerName || 'N/A')}</td>
            <td>${formatCurrency(order.totalAmount || 0)}</td>
            <td>${getOrderStatusBadge(order.orderStatus || 'PENDING')}</td>
            <td>${getPaymentStatusBadge(order.paymentStatus || 'PENDING')}</td>
            <td>${formatDate(order.createdAt || '')}</td>
            <td>
                <button class="btn-view" onclick="handleViewDetails(${escapeHtml(JSON.stringify(order))})" title="Xem chi tiết">
                    👁️ Chi tiết
                </button>
                <button class="btn-edit" onclick="openStatusModal(${order.id})" title="Cập nhật trạng thái">
                    ✏️ Trạng thái
                </button>
                <button class="btn-delete" onclick="handleDeleteOrder(${order.id})" title="Xóa">
                    🗑️ Xóa
                </button>
            </td>
        </tr>
    `).join('');
}

function showTableEmpty() {
    const tbody = document.getElementById('ordersTableBody');
    tbody.innerHTML = `
        <tr id="emptyState">
            <td colspan="8" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có đơn hàng nào!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalOrders').textContent = count;
}

// ========== DETAILS MODAL MANAGEMENT ==========
function handleViewDetails(order) {
    const detailsContent = document.getElementById('detailsContent');

    detailsContent.innerHTML = `
        <div class="detail-row">
            <div class="detail-label">Order ID:</div>
            <div class="detail-value"><strong>#${escapeHtml(order.id || '')}</strong></div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Khách hàng:</div>
            <div class="detail-value">${escapeHtml(order.customerName || 'N/A')}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Tổng tiền:</div>
            <div class="detail-value"><strong>${formatCurrency(order.totalAmount || 0)}</strong></div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Order Status:</div>
            <div class="detail-value">${getOrderStatusBadge(order.orderStatus || 'PENDING')}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Payment Status:</div>
            <div class="detail-value">${getPaymentStatusBadge(order.paymentStatus || 'PENDING')}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Ngày tạo:</div>
            <div class="detail-value">${formatDate(order.createdAt || '')}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Mô tả:</div>
            <div class="detail-value">${escapeHtml(order.notes || 'Không có')}</div>
        </div>
    `;

    document.getElementById('detailsModal').classList.add('active');
}

function closeDetailsModal() {
    document.getElementById('detailsModal').classList.remove('active');
}

// ========== STATUS MODAL MANAGEMENT ==========
async function openStatusModal(orderId) {
    document.getElementById('statusOrderId').value = orderId;

    try {
        const response = await fetch(`${ORDERS_ENDPOINT}/${orderId}`);
        if (!response.ok) throw new Error('Failed to fetch order');

        const order = await response.json();
        document.getElementById('orderStatus').value = order.orderStatus || 'PENDING';
        document.getElementById('paymentStatus').value = order.paymentStatus || 'PENDING';
    } catch (error) {
        console.error('Error fetching order details:', error);
    }

    document.getElementById('statusModal').classList.add('active');
}

function closeStatusModal() {
    document.getElementById('statusModal').classList.remove('active');
    document.getElementById('statusForm').reset();
}

// ========== STATUS FORM SUBMISSION ==========
async function handleStatusSubmit(e) {
    e.preventDefault();

    const orderId = document.getElementById('statusOrderId').value;
    const orderStatus = document.getElementById('orderStatus').value.trim();
    const paymentStatus = document.getElementById('paymentStatus').value.trim();

    if (!orderStatus || !paymentStatus) {
        alert('Vui lòng chọn trạng thái!');
        return;
    }

    const payload = {
        orderStatus: orderStatus,
        paymentStatus: paymentStatus
    };

    try {
        const response = await fetch(`${ORDERS_ENDPOINT}/${orderId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        alert('Cập nhật trạng thái đơn hàng thành công!');
        closeStatusModal();
        fetchAndRenderOrders();
    } catch (error) {
        console.error('Error updating status:', error);
        alert('Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteOrder(orderId) {
    if (!confirm('Bạn có chắc chắn muốn xóa đơn hàng này không?')) {
        return;
    }

    try {
        const response = await fetch(`${ORDERS_ENDPOINT}/${orderId}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        alert('Xóa đơn hàng thành công!');
        fetchAndRenderOrders();
    } catch (error) {
        console.error('Error deleting order:', error);
        alert('Có lỗi xảy ra khi xóa đơn hàng!');
    }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    const dateFrom = document.getElementById('dateFromInput').value;
    const dateTo = document.getElementById('dateToInput').value;

    fetchAndRenderOrders(keyword, dateFrom, dateTo);
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    if (!allOrders || allOrders.length === 0) {
        alert('Không có dữ liệu để xuất!');
        return;
    }

    exportToExcel({
        filename: 'quan-ly-don-hang',
        sheetName: 'Đơn Hàng',
        title: 'DANH SÁCH ĐƠN HÀNG – COFFEEHOUSE',
        headers: ['STT', 'Mã Đơn Hàng', 'Khách Hàng', 'Tổng Tiền', 'Trạng Thái Đơn', 'Trạng Thái TT', 'Ngày Tạo'],
        rows: allOrders.map((order, index) => [
            index + 1,
            `#${order.id}`,
            order.customerName || 'N/A',
            order.totalAmount || 0,
            getOrderStatusLabel(order.orderStatus),
            getPaymentStatusLabel(order.paymentStatus),
            formatDateVN(order.createdAt)
        ])
    });
}

function getOrderStatusLabel(status) {
    const map = {
        'PENDING': 'Chờ xử lý',
        'AWAITING_PAYMENT': 'Chờ thanh toán',
        'PREPARING': 'Đang pha chế',
        'READY': 'Sẵn sàng',
        'SHIPPING': 'Đang giao',
        'COMPLETED': 'Hoàn thành',
        'CANCELLED': 'Đã hủy'
    };
    return map[status] || status;
}

function getPaymentStatusLabel(status) {
    const map = {
        'PENDING': 'Chờ xử lý',
        'AWAITING_PAYMENT': 'Chờ thanh toán',
        'PAID': 'Đã thanh toán',
        'REFUNDED': 'Hoàn tiền',
        'UNPAID': 'Chưa thanh toán'
    };
    return map[status] || status;
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('collapsed');
}

// ========== BADGE HELPERS ==========
function getOrderStatusBadge(status) {
    const statusMap = {
        'PENDING': { label: 'Chờ xử lý', class: 'badge-pending' },
        'AWAITING_PAYMENT': { label: 'Chờ thanh toán', class: 'badge-awaiting-payment' },
        'PREPARING': { label: 'Đang pha chế', class: 'badge-preparing' },
        'READY': { label: 'Sẵn sàng', class: 'badge-ready' },
        'SHIPPING': { label: 'Đang giao', class: 'badge-shipping' },
        'COMPLETED': { label: 'Hoàn thành', class: 'badge-completed' },
        'CANCELLED': { label: 'Đã hủy', class: 'badge-cancelled' }
    };

    const info = statusMap[status] || statusMap['PENDING'];
    return `<span class="badge ${info.class}">${info.label}</span>`;
}

function getPaymentStatusBadge(status) {
    const statusMap = {
        'PENDING': { label: 'Chờ xử lý', class: 'payment-pending' },
        'AWAITING_PAYMENT': { label: 'Chờ thanh toán', class: 'payment-awaiting' },
        'PAID': { label: 'Đã thanh toán', class: 'payment-paid' },
        'REFUNDED': { label: 'Hoàn tiền', class: 'payment-refunded' },
        'UNPAID': { label: 'Chưa thanh toán', class: 'payment-unpaid' }
    };

    const info = statusMap[status] || statusMap['PENDING'];
    return `<span class="payment-badge ${info.class}">${info.label}</span>`;
}

// ========== UTILITY FUNCTIONS ==========
function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND'
    }).format(amount || 0);
}

function formatDate(dateString) {
    if (!dateString) return '-';
    try {
        const date = new Date(dateString);
        return new Intl.DateTimeFormat('vi-VN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        }).format(date);
    } catch (e) {
        return '-';
    }
}

function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Expose functions to window because they are used in inline onclick in HTML
window.handleViewDetails = handleViewDetails;
window.openStatusModal = openStatusModal;
window.handleDeleteOrder = handleDeleteOrder;
window.escapeHtml = escapeHtml;
