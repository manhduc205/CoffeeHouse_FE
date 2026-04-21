/**
 * order_list.js
 * Order List page with API integration
 */

import { initMasterLayout, formatCurrency } from '../MasterLayout.js';
import { fetchWithAuth } from '../../../utils/api.js';
import { exportToExcel, formatDateVN } from '../../../utils/excel.js';

// ========== ORDER API SERVICE FUNCTIONS ==========
/**
 * Create a new order
 * @param {Object} orderData - Order data matching CreateOrderReq
 * @returns {Promise}
 */
async function createOrder(orderData) {
    return await fetchWithAuth('/orders', {
        method: 'POST',
        body: JSON.stringify(orderData)
    });
}

/**
 * Create order from cart (POS)
 * @param {Object} cartData - Cart data with items matching CreateOrderFromCartReq
 * @returns {Promise}
 */
async function createOrderFromCart(cartData) {
    return await fetchWithAuth('/orders/from-cart', {
        method: 'POST',
        body: JSON.stringify(cartData)
    });
}

/**
 * Update order
 * @param {number} orderId - Order ID
 * @param {Object} updateData - Update data matching UpdateOrderReq
 * @returns {Promise}
 */
async function updateOrder(orderId, updateData) {
    return await fetchWithAuth(`/orders/${orderId}`, {
        method: 'PUT',
        body: JSON.stringify(updateData)
    });
}

/**
 * Get order by ID
 * @param {number} orderId - Order ID
 * @returns {Promise}
 */
async function getOrderById(orderId) {
    return await fetchWithAuth(`/orders/${orderId}/detail`, {
        method: 'GET'
    });
}

/**
 * Get order by code
 * @param {string} orderCode - Order code
 * @returns {Promise}
 */
async function getOrderByCode(orderCode) {
    return await fetchWithAuth(`/orders/code/${orderCode}`, {
        method: 'GET'
    });
}

/**
 * Get invoice by order code
 * @param {string} orderCode - Order code
 * @returns {Promise}
 */
async function getInvoiceByOrderCode(orderCode) {
    return await fetchWithAuth(`/orders/code/${encodeURIComponent(orderCode)}/invoice`, {
        method: 'GET'
    });
}

/**
 * Get orders by optional status and orderType
 * Note: status can be omitted, orderType can be a single value or an array.
 * @param {string|null} status - Optional order status
 * @param {string|string[]|null} orderType - Optional order type(s)
 * @returns {Promise}
 */
async function getOrdersByStatusAndOrderType(status = null, orderType = null) {
    const params = new URLSearchParams();

    if (status) {
        params.append('status', status);
    }

    if (Array.isArray(orderType)) {
        orderType.forEach(type => {
            if (type) params.append('orderType', type);
        });
    } else if (orderType) {
        params.append('orderType', orderType);
    }

    const query = params.toString();
    const endpoint = query ? `/orders/getOrders?${query}` : '/orders/getOrders';

    return await fetchWithAuth(endpoint, {
        method: 'GET'
    });
}

/**
 * Get orders by user ID
 * @param {number} userId - User ID
 * @returns {Promise}
 */
async function getOrdersByUserId(userId) {
    return await fetchWithAuth(`/orders/user/${userId}`, {
        method: 'GET'
    });
}

/**
 * Delete order (Admin only)
 * @param {number} orderId - Order ID
 * @returns {Promise}
 */
async function deleteOrder(orderId) {
    return await fetchWithAuth(`/orders/${orderId}`, {
        method: 'DELETE'
    });
}

/**
 * Cancel order (Staff/Admin)
 * @param {number} orderId - Order ID
 * @returns {Promise}
 */
async function cancelOrderAPI(orderId) {
    return await fetchWithAuth(`/orders/${orderId}/cancel`, {
        method: 'PUT'
    });
}

/**
 * Update note for a specific order item (Staff/Admin)
 * @param {number} orderId - Order ID
 * @param {number} itemId - Order item ID
 * @param {string} note - New note content
 * @returns {Promise}
 */
