/**
 * Vouchers.js - Frontend Logic for Vouchers Management
 * Handles CRUD operations, modal management, search, and API integration
 */
import { exportToExcel, formatDateVN } from '../../../utils/excel.js';

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080';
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

    // Discount Type Change - Enable/Disable Max Discount Value
    document.getElementById('discountType')?.addEventListener('change', handleDiscountTypeChange);

    // Discount Value Input - Validate percentage
    document.getElementById('discountValue')?.addEventListener('input', handleDiscountValueInput);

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
        const response = await fetch(VOUCHERS_ENDPOINT);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const data = await response.json();
        allVouchers = extractListData(data);
        const filteredVouchers = filterVouchersByKeyword(allVouchers, keyword);

        renderTable(filteredVouchers);
        updateTotalCount(filteredVouchers.length);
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
            <td><strong>${['PERCENT', 'PERCENTAGE'].includes(voucher.discountType) ? voucher.discountValue + '%' : formatCurrency(voucher.discountValue || 0)}</strong></td>
            <td>${formatCurrency(voucher.minBillTotal || 0)}</td>
            <td>${voucher.quantity || 0} / ${voucher.usedCount || 0}</td>
            <td>${formatVoucherPeriod(voucher.startDate, voucher.endDate)}</td>
            <td>${getStatusBadge(voucher.isActive || false)}</td>
            <td>
                <button class="btn-edit" onclick='openVoucherModal("edit", ${escapeJson(voucher)})' title="Sửa">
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
        document.getElementById('discountType').value = 'FIXED';
        currentVoucherId = null;

        // Default: disable maxDiscountValue until discount type is selected
        document.getElementById('maxDiscountValue').disabled = true;
        document.getElementById('discountValue').setAttribute('max', '');
    } else if (mode === 'edit' && voucher) {
        modalTitle.textContent = 'Sửa khuyến mãi';
        document.getElementById('voucherId').value = voucher.id || '';
        document.getElementById('voucherName').value = voucher.name || '';
        document.getElementById('pointCost').value = voucher.pointCost || '';
        document.getElementById('discountType').value = voucher.discountType === 'PERCENTAGE' ? 'PERCENT' : (voucher.discountType || 'FIXED');
        document.getElementById('discountValue').value = voucher.discountValue || '';
        document.getElementById('maxDiscountValue').value = voucher.maxDiscountValue || '';
        document.getElementById('minBillTotal').value = voucher.minBillTotal || '';
        document.getElementById('quantity').value = voucher.quantity || '';
        document.getElementById('startDate').value = formatDateForInput(voucher.startDate || '');
        document.getElementById('endDate').value = formatDateForInput(voucher.endDate || '');
        document.getElementById('statusActive').checked = voucher.isActive || false;
        currentVoucherId = voucher.id;

        // Set max discount value state based on discount type
        handleDiscountTypeChange();
    }

    modal.classList.add('active');
}

function closeVoucherModal() {
    const modal = document.getElementById('voucherModal');
    modal.classList.remove('active');
    document.getElementById('voucherForm').reset();
}

// ========== DISCOUNT TYPE & VALUE HANDLERS ==========
function handleDiscountTypeChange() {
    const discountType = document.getElementById('discountType').value;
    const maxDiscountValueInput = document.getElementById('maxDiscountValue');
    const discountValueInput = document.getElementById('discountValue');

    if (discountType === 'PERCENT') {
        // Enable max discount value for percentage
        maxDiscountValueInput.disabled = false;
        maxDiscountValueInput.required = true;
        maxDiscountValueInput.placeholder = 'Bắt buộc cho voucher phần trăm';

        // Set max value for percentage
        discountValueInput.setAttribute('max', '100');
        discountValueInput.setAttribute('step', '0.01');
        discountValueInput.placeholder = 'Nhập phần trăm giảm (0-100)';
    } else {
        // Disable max discount value for fixed amount
        maxDiscountValueInput.disabled = true;
        maxDiscountValueInput.required = false;
        maxDiscountValueInput.value = '';
        maxDiscountValueInput.placeholder = 'Không áp dụng cho voucher cố định';

        // Remove max value for fixed amount
        discountValueInput.removeAttribute('max');
        discountValueInput.setAttribute('step', '1000');
        discountValueInput.placeholder = 'Nhập số tiền giảm (VNĐ)';
    }
}

function handleDiscountValueInput() {
    const discountType = document.getElementById('discountType').value;
    const discountValueInput = document.getElementById('discountValue');
    const value = parseFloat(discountValueInput.value);

    if (discountType === 'PERCENT' && value > 100) {
        discountValueInput.value = 100;
        showValidationMessage(discountValueInput, 'Phần trăm giảm không được vượt quá 100%');
    } else if (value < 0) {
        discountValueInput.value = 0;
        showValidationMessage(discountValueInput, 'Giá trị giảm không được âm');
    }
}

