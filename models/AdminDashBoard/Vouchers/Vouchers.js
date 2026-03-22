/**
 * Vouchers.js - Frontend Logic for Vouchers Management
 * Handles CRUD operations, modal management, search, and API integration
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const VOUCHERS_ENDPOINT = `${API_BASE_URL}/vouchers`;

// ========== STATE ==========
let currentMode = 'add';
let currentVoucherId = null;
let allVouchers = [];

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    fetchAndRenderVouchers();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Modal Controls
    document.getElementById('btnAddVoucher')?.addEventListener('click', () => openVoucherModal('add'));
    document.getElementById('btnCloseModal')?.addEventListener('click', closeVoucherModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeVoucherModal);

    // Form Submission
    document.getElementById('voucherForm')?.addEventListener('submit', handleFormSubmit);

    // Search
    document.getElementById('btnSearch')?.addEventListener('click', handleSearch);
    document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });

    // Export Excel
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);

    // Sidebar Toggle
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);

    // Close modal when clicking outside
    document.getElementById('voucherModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'voucherModal') {
            closeVoucherModal();
        }
    });
}

// ========== FETCH & RENDER DATA ==========
async function fetchAndRenderVouchers(keyword = '') {
    try {
        let url = VOUCHERS_ENDPOINT;
        if (keyword.trim()) {
            url += `?search=${encodeURIComponent(keyword)}`;
        }

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        allVouchers = await response.json();
        renderTable(allVouchers);
        updateTotalCount(allVouchers.length);
    } catch (error) {
        console.error('Error fetching vouchers:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function renderTable(vouchers) {
    const tbody = document.getElementById('vouchersTableBody');

    if (!vouchers || vouchers.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="10" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có khuyến mãi nào!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = vouchers.map((voucher) => `
        <tr>
            <td><strong>#${escapeHtml(voucher.id || '')}</strong></td>
            <td>${escapeHtml(voucher.name || 'N/A')}</td>
            <td>${formatNumber(voucher.pointCost || 0)}</td>
            <td>${getDiscountTypeBadge(voucher.discountType || 'FIXED')}</td>
            <td><strong>${voucher.discountType === 'PERCENTAGE' ? voucher.discountValue + '%' : formatCurrency(voucher.discountValue || 0)}</strong></td>
            <td>${formatCurrency(voucher.minBillTotal || 0)}</td>
            <td>${voucher.quantity || 0} / ${voucher.usedCount || 0}</td>
            <td>${formatDate(voucher.expiryDate || '')}</td>
            <td>${getStatusBadge(voucher.isActive || false)}</td>
            <td>
                <button class="btn-edit" onclick="openVoucherModal('edit', ${escapeHtml(JSON.stringify(voucher))})" title="Sửa">
                    ✏️ Sửa
                </button>
                <button class="btn-delete" onclick="handleDeleteVoucher(${voucher.id})" title="Xóa">
                    🗑️ Xóa
                </button>
            </td>
        </tr>
    `).join('');
}

function showTableEmpty() {
    const tbody = document.getElementById('vouchersTableBody');
    tbody.innerHTML = `
        <tr id="emptyState">
            <td colspan="10" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có khuyến mãi nào!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalVouchers').textContent = count;
}

// ========== MODAL MANAGEMENT ==========
function openVoucherModal(mode, voucher = null) {
    currentMode = mode;
    const modal = document.getElementById('voucherModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('voucherForm');

    form.reset();

    if (mode === 'add') {
        modalTitle.textContent = 'Thêm khuyến mãi mới';
        document.getElementById('voucherId').value = '';
        document.getElementById('statusActive').checked = true;
        currentVoucherId = null;
    } else if (mode === 'edit' && voucher) {
        modalTitle.textContent = 'Sửa khuyến mãi';
        document.getElementById('voucherId').value = voucher.id || '';
        document.getElementById('voucherName').value = voucher.name || '';
        document.getElementById('pointCost').value = voucher.pointCost || '';
        document.getElementById('discountType').value = voucher.discountType || 'FIXED';
        document.getElementById('discountValue').value = voucher.discountValue || '';
        document.getElementById('minBillTotal').value = voucher.minBillTotal || '';
        document.getElementById('quantity').value = voucher.quantity || '';
        document.getElementById('expiryDate').value = formatDateForInput(voucher.expiryDate || '');
        document.getElementById('statusActive').checked = voucher.isActive || false;
        currentVoucherId = voucher.id;
    }

    modal.classList.add('active');
}

function closeVoucherModal() {
    const modal = document.getElementById('voucherModal');
    modal.classList.remove('active');
    document.getElementById('voucherForm').reset();
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    const voucherId = document.getElementById('voucherId').value;
    const name = document.getElementById('voucherName').value.trim();
    const pointCost = parseFloat(document.getElementById('pointCost').value);
    const discountType = document.getElementById('discountType').value;
    const discountValue = parseFloat(document.getElementById('discountValue').value);
    const minBillTotal = parseFloat(document.getElementById('minBillTotal').value);
    const quantity = parseInt(document.getElementById('quantity').value);
    const expiryDate = document.getElementById('expiryDate').value;
    const isActive = document.getElementById('statusActive').checked;

    if (!name || !pointCost || !discountType || !discountValue || !minBillTotal || !quantity || !expiryDate) {
        alert('Vui lòng điền đầy đủ thông tin!');
        return;
    }

    const payload = {
        name: name,
        pointCost: pointCost,
        discountType: discountType,
        discountValue: discountValue,
        minBillTotal: minBillTotal,
        quantity: quantity,
        expiryDate: expiryDate,
        isActive: isActive
    };

    try {
        let url = VOUCHERS_ENDPOINT;
        let method = 'POST';

        if (currentMode === 'edit' && voucherId) {
            url += `/${voucherId}`;
            method = 'PUT';
        }

        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        alert(currentMode === 'add' ? 'Thêm khuyến mãi thành công!' : 'Cập nhật khuyến mãi thành công!');
        closeVoucherModal();
        fetchAndRenderVouchers();
    } catch (error) {
        console.error('Error submitting form:', error);
        alert('Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteVoucher(voucherId) {
    if (!confirm('Bạn có chắc chắn muốn xóa khuyến mãi này không?')) {
        return;
    }

    try {
        const response = await fetch(`${VOUCHERS_ENDPOINT}/${voucherId}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        alert('Xóa khuyến mãi thành công!');
        fetchAndRenderVouchers();
    } catch (error) {
        console.error('Error deleting voucher:', error);
        alert('Có lỗi xảy ra khi xóa khuyến mãi!');
    }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderVouchers(keyword);
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    alert('Chức năng xuất Excel sẽ được triển khai sớm!');
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('collapsed');
}

// ========== BADGE HELPERS ==========
function getDiscountTypeBadge(type) {
    const typeMap = {
        'FIXED': { label: 'Cố định (VNĐ)', class: 'badge-fixed' },
        'PERCENTAGE': { label: 'Phần trăm (%)', class: 'badge-percentage' }
    };

    const info = typeMap[type] || typeMap['FIXED'];
    return `<span class="badge-discount ${info.class}">${info.label}</span>`;
}

function getStatusBadge(isActive) {
    const statusClass = isActive ? 'status-active' : 'status-inactive';
    const statusLabel = isActive ? 'Hoạt động' : 'Không hoạt động';
    return `<span class="status-badge ${statusClass}">${statusLabel}</span>`;
}

// ========== UTILITY FUNCTIONS ==========
function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND'
    }).format(amount || 0);
}

function formatNumber(num) {
    return new Intl.NumberFormat('vi-VN').format(num || 0);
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

function formatDateForInput(dateString) {
    if (!dateString) return '';
    try {
        const date = new Date(dateString);
        return date.toISOString().slice(0, 16);
    } catch (e) {
        return '';
    }
}

function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