async function updateOrderItemNoteAPI(orderId, itemId, note) {
    return await fetchWithAuth(`/orders/${orderId}/items/${itemId}/note`, {
        method: 'PATCH',
        body: JSON.stringify({
            orderItemId: itemId,
            note: note
        })
    });
}

// ========== GLOBAL STATE ==========
let orders = [];
let currentFilter = {
    status: '',
    search: ''
};
let currentOrderDetailId = null;

const ORDER_STATUS_MAP = {
    'PENDING': { text: 'Chờ xác nhận', class: 'status-pending' },
    'PREPARING': { text: 'Đang pha chế', class: 'status-preparing' },
    'READY': { text: 'Pha chế xong', class: 'status-ready' },
    'SHIPPING': { text: 'Đang giao', class: 'status-shipping' },
    'COMPLETED': { text: 'Hoàn thành', class: 'status-completed' },
    'CANCELLED': { text: 'Đã hủy', class: 'status-cancelled' }
};

const PAYMENT_STATUS_MAP = {
    'PAID': { text: 'Đã thanh toán', class: 'payment-paid' },
    'UNPAID': { text: 'Chưa thanh toán', class: 'payment-unpaid' },
    'REFUNDED': { text: 'Đã hoàn tiền', class: 'payment-refunded' }
};

const ORDER_TYPE_MAP = {
    'AT_COUNTER': 'Tại quầy',
    'TAKEAWAY': 'Mang về'
};

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', async function() {
    initMasterLayout('order_list', 'Quản Lý Đơn Hàng');
    await loadOrders();
    setupEventListeners();
});

// ========== LOAD DATA FROM API ==========
async function loadOrders() {
    try {
        showLoading();
        // Do not pass status here, only fetch POS order types to exclude ONLINE orders.
        const response = await getOrdersByStatusAndOrderType(null, ['AT_COUNTER', 'TAKEAWAY']);

        if (response.success && response.data) {
            orders = Array.isArray(response.data) ? response.data : [];
            renderOrders();
        } else {
            console.error('Invalid response format:', response);
            orders = [];
            renderOrders();
        }
    } catch (error) {
        console.error('Error loading orders:', error);
        showError('Không thể tải danh sách đơn hàng');
        orders = [];
        renderOrders();
    } finally {
        hideLoading();
    }
}