function showValidationMessage(inputElement, message) {
    // Remove existing error message if any
    const existingError = inputElement.parentElement.querySelector('.validation-error');
    if (existingError) {
        existingError.remove();
    }

    // Create and show error message
    const errorDiv = document.createElement('div');
    errorDiv.className = 'validation-error';
    errorDiv.textContent = message;
    errorDiv.style.color = '#f56565';
    errorDiv.style.fontSize = '12px';
    errorDiv.style.marginTop = '4px';
    errorDiv.style.fontWeight = '500';

    inputElement.parentElement.appendChild(errorDiv);

    // Remove error message after 3 seconds
    setTimeout(() => {
        errorDiv.remove();
    }, 3000);
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    const voucherId = document.getElementById('voucherId').value;
    const name = document.getElementById('voucherName').value.trim();
    const pointCost = parseInt(document.getElementById('pointCost').value, 10);
    const discountType = document.getElementById('discountType').value;
    const discountValue = parseFloat(document.getElementById('discountValue').value);
    const maxDiscountValueRaw = document.getElementById('maxDiscountValue').value;
    const minBillTotal = parseFloat(document.getElementById('minBillTotal').value);
    const quantity = parseInt(document.getElementById('quantity').value, 10);
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    const isActive = document.getElementById('statusActive').checked;
    const maxDiscountValue = maxDiscountValueRaw === '' ? null : parseFloat(maxDiscountValueRaw);

    // Basic validation
    if (!name || Number.isNaN(pointCost) || !discountType || Number.isNaN(discountValue) || Number.isNaN(minBillTotal) || Number.isNaN(quantity) || !startDate || !endDate) {
        alert('Vui lòng điền đầy đủ thông tin!');
        return;
    }

    // Validate discount type specific rules
    if (discountType === 'PERCENT') {
        // Percentage must be between 0 and 100
        if (discountValue < 0 || discountValue > 100) {
            alert('Phần trăm giảm phải trong khoảng 0-100%!');
            return;
        }

        // Max discount value required for percentage
        if (maxDiscountValue === null || maxDiscountValue <= 0) {
            alert('Voucher phần trăm cần nhập mức giảm tối đa hợp lệ!');
            return;
        }
    } else {
        // Fixed amount must be positive
        if (discountValue <= 0) {
            alert('Số tiền giảm phải lớn hơn 0!');
            return;
        }
    }

    // Validate point cost
    if (pointCost < 0) {
        alert('Điểm đổi không được âm!');
        return;
    }

    // Validate min bill total
    if (minBillTotal < 0) {
        alert('Đơn tối thiểu không được âm!');
        return;
    }

    // Validate quantity
    if (quantity <= 0) {
        alert('Số lượng phải lớn hơn 0!');
        return;
    }

    // Validate date range
    if (new Date(startDate) > new Date(endDate)) {
        alert('Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc!');
        return;
    }

    const payload = {
        name: name,
        pointCost: pointCost,
        discountType: discountType,
        discountValue: discountValue,
        maxDiscountValue: maxDiscountValue,
        minBillTotal: minBillTotal,
        quantity: quantity,
        startDate: formatDateTimePayload(startDate),
        endDate: formatDateTimePayload(endDate),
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

        if (!response.ok) {
            const errorData = await response.json().catch(() => null);
            const errorMessage = errorData?.message || `HTTP error! status: ${response.status}`;
            throw new Error(errorMessage);
        }

        alert(currentMode === 'add' ? 'Thêm khuyến mãi thành công!' : 'Cập nhật khuyến mãi thành công!');
        closeVoucherModal();
        fetchAndRenderVouchers();
    } catch (error) {
        console.error('Error submitting form:', error);
        alert(`Có lỗi xảy ra: ${error.message}`);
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
    if (!allVouchers || allVouchers.length === 0) {
        alert('Không có dữ liệu để xuất!');
        return;
    }

    exportToExcel({
        filename: 'quan-ly-khuyen-mai',
        sheetName: 'Khuyến Mãi',
        title: 'DANH SÁCH KHUYẾN MÃI – COFFEEHOUSE',
        headers: ['STT', 'Mã Voucher', 'Tên Voucher', 'Điểm Đổi', 'Loại Giảm', 'Giá Trị', 'Đơn Tối Thiểu', 'Số Lượng', 'Đã Dùng', 'Ngày Bắt Đầu', 'Ngày Kết Thúc', 'Trạng Thái'],
        rows: allVouchers.map((v, idx) => [
            idx + 1,
            `#${v.id}`,
            v.name || '-',
            v.pointCost || 0,
            v.discountType === 'FIXED' ? 'Cố định (VNĐ)' : 'Phần trăm (%)',
            v.discountType === 'FIXED' ? (v.discountValue || 0) : `${v.discountValue}%`,
            v.minBillTotal || 0,
            v.quantity || 0,
            v.usedCount || 0,
            formatDateVN(v.startDate),
            formatDateVN(v.endDate),
            v.isActive ? 'Kích hoạt' : 'Không kích hoạt'
        ])
    });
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
        'PERCENT': { label: 'Phần trăm (%)', class: 'badge-percentage' },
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

function formatDateTimePayload(dateTimeLocal) {
    if (!dateTimeLocal) return null;
    return `${dateTimeLocal}:00`;
}

function formatVoucherPeriod(startDate, endDate) {
    const start = formatDate(startDate || '');
    const end = formatDate(endDate || '');
    if (start === '-' && end === '-') return '-';
    return `${start} - ${end}`;
}

function extractListData(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.content)) return data.content;
    return [];
}

function filterVouchersByKeyword(vouchers, keyword) {
    const normalized = (keyword || '').trim().toLowerCase();
    if (!normalized) return vouchers;

    return vouchers.filter((voucher) => {
        const name = (voucher.name || '').toLowerCase();
        const type = (voucher.discountType || '').toLowerCase();
        return name.includes(normalized) || type.includes(normalized);
    });
}

function escapeJson(value) {
    return JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026')
        .replace(/'/g, '&#39;');
}

function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Expose functions to window
window.openVoucherModal = openVoucherModal;
window.handleDeleteVoucher = handleDeleteVoucher;
