/**
 * Orders.js - Frontend Logic for Orders Management
 * Handles CRUD operations, modal management, search, filtering, and API integration
 */
import { fetchWithAuth } from '../../../utils/api.js';
import { BASE_URL } from '../../../utils/config.js';
import { exportToExcel, formatDateVN } from '../../../utils/excel.js';

const ORDERS_ENDPOINT = '/orders';

const ORDER_STATUS_MAP = {
    'PENDING': { label: 'Chờ xử lý', className: 'status-pending' },
    'PREPARING': { label: 'Đang pha chế', className: 'status-preparing' },
    'READY': { label: 'Sẵn sàng', className: 'status-ready' },
    'SHIPPING': { label: 'Đang giao', className: 'status-shipping' },
    'COMPLETED': { label: 'Hoàn thành', className: 'status-completed' },
    'CANCELLED': { label: 'Đã hủy', className: 'status-cancelled' }
};

const PAYMENT_STATUS_MAP = {
    'PENDING': { label: 'Chờ xử lý', className: 'payment-pending' },
    'PAID': { label: 'Đã thanh toán', className: 'payment-paid' },
    'REFUNDED': { label: 'Hoàn tiền', className: 'payment-refunded' },
    'UNPAID': { label: 'Chưa thanh toán', className: 'payment-unpaid' }
};

const ORDER_TYPE_MAP = {
    'AT_COUNTER': 'Tại quầy',
    'TAKEAWAY': 'Mang về',
    'DELIVERY': 'Giao hàng',
    'ONLINE': 'Online'
};

const PAYMENT_METHOD_MAP = {
    'CASH': 'Tiền mặt',
    'BANKING': 'Chuyển khoản',
    'VNPAY': 'VNPAY',
    'MOMO': 'MoMo'
};

// ========== STATE ==========
let allOrders = [];
let displayedOrders = [];
let currentFilters = {
    keyword: '',
    status: '',
    dateFrom: '',
    dateTo: ''
};

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    fetchAndRenderOrders();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Table action buttons (details / update / cancel / delete)
    document.getElementById('ordersTableBody')?.addEventListener('click', handleTableActionClick);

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
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSearch();
        }
    });
    document.getElementById('dateFromInput')?.addEventListener('change', handleSearch);
    document.getElementById('dateToInput')?.addEventListener('change', handleSearch);
    document.getElementById('statusFilter')?.addEventListener('change', handleStatusFilterChange);
    document.getElementById('btnFilterAll')?.addEventListener('click', handleFilterAllStatus);

    // Refresh
    document.getElementById('btnRefresh')?.addEventListener('click', handleRefresh);

    // Export Excel
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);

    // Close modals when clicking outside
    document.getElementById('detailsModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'detailsModal') closeDetailsModal();
    });

    document.getElementById('statusModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'statusModal') closeStatusModal();
    });
}

// ========== TABLE ACTIONS ==========
function handleTableActionClick(event) {
    const btn = event.target.closest('button[data-action]');
    if (!btn) return;

    const action = btn.getAttribute('data-action');
    const orderIdRaw = btn.getAttribute('data-order-id');
    if (!orderIdRaw) return;

    const orderId = Number(orderIdRaw);

    if (!Number.isFinite(orderId)) return;

    if (action === 'view') {
        handleViewDetails(orderId);
        return;
    }

    if (action === 'edit') {
        openStatusModal(orderId);
        return;
    }

    if (action === 'cancel') {
        handleCancelOrder(orderId);
        return;
    }

    if (action === 'delete') {
        handleDeleteOrder(orderId);
    }
}

// ========== FETCH & RENDER DATA ==========
async function fetchAndRenderOrders() {
    try {
        const endpoint = buildOrdersEndpoint(currentFilters.status);
        console.info(`[Orders API] GET ${BASE_URL}${endpoint}`);
        const response = await fetchWithAuth(endpoint, { method: 'GET' });
        if (response?.success === false) {
            throw new Error(response?.message || 'Không thể tải danh sách đơn hàng');
        }

        const incomingOrders = Array.isArray(response?.data)
            ? response.data
            : (Array.isArray(response) ? response : []);

        allOrders = incomingOrders.sort((a, b) => {
            const dateA = parseApiDate(a?.createdAt)?.getTime() || 0;
            const dateB = parseApiDate(b?.createdAt)?.getTime() || 0;
            return dateB - dateA;
        });

        applyFiltersAndRender();
    } catch (error) {
        console.error('Error fetching orders:', error);
        allOrders = [];
        displayedOrders = [];
        showTableEmpty('Không thể tải dữ liệu đơn hàng!');
        updateTotalCount(0);
    }
}