// ========== RENDER FUNCTIONS ==========
function renderOrders() {
    const tbody = document.getElementById('order-table-body');
    if (!tbody) return;

    const filteredOrders = getFilteredOrders();

    tbody.innerHTML = '';

    if (filteredOrders.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" style="text-align: center; padding: 40px; color: #999;">
                    Không có đơn hàng nào
                </td>
            </tr>
        `;
        return;
    }

    filteredOrders.forEach(order => {
        const row = createOrderRow(order);
        tbody.appendChild(row);
    });
}

function getFilteredOrders() {
    let filteredOrders = [...orders];

    if (currentFilter.status) {
        filteredOrders = filteredOrders.filter(order => order.status === currentFilter.status);
    }

    if (currentFilter.search) {
        const searchLower = currentFilter.search.toLowerCase();
        filteredOrders = filteredOrders.filter(order =>
            (order.orderCode && order.orderCode.toLowerCase().includes(searchLower)) ||
            (order.customerPhone && order.customerPhone.includes(searchLower))
        );
    }

    return filteredOrders;
}

function createOrderRow(order) {
    const tr = document.createElement('tr');

    const statusInfo = ORDER_STATUS_MAP[order.status] || ORDER_STATUS_MAP['PENDING'];
    const paymentInfo = PAYMENT_STATUS_MAP[order.paymentStatus] || PAYMENT_STATUS_MAP['UNPAID'];

    // Order type
    const orderTypeClass = order.orderType === 'AT_COUNTER' ? 'badge-counter' : 'badge-takeaway';
    const orderTypeText = ORDER_TYPE_MAP[order.orderType] || 'Mang về';

    tr.innerHTML = `
        <td>
            <span style="font-weight: 700; color: #064528;">
                #${order.orderCode || order.id}
            </span>
        </td>
        <td>
            <div class="customer-info">
                <span class="customer-name">${order.customerName || 'Khách lẻ'}</span>
                <span class="customer-phone">${order.customerPhone || ''}</span>
            </div>
        </td>
        <td>
            <span class="order-type-badge ${orderTypeClass}">
                ${orderTypeText}
            </span>
        </td>
        <td>
            ${order.orderType === 'AT_COUNTER' && order.tableNumber ?
                `<span style="font-weight: 600; color: #064528;">Bàn ${order.tableNumber}</span>` :
                '<span style="color: #999; font-size: 0.85rem;">--</span>'}
        </td>
        <td>
            <span class="total-amount">${formatCurrency(order.totalAmount || 0)}</span>
        </td>
        <td>
            <span class="payment-badge ${paymentInfo.class}">${paymentInfo.text}</span>
        </td>
        <td class="note-cell">
            <div class="note-text">
                ${order.note ? order.note : '<span style="color:#ccc;">Không có ghi chú</span>'}
            </div>
        </td>
        <td>
            <span class="status-badge ${statusInfo.class}">${statusInfo.text}</span>
        </td>
        <td>
            <div class="action-btns">
                <button class="action-btn" style="background: #e3f2fd; color: #1976d2;" onclick="window.openOrderDetail(${order.id})">
                    Xem
                </button>
                ${order.status === 'PENDING' ? `
                    <button class="action-btn btn-edit" onclick="window.openEditOrderModal(${order.id})">
                        Sửa
                    </button>
                    <button class="action-btn btn-cancel" onclick="window.openCancelModal(${order.id})">
                        Hủy
                    </button>
                ` : ''}
                ${order.status === 'PENDING' || order.status === 'COMPLETED' ? `
                    <button class="action-btn btn-print" onclick="window.printOrder(${order.id})">
                        In
                    </button>
                ` : ''}
                ${order.status === 'READY' ? `
                    <button class="action-btn btn-complete" onclick="window.updateOrderStatus(${order.id}, 'COMPLETED')">
                        Hoàn thành
                    </button>
                ` : ''}
            </div>
        </td>
    `;

    return tr;
}

// ========== FILTER & SEARCH ==========
function filterByStatus(status, event) {
    if (event) event.preventDefault();

    currentFilter.status = status;

    // Update active button
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    if (event) {
        event.target.classList.add('active');
    }

    renderOrders();
}

function searchOrders(event) {
    event.preventDefault();
    const searchInput = document.getElementById('search-input');
    currentFilter.search = searchInput.value.trim();
    renderOrders();
}

// ========== ORDER DETAIL MODAL ==========
async function openOrderDetail(orderId) {
    try {
        showLoading();
        const response = await getOrderById(orderId);

        if (!response.success || !response.data) {
            throw new Error(response.message || 'Không thể tải thông tin đơn hàng');
        }

        const order = response.data;
        currentOrderDetailId = orderId;

        const modal = document.getElementById('orderDetailModal');
        const content = document.getElementById('orderDetailContent');

        let html = `
            <table class="items-table">
                <thead>
                    <tr>
  <th>Sản phẩm</th>
                        <th>Size</th>
                        <th>SL</th>
                        <th>Giá</th>
                        <th>Thành tiền</th>
                        <th>Thao tác</th>
                    </tr>
                </thead>
                <tbody>
        `;

        let total = 0;
        const items = order.items || order.orderItems || [];

        items.forEach(item => {
            const subtotal = (item.priceAtPurchase || item.price || 0) * (item.quantity || 0);
            total += subtotal;
            const orderItemId = Number(item.id ?? item.orderItemId ?? 0);
            const encodedItemNote = encodeURIComponent(item.note || '');

            const noteDisplay = item.note ?
                `<div style="font-size:0.85rem;color:#666;margin-top:5px;">Ghi chú: ${escapeHtml(item.note)}</div>` : '';

            const editItemNoteBtn = orderItemId > 0
                ? `<button class="action-btn" onclick="window.openEditItemNoteModal(${orderItemId}, '${encodedItemNote}')">Sửa</button>`
                : '<button class="action-btn" disabled style="opacity:0.5;cursor:not-allowed;">Sửa</button>';

            html += `
                <tr>
                    <td>
                        <div style="display:flex;align-items:center;gap:10px;">
                            <img src="${item.productImage || 'https://via.placeholder.com/50'}" class="item-image" onerror="this.src='https://via.placeholder.com/50'">
                            <div>
                                <div>${item.productName || 'Sản phẩm'}</div>
                                ${noteDisplay}
                            </div>
                        </div>
                    </td>
                    <td>${item.sizeName || item.size || '-'}</td>
                    <td>${item.quantity || 0}</td>
                    <td>${formatCurrency(item.priceAtPurchase || item.price || 0)}</td>
                    <td><strong>${formatCurrency(subtotal)}</strong></td>
                    <td>
                        ${editItemNoteBtn}
                    </td>
                </tr>
            `;
        });

        html += `
                </tbody>
                <tfoot>
                    <tr>
                        <td colspan="4" style="text-align:right;font-weight:bold;">Tổng cộng:</td>
                        <td colspan="2" style="font-weight:bold;color:#064528;font-size:1.2rem;">${formatCurrency(total)}</td>
                    </tr>
                </tfoot>
            </table>
        `;

        content.innerHTML = html;
        modal.style.display = 'flex';
    } catch (error) {
        console.error('Error loading order detail:', error);
        showError(error.message || 'Không thể tải chi tiết đơn hàng');
    } finally {
        hideLoading();
    }
}

function closeOrderDetailModal() {
    document.getElementById('orderDetailModal').style.display = 'none';
}

// ========== EDIT ORDER MODAL ==========
function openEditOrderModal(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    document.getElementById('edit-order-id').value = orderId;
    document.getElementById('edit-order-type').value = order.orderType || 'AT_COUNTER';
    document.getElementById('edit-note').value = order.note || '';

    const tableSelect = document.getElementById('edit-table-number');
    if (tableSelect) {
        // Tự động generate nếu option chưa có (trừ option mặc định)
        if (tableSelect.options.length <= 1) {
            for (let i = 1; i <= 20; i++) {
                const opt = document.createElement('option');
                opt.value = i;
                opt.textContent = `Bàn ${i}`;
                tableSelect.appendChild(opt);
            }
        }
        tableSelect.value = order.tableNumber || '';
    }

    toggleEditTableGroup(order.orderType || 'AT_COUNTER');
    document.getElementById('editOrderModal').style.display = 'flex';
}

function closeEditOrderModal() {
    document.getElementById('editOrderModal').style.display = 'none';
}

function toggleEditTableGroup(orderType) {
    const group = document.getElementById('edit-table-group');
    const tableSelect = document.getElementById('edit-table-number');

    if (!group) return;

    if (orderType === 'AT_COUNTER') {
        group.style.display = 'block';
    } else {
        group.style.display = 'none';
        if (tableSelect) tableSelect.value = '';
    }
}

async function updateOrderDetails(event) {
    event.preventDefault();

    const orderId = parseInt(document.getElementById('edit-order-id').value);
    const orderType = document.getElementById('edit-order-type').value;
    const tableNumber = document.getElementById('edit-table-number').value;
    const note = document.getElementById('edit-note').value;

    try {
        showLoading();

        const updateData = {
            orderType: orderType,
            note: note
        };

        if (orderType === 'AT_COUNTER' && tableNumber) {
            updateData.tableNumber = tableNumber;
        }

        const response = await updateOrder(orderId, updateData);

        if (response.success) {
            showSuccess('Cập nhật đơn hàng thành công!');
            closeEditOrderModal();
            await loadOrders();
        } else {
            throw new Error(response.message || 'Cập nhật thất bại');
        }
    } catch (error) {
        console.error('Error updating order:', error);
        showError(error.message || 'Không thể cập nhật đơn hàng');
    } finally {
        hideLoading();
    }
}

// ========== CANCEL ORDER MODAL ==========
function openCancelModal(orderId) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    document.getElementById('cancel-order-id').value = orderId;
    document.getElementById('cancel-order-code').textContent = '#' + (order.orderCode || order.id);

    const refundWarning = document.getElementById('refund-warning');
    if (order.paymentStatus === 'PAID') {
        refundWarning.style.display = 'block';
    } else {
        refundWarning.style.display = 'none';
    }

    document.getElementById('cancelOrderModal').style.display = 'flex';
}

function closeCancelModal() {
    document.getElementById('cancelOrderModal').style.display = 'none';
}

async function cancelOrderFunc(event) {
    event.preventDefault();

    const orderId = parseInt(document.getElementById('cancel-order-id').value);

    try {
        showLoading();
        const response = await cancelOrderAPI(orderId);

        if (response.success) {
            showSuccess('Đã hủy đơn hàng thành công');
            closeCancelModal();
            await loadOrders();
        } else {
            throw new Error(response.message || 'Hủy đơn thất bại');
        }
    } catch (error) {
        console.error('Error cancelling order:', error);
        showError(error.message || 'Không thể hủy đơn hàng');
    } finally {
        hideLoading();
    }
}

// ========== UPDATE STATUS ==========
async function updateOrderStatus(orderId, status) {
    if (confirm('Xác nhận đánh dấu đơn hàng hoàn thành?')) {
        try {
            showLoading();
            const response = await updateOrder(orderId, { status: status });

            if (response.success) {
                showSuccess('Cập nhật trạng thái thành công!');
                await loadOrders();
            } else {
                throw new Error(response.message || 'Cập nhật thất bại');
            }
        } catch (error) {
            console.error('Error updating status:', error);
            showError(error.message || 'Không thể cập nhật trạng thái');
        } finally {
            hideLoading();
        }
    }
}

// ========== EDIT ITEM NOTE ==========
function openEditItemNoteModal(itemId, encodedNote = '') {
    const normalizedItemId = Number.parseInt(itemId, 10);
    if (!Number.isFinite(normalizedItemId) || normalizedItemId <= 0) {
        showError('Không xác định được món cần sửa ghi chú');
        return;
    }

    let currentNote = '';
    try {
        currentNote = decodeURIComponent(encodedNote || '');
    } catch (error) {
        currentNote = '';
    }

    document.getElementById('edit-item-id').value = normalizedItemId;
    document.getElementById('edit-item-note').value = currentNote;
    document.getElementById('editItemNoteModal').style.display = 'flex';
}

function closeEditItemNoteModal() {
    document.getElementById('editItemNoteModal').style.display = 'none';
}

async function submitEditItemNote(event) {
    event.preventDefault();

    const itemId = Number.parseInt(document.getElementById('edit-item-id').value, 10);
    const newNote = document.getElementById('edit-item-note').value;

    if (!currentOrderDetailId) {
        showError('Không xác định được đơn hàng hiện tại');
        return;
    }

    if (!Number.isFinite(itemId) || itemId <= 0) {
        showError('Không xác định được món cần sửa ghi chú');
        return;
    }

    try {
        showLoading();

        const response = await updateOrderItemNoteAPI(currentOrderDetailId, itemId, newNote);
        if (response?.success === false) {
            throw new Error(response.message || 'Cập nhật thất bại');
        }

        showSuccess(response?.message || 'Cập nhật ghi chú thành công!');
        closeEditItemNoteModal();

        // Refresh the order details
        await openOrderDetail(currentOrderDetailId);
    } catch (error) {
        console.error('Error updating item note:', error);
        showError(error.message || 'Không thể cập nhật ghi chú');
    } finally {
        hideLoading();
    }
}

// ========== INVOICE ==========
function printOrder(orderId) {
    showInvoice(orderId);
}

async function showInvoice(orderId) {
    try {
        showLoading();

        const order = orders.find(o => Number(o?.id) === Number(orderId));
        const orderCode = String(order?.orderCode || '').trim();

        if (!orderCode) {
            throw new Error('Không tìm thấy mã đơn để in hóa đơn');
        }

        const response = await getInvoiceByOrderCode(orderCode);

        if (!response.success || !response.data) {
            throw new Error('Không thể tải thông tin đơn hàng');
        }

        const invoiceData = response.data;
        const html = generateInvoiceHTML(invoiceData);
        document.getElementById('invoiceBody').innerHTML = html;
        document.getElementById('invoiceModal').style.display = 'flex';
    } catch (error) {
        console.error('Error loading invoice:', error);
        showError('Không thể tạo hóa đơn');
    } finally {
        hideLoading();
    }
}

function generateInvoiceHTML(invoice) {
    const orderTypeRaw = String(invoice?.orderType || '').toUpperCase();
    const orderType = orderTypeRaw === 'AT_COUNTER'
        ? 'TẠI QUẦY'
        : (orderTypeRaw === 'TAKEAWAY' ? 'MANG VỀ / TAKE AWAY' : (orderTypeRaw || 'MANG VỀ / TAKE AWAY'));

    const tableInfo = invoice?.tableNumber
        ? `BÀN SỐ: ${invoice.tableNumber}`
        : orderType;

    const items = Array.isArray(invoice?.items) ? invoice.items : [];

    let subtotal = Number(invoice?.subtotal ?? 0);
    if (!Number.isFinite(subtotal) || subtotal <= 0) {
        subtotal = items.reduce((sum, item) => {
            const quantity = Number(item?.quantity || 0);
            const unitPrice = Number(item?.unitPrice ?? item?.priceAtPurchase ?? item?.price ?? 0);
            const lineTotal = Number(item?.lineTotal ?? (quantity * unitPrice));
            return sum + (Number.isFinite(lineTotal) ? lineTotal : 0);
        }, 0);
    }

    const voucherDiscount = Math.max(0, Number(invoice?.voucherDiscount ?? 0) || 0);
    const totalAmount = Number(invoice?.totalAmount ?? (subtotal - voucherDiscount)) || 0;
    const voucherCode = String(invoice?.voucherCode || '').trim();
    const createdAt = formatDateVN(invoice?.createdAt || new Date().toISOString());

    let html = `
        <div class="invoice-header">
            <div class="invoice-shop-name">${escapeHtml(invoice?.storeName || 'COFFEE HOUSE')}</div>
            <div class="invoice-title">HÓA ĐƠN</div>
            <div class="invoice-info">Mã đơn: ${escapeHtml(invoice?.orderCode || '')}</div>
            <div class="invoice-info">Ngày: ${escapeHtml(createdAt)}</div>
            <div class="invoice-info">Thanh toán: ${escapeHtml(String(invoice?.paymentStatus || '').toUpperCase())}</div>
            <div class="invoice-table-pos">${escapeHtml(tableInfo)}</div>
        </div>

        <div class="invoice-items">
    `;

    items.forEach(item => {
        const quantity = Number(item?.quantity || 0);
        const unitPrice = Number(item?.unitPrice ?? item?.priceAtPurchase ?? item?.price ?? 0);
        const lineTotal = Number(item?.lineTotal ?? (quantity * unitPrice));
        const note = String(item?.note || '').trim();

        html += `
            <div class="invoice-item">
                <div class="invoice-item-name">${escapeHtml(item?.productName || 'Sản phẩm')} (${escapeHtml(item?.sizeName || item?.size || '-')})</div>
                <div class="invoice-item-detail">
                    <span>${quantity} x ${formatCurrency(unitPrice)}</span>
                    <strong>${formatCurrency(lineTotal)}</strong>
                </div>
        `;

        if (note) {
            html += `<div class="invoice-item-note">Ghi chú: ${escapeHtml(note)}</div>`;
        }

        html += `</div>`;
    });

    html += `
        </div>

        <div class="invoice-summary">
            <div class="invoice-row">
                <span>Tổng tiền hàng:</span>
                <span>${formatCurrency(subtotal)}</span>
            </div>
            <div class="invoice-row">
                <span>Voucher:</span>
                <span>${escapeHtml(voucherCode || 'Không áp dụng')}</span>
            </div>
            <div class="invoice-row">
                <span>Giảm voucher:</span>
                <span style="color:#2e7d32;">-${formatCurrency(voucherDiscount)}</span>
            </div>
            <div class="invoice-row total">
                <span>TỔNG THANH TOÁN:</span>
                <span>${formatCurrency(totalAmount)}</span>
            </div>
        </div>

        <div class="invoice-footer">
            Cảm ơn quý khách - Hẹn gặp lại!
        </div>
    `;

    return html;
}

function closeInvoice() {
    document.getElementById('invoiceModal').style.display = 'none';
}

// ========== EXPORT EXCEL ==========
function exportExcel() {
    const exportOrders = getFilteredOrders();

    if (!exportOrders.length) {
        alert('Không có dữ liệu đơn hàng để xuất Excel!');
        return;
    }

    const filterSummary = [];
    if (currentFilter.status) {
        filterSummary.push(`Trạng thái: ${ORDER_STATUS_MAP[currentFilter.status]?.text || currentFilter.status}`);
    }
    if (currentFilter.search) {
        filterSummary.push(`Từ khóa: ${currentFilter.search}`);
    }
    filterSummary.push(`Số lượng: ${exportOrders.length}`);

    exportToExcel({
        filename: 'danh-sach-don-hang-nhan-vien',
        sheetName: 'Đơn Hàng',
        title: 'DANH SÁCH ĐƠN HÀNG - NHÂN VIÊN',
        subtitle: filterSummary.join(' | '),
        headers: [
            'STT',
            'Mã đơn',
            'Khách hàng',
            'SĐT',
            'Loại đơn',
            'Số bàn',
            'Tổng tiền',
            'Thanh toán',
            'Trạng thái',
            'Ghi chú',
            'Thời gian tạo'
        ],
        rows: exportOrders.map((order, idx) => {
            const orderTypeText = ORDER_TYPE_MAP[order.orderType] || order.orderType || '-';
            const tableText = order.orderType === 'AT_COUNTER' && order.tableNumber ? `Bàn ${order.tableNumber}` : '--';

            return [
                idx + 1,
                `#${order.orderCode || order.id || ''}`,
                order.customerName || 'Khách lẻ',
                order.customerPhone || '',
                orderTypeText,
                tableText,
                order.totalAmount || 0,
                PAYMENT_STATUS_MAP[order.paymentStatus]?.text || order.paymentStatus || 'Chưa thanh toán',
                ORDER_STATUS_MAP[order.status]?.text || order.status || 'Chờ xác nhận',
                order.note || '',
                formatDateVN(order.createdAt || '')
            ];
        })
    });
}

