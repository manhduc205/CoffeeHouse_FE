/**
 * Orders.js - Frontend Logic for Employee Orders Management
 * Handles order fetching, filtering, status updates, and modal management
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const ORDERS_ENDPOINT = `${API_BASE_URL}/orders`;

// ========== STATE ==========
let allOrders = [];
let currentFilter = 'all';
let currentOrder = null;
let currentInvoiceOrder = null;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    fetchAndRenderOrders();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Details Modal
    document.getElementById('btnCloseDetailsModal')?.addEventListener('click', closeDetailsModal);
    document.getElementById('btnCloseDetailsModal2')?.addEventListener('click', closeDetailsModal);
    document.getElementById('btnUpdateStatus')?.addEventListener('click', openStatusModal);

    // Status Modal
    document.getElementById('btnCloseStatusModal')?.addEventListener('click', closeStatusModal);
    document.getElementById('btnCancelStatusModal')?.addEventListener('click', closeStatusModal);

    // Invoice Modal
    document.getElementById('btnCloseInvoice')?.addEventListener('click', closeInvoiceModal);
    document.getElementById('btnPrintInvoice')?.addEventListener('click', () => window.print());

    // Form submission
    document.getElementById('statusForm')?.addEventListener('submit', handleStatusSubmit);

    // Search
    document.getElementById('btnSearch')?.addEventListener('click', handleSearch);
    document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });

    // Export Excel
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);
    document.getElementById('btnRefresh')?.addEventListener('click', () => {
        document.getElementById('searchInput').value = '';
        currentFilter = 'all';
        document.querySelectorAll('.filter-btn[data-status]').forEach((b) => {
            b.classList.toggle('active', b.dataset.status === 'all');
        });
        fetchAndRenderOrders();
    });

    // Status filters
    document.querySelectorAll('.filter-btn[data-status]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn[data-status]').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentFilter = e.target.dataset.status || 'all';
            handleFilterChange();
        });
    });

    // Close modals when clicking outside
    document.getElementById('detailsModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'detailsModal') closeDetailsModal();
    });

    document.getElementById('statusModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'statusModal') closeStatusModal();
    });

    document.getElementById('invoiceModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'invoiceModal') closeInvoiceModal();
    });
}

// ========== FETCH & RENDER DATA ==========
async function fetchAndRenderOrders() {
    try {
        const response = await fetch(ORDERS_ENDPOINT);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        allOrders = await response.json();
        handleFilterChange();
    } catch (error) {
        console.error('Error fetching orders:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function handleFilterChange() {
    let filtered = allOrders;

    if (currentFilter !== 'all') {
        filtered = allOrders.filter(order => normalizeStatus(order.status) === currentFilter);
    }

    renderTable(filtered);
    updateTotalCount(filtered.length);
}

function renderTable(orders) {
    const tbody = document.getElementById('ordersTableBody');

    if (!orders || orders.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="9" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có đơn hàng nào!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = orders.map(order => `
        <tr>
            <td class="order-id">${escapeHtml(order.id || order.orderId || 'N/A')}</td>
            <td>${escapeHtml(order.customerName || order.customer?.name || 'Khách lẻ')}</td>
            <td>${escapeHtml(getOrderTypeLabel(order.orderType))}</td>
            <td>${order.tableNumber ? escapeHtml(order.tableNumber) : '-'}</td>
            <td>${formatCurrency(order.totalAmount || 0)}</td>
            <td>
                <span class="payment-badge ${(order.paymentStatus === 'PAID' || order.paymentStatus === 'COMPLETED') ? 'payment-paid' : 'payment-unpaid'}">
                    ${(order.paymentStatus === 'PAID' || order.paymentStatus === 'COMPLETED') ? 'Đã thanh toán' : 'Chờ thanh toán'}
                </span>
            </td>
            <td>${order.notes ? escapeHtml(order.notes).substring(0, 20) + '...' : '-'}</td>
            <td>
                <span class="status-badge status-${normalizeStatus(order.status).toLowerCase()}">
                    ${getStatusLabel(normalizeStatus(order.status))}
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn-action btn-view" onclick="showDetails('${escapeHtml(order.id || order.orderId)}')">Xem</button>
                    ${(normalizeStatus(order.status) === 'PENDING' || normalizeStatus(order.status) === 'COMPLETED')
                        ? `<button class="btn-action btn-print" onclick="printOrder('${escapeHtml(order.id || order.orderId)}')">In</button>`
                        : ''}
                    ${normalizeStatus(order.status) === 'READY'
                        ? `<button class="btn-action btn-complete" onclick="quickUpdateStatus('${escapeHtml(order.id || order.orderId)}', 'COMPLETED')">Hoàn thành</button>`
                        : ''}
                    ${normalizeStatus(order.status) === 'PENDING'
                        ? `<button class="btn-action btn-cancel" onclick="quickUpdateStatus('${escapeHtml(order.id || order.orderId)}', 'CANCELLED')">Hủy</button>`
                        : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

// ========== SEARCH HANDLER ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput')?.value.toLowerCase() || '';

    const filtered = allOrders.filter(order => {
        const orderId = (order.id || order.orderId || '').toString().toLowerCase();
        const customerName = (order.customerName || order.customer?.name || '').toLowerCase();
        const customerPhone = (order.customerPhone || order.customer?.phone || '').toLowerCase();
        const statusMatched = currentFilter === 'all' || normalizeStatus(order.status) === currentFilter;
        return statusMatched && (orderId.includes(keyword) || customerName.includes(keyword) || customerPhone.includes(keyword));
    });

    renderTable(filtered);
    updateTotalCount(filtered.length);
}

// ========== DETAILS MODAL ==========
function showDetails(orderId) {
    const order = allOrders.find(o => String(o.id || o.orderId) === String(orderId));
    if (!order) return;

    currentOrder = order;

    // Fill details
    document.getElementById('detailOrderId').textContent = escapeHtml(order.id || order.orderId || 'N/A');
    document.getElementById('detailCustomerName').textContent = escapeHtml(order.customerName || order.customer?.name || 'Khách lẻ');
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
                <td style="text-align: right;">${formatCurrency(item.price || 0)}</td>
                <td style="text-align: right;">${formatCurrency((item.quantity || 0) * (item.price || 0))}</td>
            </tr>
        `).join('');
    } else {
        itemsBody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #999;">Không có sản phẩm nào</td></tr>';
    }

    // Fill summary
    const subtotal = order.items?.reduce((sum, item) => sum + (item.quantity * item.price), 0) || 0;
    const discount = order.discountAmount || 0;
    const total = order.totalAmount || subtotal - discount;

    document.getElementById('detailSubtotal').textContent = formatCurrency(subtotal);
    document.getElementById('detailDiscount').textContent = formatCurrency(discount);
    document.getElementById('detailTotal').textContent = formatCurrency(total);

    // Show modal
    document.getElementById('detailsModal').classList.add('show');
}

function closeDetailsModal() {
    document.getElementById('detailsModal').classList.remove('show');
}

// ========== STATUS UPDATE ==========
function handleStatusSubmit(e) {
    e.preventDefault();

    if (!currentOrder) return;

    const newStatus = document.getElementById('statusSelect')?.value;
    const notes = document.getElementById('statusNotes')?.value || '';

    if (!newStatus) {
        alert('Vui lòng chọn trạng thái');
        return;
    }

    updateOrderStatus(currentOrder.id || currentOrder.orderId, newStatus, notes);
}

function openStatusModal() {
    if (!currentOrder) return;
    document.getElementById('statusSelect').value = normalizeStatus(currentOrder.status);
    document.getElementById('statusNotes').value = '';
    closeDetailsModal();
    document.getElementById('statusModal').classList.add('show');
}

function quickUpdateStatus(orderId, newStatus) {
    const confirmed = confirm(`Xác nhận chuyển đơn sang trạng thái "${getStatusLabel(newStatus)}"?`);
    if (!confirmed) return;
    updateOrderStatus(orderId, newStatus, '');
}

async function updateOrderStatus(orderId, status, notes) {
    try {
        const token = localStorage.getItem('authToken');

        const response = await fetch(`${ORDERS_ENDPOINT}/${orderId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status, notes })
        });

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
    document.getElementById('statusForm').reset();
}

// ========== INVOICE ==========
function printOrder(orderId) {
    const order = allOrders.find(o => String(o.id || o.orderId) === String(orderId));
    if (!order) return;

    currentInvoiceOrder = order;

    const body = document.getElementById('invoiceBody');
    if (!body) return;

    const items = Array.isArray(order.items) ? order.items : [];
    const subtotal = items.reduce((sum, item) => sum + (Number(item.quantity || 0) * Number(item.price || 0)), 0);
    const discount = Number(order.discountAmount || 0);
    const total = Number(order.totalAmount || (subtotal - discount));

    const itemHtml = items.length > 0
        ? items.map((item) => `
            <div class="invoice-item">
                <div class="invoice-item-name">${escapeHtml(item.productName || 'Sản phẩm')}</div>
                <div class="invoice-item-detail">
                    <span>${item.quantity || 0} x ${formatCurrency(item.price || 0)}</span>
                    <span>${formatCurrency((item.quantity || 0) * (item.price || 0))}</span>
                </div>
            </div>
        `).join('')
        : '<div class="invoice-item">Không có sản phẩm</div>';

    body.innerHTML = `
        <div class="invoice-header">
            <div class="invoice-shop-name">COFFEE HOUSE</div>
            <div class="invoice-title">HÓA ĐƠN BÁN HÀNG</div>
            <div class="invoice-info">Mã đơn: #${escapeHtml(order.id || order.orderId || 'N/A')}</div>
            <div class="invoice-info">Khách hàng: ${escapeHtml(order.customerName || order.customer?.name || 'Khách lẻ')}</div>
            <div class="invoice-info">Thời gian: ${new Date(order.createdAt || Date.now()).toLocaleString('vi-VN')}</div>
        </div>
        <div class="invoice-items">${itemHtml}</div>
        <div class="invoice-summary">
            <div class="invoice-row"><span>Tạm tính</span><span>${formatCurrency(subtotal)}</span></div>
            <div class="invoice-row"><span>Giảm giá</span><span>${formatCurrency(discount)}</span></div>
            <div class="invoice-row total"><span>Tổng cộng</span><span>${formatCurrency(total)}</span></div>
        </div>
        <div class="invoice-footer">Cảm ơn quý khách và hẹn gặp lại</div>
    `;

    document.getElementById('invoiceModal')?.classList.add('show');
}

function closeInvoiceModal() {
    document.getElementById('invoiceModal')?.classList.remove('show');
    currentInvoiceOrder = null;
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    if (allOrders.length === 0) {
        alert('Không có dữ liệu để xuất!');
        return;
    }

    // Create CSV
    let csv = 'Mã đơn,Khách hàng,Loại đơn,Số bàn,Tổng tiền,Thanh toán,Trạng thái\n';

    const filtered = currentFilter === 'all'
        ? allOrders
        : allOrders.filter(o => normalizeStatus(o.status) === currentFilter);

    filtered.forEach(order => {
        csv += `"${order.id || order.orderId}","${order.customerName || 'Khách lẻ'}","${getOrderTypeLabel(order.orderType)}","${order.tableNumber || '-'}","${order.totalAmount || 0}","${order.paymentStatus}","${getStatusLabel(order.status)}"\n`;
    });

    // Download
    const link = document.createElement('a');
    link.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    link.download = `orders-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
}

// ========== HELPER FUNCTIONS ==========
function normalizeStatus(status) {
    const value = String(status || '').toUpperCase();
    if (value === 'PROCESSING') return 'PREPARING';
    return value || 'PENDING';
}

function getStatusLabel(status) {
    const labels = {
        'PENDING': 'Chờ xác nhận',
        'PREPARING': 'Đang pha chế',
        'READY': 'Pha chế xong',
        'COMPLETED': 'Hoàn thành',
        'CANCELLED': 'Đã hủy'
    };
    return labels[status] || status;
}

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

function updateTotalCount(count) {
    const countElement = document.getElementById('totalCount');
    if (countElement) {
        countElement.textContent = count;
    }
}

function showTableEmpty() {
    const tbody = document.getElementById('ordersTableBody');
    tbody.innerHTML = `
        <tr>
            <td colspan="9" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có dữ liệu!
            </td>
        </tr>
    `;
}

window.showDetails = showDetails;
window.quickUpdateStatus = quickUpdateStatus;
window.printOrder = printOrder;