function applyFiltersAndRender() {
    displayedOrders = filterOrders(allOrders, currentFilters);
    renderTable(displayedOrders);
    updateTotalCount(displayedOrders.length);
}

function filterOrders(orders, filters) {
    if (!Array.isArray(orders)) return [];

    const normalizedKeyword = normalizeSearchText(filters.keyword || '');
    const fromDate = filters.dateFrom ? new Date(filters.dateFrom) : null;
    const toDate = filters.dateTo ? new Date(filters.dateTo) : null;

    if (fromDate) {
        fromDate.setHours(0, 0, 0, 0);
    }

    if (toDate) {
        toDate.setHours(23, 59, 59, 999);
    }

    return orders.filter(order => {
        const orderDate = parseApiDate(order?.createdAt);

        if (fromDate && (!orderDate || orderDate < fromDate)) {
            return false;
        }

        if (toDate && (!orderDate || orderDate > toDate)) {
            return false;
        }

        if (!normalizedKeyword) {
            return true;
        }

        const searchableFields = [
            order?.id,
            order?.orderCode,
            order?.customerName,
            order?.receiverName,
            order?.receiverPhone,
            order?.customerPhone,
            order?.shippingAddress
        ];

        return searchableFields.some(value =>
            normalizeSearchText(value).includes(normalizedKeyword)
        );
    });
}

function renderTable(orders) {
    const tbody = document.getElementById('ordersTableBody');
    if (!tbody) return;

    if (!orders || orders.length === 0) {
        showTableEmpty('Không có đơn hàng nào!');
        return;
    }

    tbody.innerHTML = orders.map((order, index) => `
        <tr>
            <td>${index + 1}</td>
            <td><strong>#${escapeHtml(order.orderCode || order.id || '')}</strong></td>
            <td>${escapeHtml(order.customerName || order.receiverName || 'Khách lẻ')}</td>
            <td>${formatCurrency(order.totalAmount || 0)}</td>
            <td>${getOrderStatusBadge(order.status || 'PENDING')}</td>
            <td>${getPaymentStatusBadge(order.paymentStatus || 'PENDING')}</td>
            <td>${formatDate(order.createdAt || '')}</td>
            <td>
                <button class="btn-view" data-action="view" data-order-id="${escapeHtml(order.id ?? '')}" title="Xem chi tiết">
                    Chi tiết
                </button>
                <button class="btn-edit" data-action="edit" data-order-id="${escapeHtml(order.id ?? '')}" title="Cập nhật trạng thái">
                    Sửa 
                </button>
                ${canCancelOrder(order) ? `
                    <button class="btn-cancel-order" data-action="cancel" data-order-id="${escapeHtml(order.id ?? '')}" title="Hủy đơn">
                        Hủy
                    </button>
                ` : ''}
                <button class="btn-delete" data-action="delete" data-order-id="${escapeHtml(order.id ?? '')}" title="Xóa">
                    Xóa
                </button>
            </td>
        </tr>
    `).join('');
}