// ========== LOADING & ERROR HANDLING ==========
function showLoading() {
    // Simple loading implementation
    console.log('Loading...');
}

function hideLoading() {
    console.log('Loading complete');
}

function showError(message) {
    alert('Lỗi: ' + message);
}

function showSuccess(message) {
    alert(message);
}

function escapeHtml(value) {
    if (value === null || value === undefined) {
        return '';
    }

    const div = document.createElement('div');
    div.textContent = String(value);
    return div.innerHTML;
}

// ========== EVENT LISTENERS ==========
function setupEventListeners() {
    // Close modal when clicking outside
    window.onclick = function(event) {
        const modals = document.querySelectorAll('.modal, .invoice-modal');
        modals.forEach(modal => {
            if (event.target === modal) {
                modal.style.display = 'none';
            }
        });
    };
}

// ========== EXPOSE FUNCTIONS TO GLOBAL SCOPE ==========
window.filterByStatus = filterByStatus;
window.searchOrders = searchOrders;
window.openOrderDetail = openOrderDetail;
window.closeOrderDetailModal = closeOrderDetailModal;
window.openEditOrderModal = openEditOrderModal;
window.closeEditOrderModal = closeEditOrderModal;
window.toggleEditTableGroup = toggleEditTableGroup;
window.updateOrderDetails = updateOrderDetails;
window.openCancelModal = openCancelModal;
window.closeCancelModal = closeCancelModal;
window.cancelOrder = cancelOrderFunc;
window.updateOrderStatus = updateOrderStatus;
window.openEditItemNoteModal = openEditItemNoteModal;
window.closeEditItemNoteModal = closeEditItemNoteModal;
window.submitEditItemNote = submitEditItemNote;
window.printOrder = printOrder;
window.showInvoice = showInvoice;
window.closeInvoice = closeInvoice;
window.exportExcel = exportExcel;
