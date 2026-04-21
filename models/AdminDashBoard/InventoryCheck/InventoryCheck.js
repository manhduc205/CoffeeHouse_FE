/**
 * InventoryCheck.js - Frontend Logic for Inventory Check Management
 * Su dung api.js va config.js theo chuan du an
 */

import { fetchWithAuth } from '../../../utils/api.js';

// ========== ENDPOINTS ==========
const CHECKS_ENDPOINT = '/inventory-checks';
const CHECKS_BY_DATE_ENDPOINT = `${CHECKS_ENDPOINT}/by-date`;

// ========== STATE ==========
let allChecks = [];
let currentEditItem = null;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    fetchAndRenderChecks();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    document.getElementById('btnCloseModal')?.addEventListener('click', closeCheckModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeCheckModal);
    document.getElementById('checkForm')?.addEventListener('submit', handleFormSubmit);
    document.getElementById('btnSearch')?.addEventListener('click', handleSearch);
    document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);
    document.getElementById('checkModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'checkModal') closeCheckModal();
    });
}

// ========== FETCH & RENDER CHECKS ==========
async function fetchAndRenderChecks(keyword = '') {
    try {
        const response = await fetchWithAuth(`${CHECKS_BY_DATE_ENDPOINT}?date=${getTodayDateString()}`);
        const checks = response.data || response || [];
        allChecks = applyKeywordFilter(checks, keyword);
        renderTable(allChecks);
        updateTotalCount(allChecks.length);
    } catch (error) {
        console.error('Error fetching checks:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function renderTable(checks) {
    const tbody = document.getElementById('checksTableBody');

    if (!checks || checks.length === 0) {
        showTableEmpty();
        return;
    }

    tbody.innerHTML = checks.map((check, index) => {
        const difference = check.difference || 0;
        let diffClass = 'difference-zero';
        let diffText = '0';

        if (difference > 0) {
            diffClass = 'difference-positive';
            diffText = `+${formatNumber(difference)}`;
        } else if (difference < 0) {
            diffClass = 'difference-negative';
            diffText = formatNumber(difference);
        }

        const status = check.status || 'OK';
        let statusClass = 'status-ok';
        let statusText = 'OK';

        if (status === 'WARNING') {
            statusClass = 'status-warning';
            statusText = 'Cảnh báo';
        } else if (status === 'CRITICAL') {
            statusClass = 'status-critical';
            statusText = 'Nghiêm trọng';
        }

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHtml(check.ingredient || '-')}</td>
                <td>${escapeHtml(check.unit || '-')}</td>
                <td class="text-right">${formatNumber(check.theoryQuantity || 0)}</td>
                <td class="text-right">${check.actualQuantity != null ? formatNumber(check.actualQuantity) : '-'}</td>
                <td class="text-right"><span class="difference-badge ${diffClass}">${diffText}</span></td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>${escapeHtml(check.note || '-')}</td>
                <td>
                    <button class="btn-edit" onclick="openCheckModal(${escapeAttr(JSON.stringify(check))})" title="Kiểm kho">
                        ✏️ Kiểm
                    </button>
                    ${check.id ? `<button class="btn-delete" onclick="handleDeleteCheck(${check.id})" title="Xóa">🗑️ Xóa</button>` : ''}
                </td>
            </tr>
        `;
    }).join('');
}

function showTableEmpty() {
    document.getElementById('checksTableBody').innerHTML = `
        <tr id="emptyState">
            <td colspan="9" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có dữ liệu kiểm kho!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    const el = document.getElementById('totalChecks');
    if (el) el.textContent = count;
}

// ========== MODAL MANAGEMENT ==========
function openCheckModal(checkData) {
    currentEditItem = checkData;
    const modal = document.getElementById('checkModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('checkForm');

    form.reset();
    modalTitle.textContent = 'Kiểm kho: ' + (checkData.ingredient || '');

    // Hien thi thong tin nguyen lieu
    document.getElementById('ingredientName').value = checkData.ingredient || '';
    document.getElementById('ingredientUnit').value = checkData.unit || '';
    document.getElementById('theoryQuantity').value = formatNumber(checkData.theoryQuantity || 0);
    document.getElementById('actualQuantity').value = checkData.actualQuantity || '';
    document.getElementById('checkNote').value = checkData.note || '';

    modal.classList.add('active');
}

function closeCheckModal() {
    document.getElementById('checkModal').classList.remove('active');
    document.getElementById('checkForm').reset();
    currentEditItem = null;
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    if (!currentEditItem) {
        alert('Không tìm thấy thông tin nguyên liệu!');
        return;
    }

    const actualQuantity = parseFloat(document.getElementById('actualQuantity').value);
    const note = document.getElementById('checkNote').value.trim();

    if (isNaN(actualQuantity) || actualQuantity < 0) {
        alert('Vui lòng nhập số lượng thực tế hợp lệ!');
        return;
    }

    // Payload theo DTO backend: InventoryCheckReq
    const payload = {
        ingredient: currentEditItem.ingredient,
        actualQuantity: actualQuantity,
        note: note || null
    };

    try {
        // Su dung POST neu chua co record, PUT neu da co
        const method = currentEditItem.id ? 'PUT' : 'POST';

        await fetchWithAuth(CHECKS_ENDPOINT, {
            method: method,
            body: JSON.stringify(payload)
        });

        alert('Lưu kiểm kho thành công!');
        closeCheckModal();
        fetchAndRenderChecks();
    } catch (error) {
        console.error('Error submitting form:', error);
        alert('Có lỗi xảy ra: ' + (error.message || 'Vui lòng thử lại!'));
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteCheck(checkId) {
    if (!confirm('Bạn có chắc chắn muốn xóa bản kiểm kho này không?')) return;

    try {
        await fetchWithAuth(`${CHECKS_ENDPOINT}/${checkId}`, {
            method: 'DELETE'
        });

        alert('Xóa kiểm kho thành công!');
        fetchAndRenderChecks();
    } catch (error) {
        console.error('Error deleting check:', error);
        alert('Có lỗi xảy ra khi xóa: ' + (error.message || 'Vui lòng thử lại!'));
    }
}

// ========== SEARCH ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderChecks(keyword);
}

function applyKeywordFilter(checks, keyword) {
    const normalizedKeyword = (keyword || '').trim().toLowerCase();
    if (!normalizedKeyword) return checks || [];

    return (checks || []).filter((check) => {
        const ingredientText = String(check?.ingredient || '').toLowerCase();
        return ingredientText.includes(normalizedKeyword);
    });
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    if (allChecks.length === 0) {
        alert('Không có dữ liệu để xuất!');
        return;
    }

    const headers = ['STT', 'Nguyên liệu', 'Đơn vị', 'SL Lý thuyết', 'SL Thực tế', 'Chênh lệch', 'Trạng thái', 'Ghi chú'];
    const rows = allChecks.map((check, index) => [
        index + 1,
        check.ingredient || '',
        check.unit || '',
        check.theoryQuantity || 0,
        check.actualQuantity || '',
        check.difference || 0,
        check.status || 'OK',
        check.note || ''
    ]);

    const csvContent = [headers, ...rows]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    const exportDate = new Date().toISOString().split('T')[0];
    link.download = `kiem-kho-${exportDate}.csv`;
    link.click();
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    document.getElementById('sidebar')?.classList.toggle('collapsed');
}

// ========== UTILITY FUNCTIONS ==========
function escapeHtml(text) {
    if (text == null) return '';
    if (typeof text !== 'string') return String(text);
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function escapeAttr(text) {
    if (text == null) return '';
    return text.replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

function formatNumber(num) {
    if (num == null) return '0';
    return new Intl.NumberFormat('vi-VN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(num);
}

function getTodayDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// ========== EXPOSE FUNCTIONS FOR ONCLICK ==========
window.openCheckModal = openCheckModal;
window.handleDeleteCheck = handleDeleteCheck;