function showTableEmpty(message = 'Không có đơn hàng nào!') {
    const tbody = document.getElementById('ordersTableBody');
    if (!tbody) return;

    tbody.innerHTML = `
        <tr id="emptyState">
            <td colspan="8" style="padding: 40px; text-align: center; color: #999;">
                📭 ${escapeHtml(message)}
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalOrders').textContent = count;
}

// ========== DETAILS MODAL MANAGEMENT ==========
function handleViewDetails(orderId) {
    const order = findOrderById(orderId);
    if (!order) {
        alert('Không tìm thấy thông tin đơn hàng!');
        return;
    }

    const detailsContent = document.getElementById('detailsContent');
    if (!detailsContent) return;

    const items = Array.isArray(order.items) ? order.items : [];
    const itemsHtml = items.length > 0
        ? `<table class="data-table" style="margin-top: 16px;">
                <thead>
                    <tr>
                        <th>Sản phẩm</th>
                        <th>Size</th>
                        <th>SL</th>
                        <th>Đơn giá</th>
                        <th>Thành tiền</th>
                    </tr>
                </thead>
                <tbody>
                    ${items.map(item => {
                        const quantity = Number(item?.quantity) || 0;
                        const price = Number(item?.priceAtPurchase) || 0;
                        const lineTotal = item?.lineTotal ?? (quantity * price);
                        return `
                            <tr>
                                <td>${escapeHtml(item?.productName || 'Sản phẩm')}</td>
                                <td>${escapeHtml(item?.sizeName || '-')}</td>
                                <td>${quantity}</td>
                                <td>${formatCurrency(price)}</td>
                                <td>${formatCurrency(lineTotal)}</td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>`
        : '<p style="margin-top: 12px; color: #718096;">Không có chi tiết món trong đơn này.</p>';

    detailsContent.innerHTML = `
        <div class="detail-row">
            <div class="detail-label">Mã đơn:</div>
            <div class="detail-value"><strong>#${escapeHtml(order.orderCode || order.id || '')}</strong></div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Khách hàng:</div>
            <div class="detail-value">${escapeHtml(order.customerName || order.receiverName || 'Khách lẻ')}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Loại đơn:</div>
            <div class="detail-value">${escapeHtml(getOrderTypeLabel(order.orderType))}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Người nhận:</div>
            <div class="detail-value">${escapeHtml(order.receiverName || '-')}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">SĐT nhận:</div>
            <div class="detail-value">${escapeHtml(order.receiverPhone || order.customerPhone || '-')}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Địa chỉ giao:</div>
            <div class="detail-value">${escapeHtml(order.shippingAddress || '-')}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Tổng tiền:</div>
            <div class="detail-value"><strong>${formatCurrency(order.totalAmount || 0)}</strong></div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Phí giao hàng:</div>
            <div class="detail-value">${formatCurrency(order.shippingFee || 0)}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Trạng thái đơn:</div>
            <div class="detail-value">${getOrderStatusBadge(order.status || 'PENDING')}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Trạng thái thanh toán:</div>
            <div class="detail-value">${getPaymentStatusBadge(order.paymentStatus || 'PENDING')}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Phương thức thanh toán:</div>
            <div class="detail-value">${escapeHtml(getPaymentMethodLabel(order.paymentMethod))}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Ngày tạo đơn:</div>
            <div class="detail-value">${formatDate(order.createdAt || '')}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Ghi chú:</div>
            <div class="detail-value">${escapeHtml(order.note || 'Không có')}</div>
        </div>
        ${itemsHtml}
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
        const order = findOrderById(orderId);
        if (!order) {
            throw new Error('Không tìm thấy đơn hàng cần cập nhật');
        }

        setSelectValue('orderStatus', normalizeOrderStatus(order.status || 'PENDING'), 'PENDING');
        setSelectValue('paymentStatus', normalizePaymentStatus(order.paymentStatus || 'UNPAID'), 'UNPAID');
    } catch (error) {
        console.error('Error fetching order details:', error);
        alert(error.message || 'Không thể mở form cập nhật trạng thái');
        return;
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
        status: orderStatus,
        paymentStatus: paymentStatus
    };

    try {
        const response = await fetchWithAuth(`${ORDERS_ENDPOINT}/${orderId}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
        });

        if (response?.success === false) {
            throw new Error(response?.message || 'Cập nhật trạng thái thất bại');
        }

        alert(response?.message || 'Cập nhật trạng thái đơn hàng thành công!');
        closeStatusModal();
        await fetchAndRenderOrders();
    } catch (error) {
        console.error('Error updating status:', error);
        alert(error.message || 'Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

// ========== CANCEL OPERATION ==========
async function handleCancelOrder(orderId) {
    const order = findOrderById(orderId);
    const orderCode = order?.orderCode || orderId;

    if (!confirm(`Bạn có chắc chắn muốn hủy đơn #${orderCode} không?`)) {
        return;
    }

    try {
        const response = await fetchWithAuth(`${ORDERS_ENDPOINT}/${orderId}/cancel`, {
            method: 'PUT'
        });

        if (response?.success === false) {
            throw new Error(response?.message || 'Hủy đơn thất bại');
        }

        alert(response?.message || 'Hủy đơn hàng thành công!');
        await fetchAndRenderOrders();
    } catch (error) {
        console.error('Error cancelling order:', error);
        alert(error.message || 'Có lỗi xảy ra khi hủy đơn hàng!');
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteOrder(orderId) {
    if (!confirm('Bạn có chắc chắn muốn xóa đơn hàng này không?')) {
        return;
    }

    try {
        const response = await fetchWithAuth(`${ORDERS_ENDPOINT}/${orderId}`, {
            method: 'DELETE'
        });

        if (response?.success === false) {
            throw new Error(response?.message || 'Xóa đơn hàng thất bại');
        }

        alert(response?.message || 'Xóa đơn hàng thành công!');
        await fetchAndRenderOrders();
    } catch (error) {
        console.error('Error deleting order:', error);
        alert(error.message || 'Có lỗi xảy ra khi xóa đơn hàng!');
    }
}

// ========== SEARCH OPERATION ==========
async function handleSearch() {
    const previousStatus = currentFilters.status;
    syncFiltersFromInputs();

    if (previousStatus !== currentFilters.status) {
        await fetchAndRenderOrders();
        return;
    }

    applyFiltersAndRender();
}

async function handleStatusFilterChange() {
    const previousStatus = currentFilters.status;
    syncFiltersFromInputs();

    if (previousStatus !== currentFilters.status) {
        await fetchAndRenderOrders();
        return;
    }

    applyFiltersAndRender();
}

async function handleFilterAllStatus() {
    const statusFilter = document.getElementById('statusFilter');
    if (statusFilter) {
        statusFilter.value = '';
    }

    currentFilters.status = '';
    await fetchAndRenderOrders();
}

async function handleRefresh() {
    const searchInput = document.getElementById('searchInput');
    const statusFilter = document.getElementById('statusFilter');
    const dateFromInput = document.getElementById('dateFromInput');
    const dateToInput = document.getElementById('dateToInput');

    if (searchInput) searchInput.value = '';
    if (statusFilter) statusFilter.value = '';
    if (dateFromInput) dateFromInput.value = '';
    if (dateToInput) dateToInput.value = '';

    currentFilters.keyword = '';
    currentFilters.status = '';
    currentFilters.dateFrom = '';
    currentFilters.dateTo = '';

    await fetchAndRenderOrders();
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    if (!displayedOrders || displayedOrders.length === 0) {
        alert('Không có dữ liệu để xuất!');
        return;
    }

    const subtitleParts = [];
    if (currentFilters.keyword) {
        subtitleParts.push(`Từ khóa: ${currentFilters.keyword}`);
    }
    if (currentFilters.status) {
        subtitleParts.push(`Trạng thái: ${getOrderStatusLabel(currentFilters.status)}`);
    }
    if (currentFilters.dateFrom || currentFilters.dateTo) {
        subtitleParts.push(`Ngày: ${currentFilters.dateFrom || '...'} - ${currentFilters.dateTo || '...'}`);
    }
    subtitleParts.push(`Số lượng: ${displayedOrders.length}`);

    exportToExcel({
        filename: 'quan-ly-don-hang',
        sheetName: 'Đơn Hàng',
        title: 'DANH SÁCH ĐƠN HÀNG - ADMIN COFFEEHOUSE',
        subtitle: subtitleParts.join(' | '),
        headers: [
            'STT',
            'Mã đơn',
            'Khách hàng',
            'SĐT nhận',
            'Loại đơn',
            'Trạng thái đơn',
            'Trạng thái thanh toán',
            'Phương thức thanh toán',
            'Tổng tiền',
            'Phí giao',
            'Địa chỉ giao',
            'Ghi chú',
            'Ngày tạo'
        ],
        rows: displayedOrders.map((order, index) => [
            index + 1,
            `#${order.orderCode || order.id}`,
            order.customerName || order.receiverName || 'Khách lẻ',
            order.receiverPhone || order.customerPhone || '',
            getOrderTypeLabel(order.orderType),
            getOrderStatusLabel(order.status),
            getPaymentStatusLabel(order.paymentStatus),
            getPaymentMethodLabel(order.paymentMethod),
            order.totalAmount || 0,
            order.shippingFee || 0,
            order.shippingAddress || '',
            order.note || '',
            formatDateVN(normalizeDateString(order.createdAt) || '')
        ])
    });
}

function getOrderStatusLabel(status) {
    const normalizedStatus = normalizeOrderStatus(status);
    return ORDER_STATUS_MAP[normalizedStatus]?.label || normalizedStatus || 'Không xác định';
}

function getPaymentStatusLabel(status) {
    const normalizedStatus = normalizePaymentStatus(status);
    return PAYMENT_STATUS_MAP[normalizedStatus]?.label || normalizedStatus || 'Không xác định';
}

// ========== BADGE HELPERS ==========
function getOrderStatusBadge(status) {
    const normalizedStatus = normalizeOrderStatus(status);
    const info = ORDER_STATUS_MAP[normalizedStatus] || ORDER_STATUS_MAP['PENDING'];
    return `<span class="status-badge ${info.className}">${info.label}</span>`;
}

function getPaymentStatusBadge(status) {
    const normalizedStatus = normalizePaymentStatus(status);
    const info = PAYMENT_STATUS_MAP[normalizedStatus] || PAYMENT_STATUS_MAP['PENDING'];
    return `<span class="payment-badge ${info.className}">${info.label}</span>`;
}

function normalizeOrderStatus(status) {
    if (status === 'AWAITING_PAYMENT') {
        return 'PENDING';
    }

    return String(status || '').trim().toUpperCase();
}

function normalizePaymentStatus(status) {
    if (status === 'AWAITING_PAYMENT') {
        return 'UNPAID';
    }

    return status;
}

function getOrderTypeLabel(orderType) {
    return ORDER_TYPE_MAP[orderType] || orderType || '-';
}

function getPaymentMethodLabel(paymentMethod) {
    return PAYMENT_METHOD_MAP[paymentMethod] || paymentMethod || '-';
}

function canCancelOrder(order) {
    const status = order?.status;
    return status !== 'CANCELLED' && status !== 'COMPLETED';
}

function findOrderById(orderId) {
    return allOrders.find(order => Number(order?.id) === Number(orderId));
}

function setSelectValue(selectId, value, fallback = '') {
    const select = document.getElementById(selectId);
    if (!select) return;

    const hasValue = Array.from(select.options).some(option => option.value === value);
    select.value = hasValue ? value : fallback;
}

// ========== UTILITY FUNCTIONS ==========
function formatCurrency(amount) {
    const numeric = Number(amount) || 0;
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0
    }).format(numeric);
}

function formatDate(dateString) {
    const date = parseApiDate(dateString);
    if (!date) {
        return '-';
    }

    return new Intl.DateTimeFormat('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    }).format(date);
}

function parseApiDate(dateString) {
    if (!dateString) return null;

    const normalized = normalizeDateString(dateString);
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeDateString(dateString) {
    if (!dateString || typeof dateString !== 'string') {
        return dateString;
    }

    return dateString.replace(/(\.\d{3})\d+/, '$1');
}

function escapeHtml(text) {
    if (text === null || text === undefined) return '';

    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

function normalizeSearchText(text) {
    return String(text ?? '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

function buildOrdersEndpoint(status) {
    const normalizedStatus = normalizeOrderStatus(status);
    if (!normalizedStatus) {
        return ORDERS_ENDPOINT;
    }

    const params = new URLSearchParams({ status: normalizedStatus });
    return `${ORDERS_ENDPOINT}?${params.toString()}`;
}

function syncFiltersFromInputs() {
    currentFilters.keyword = document.getElementById('searchInput')?.value?.trim() || '';
    currentFilters.status = document.getElementById('statusFilter')?.value || '';
    currentFilters.dateFrom = document.getElementById('dateFromInput')?.value || '';
    currentFilters.dateTo = document.getElementById('dateToInput')?.value || '';
}

// Expose functions for compatibility
window.handleViewDetails = handleViewDetails;
window.openStatusModal = openStatusModal;
window.handleDeleteOrder = handleDeleteOrder;
window.handleCancelOrder = handleCancelOrder;
