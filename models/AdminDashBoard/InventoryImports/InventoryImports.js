/**
 * InventoryImports.js - Frontend Logic for Inventory Imports Management
 * Sử dụng api.js và config.js theo chuẩn dự án
 */

import { fetchWithAuth } from '../../../utils/api.js';
import { exportToExcel, formatDateVN } from '../../../utils/excel.js';
import { showNotification } from '../../../utils/notification.js';

// ========== ENDPOINTS ==========
const IMPORTS_ENDPOINT = '/inventory-imports';
const INGREDIENTS_ENDPOINT = '/ingredients';

// ========== STATE ==========
let currentMode = 'add';
let currentImportId = null;
let allImports = [];
let ingredients = [];

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadIngredients();
    fetchAndRenderImports();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    document.getElementById('btnAddImport')?.addEventListener('click', () => openImportModal('add'));
    document.getElementById('btnCloseModal')?.addEventListener('click', closeImportModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeImportModal);
    document.getElementById('importForm')?.addEventListener('submit', handleFormSubmit);
    document.getElementById('btnSearch')?.addEventListener('click', handleSearch);
    document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);
    document.getElementById('importModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'importModal') closeImportModal();
    });
    // Tính tổng tiền khi thay đổi số lượng hoặc đơn giá
    document.getElementById('quantity')?.addEventListener('input', calculateAndDisplayTotal);
    document.getElementById('unitPrice')?.addEventListener('input', calculateAndDisplayTotal);
}

// ========== LOAD INGREDIENTS ==========
async function loadIngredients() {
    try {
        const response = await fetchWithAuth(INGREDIENTS_ENDPOINT);
        ingredients = response.data || response || [];
        populateIngredientSelect();
    } catch (error) {
        console.error('Error loading ingredients:', error);
        ingredients = [];
    }
}

function populateIngredientSelect() {
    const select = document.getElementById('ingredientId');
    if (select) {
        select.innerHTML = '<option value="">-- Chọn nguyên liệu --</option>' +
            ingredients.map(i => `<option value="${i.id}">${escapeHtml(i.name)} (${escapeHtml(i.unit || '')})</option>`).join('');
    }
}

// ========== CALCULATE TOTAL ==========
function calculateAndDisplayTotal() {
    const total = parseFloat(document.getElementById('unitPrice')?.value) || 0;

    const totalDisplay = document.getElementById('totalCostDisplay');
    if (totalDisplay) {
        totalDisplay.textContent = formatCurrency(total);
    }
}

// ========== FETCH & RENDER IMPORTS ==========
async function fetchAndRenderImports(keyword = '') {
    try {
        let endpoint = IMPORTS_ENDPOINT;
        if (keyword.trim()) {
            endpoint = `${IMPORTS_ENDPOINT}/search?keyword=${encodeURIComponent(keyword)}`;
        }

        const response = await fetchWithAuth(endpoint);
        allImports = response.data || response || [];
        renderTable(allImports);
        updateTotalCount(allImports.length);
    } catch (error) {
        console.error('Error fetching imports:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function renderTable(imports) {
    const tbody = document.getElementById('importsTableBody');

    if (!imports || imports.length === 0) {
        showTableEmpty();
        return;
    }

    tbody.innerHTML = imports.map((imp, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${formatDate(imp.importDate)}</td>
            <td>${escapeHtml(imp.ingredientName || '-')}</td>
            <td>${formatNumber(imp.importQuantity || 0)} ${escapeHtml(imp.ingredientUnit || '')}</td>
            <td class="currency">${formatCurrency(imp.totalCost || 0)}</td>
            <td>${escapeHtml(imp.note || '-')}</td>
            <td>
                <button class="btn-edit" onclick="openImportModal('edit', ${imp.id})" title="Sửa">
                    ✏️ Sửa
                </button>
                <button class="btn-delete" onclick="handleDeleteImport(${imp.id})" title="Xóa">
                    🗑️ Xóa
                </button>
            </td>
        </tr>
    `).join('');
}

function showTableEmpty() {
    document.getElementById('importsTableBody').innerHTML = `
        <tr id="emptyState">
            <td colspan="7" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có phiếu nhập nào!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    const el = document.getElementById('totalImports');
    if (el) el.textContent = count;
}

// ========== MODAL MANAGEMENT ==========
async function openImportModal(mode, importId = null) {
    currentMode = mode;
    const modal = document.getElementById('importModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('importForm');

    form.reset();
    calculateAndDisplayTotal();

    if (mode === 'add') {
        modalTitle.textContent = 'Thêm phiếu nhập mới';
        document.getElementById('importId').value = '';
        currentImportId = null;
    } else if (mode === 'edit' && importId) {
        modalTitle.textContent = 'Sửa phiếu nhập';
        currentImportId = importId;

        try {
            const response = await fetchWithAuth(`${IMPORTS_ENDPOINT}/${importId}`);
            const imp = response.data || response;

            document.getElementById('importId').value = imp.id || '';
            document.getElementById('ingredientId').value = imp.ingredientId || '';
            document.getElementById('quantity').value = imp.importQuantity || '';
            // Người dùng nhập trực tiếp tổng tiền, không tách/nhân theo số lượng
            document.getElementById('unitPrice').value = imp.totalCost || '';
            document.getElementById('importNotes').value = imp.note || '';
            calculateAndDisplayTotal();
        } catch (error) {
            console.error('Error loading import details:', error);
            showNotification(error.data || error.message || 'Không thể tải thông tin phiếu nhập!', error.status || 500, 'Không thể tải thông tin phiếu nhập!');
            return;
        }
    }

    modal.classList.add('active');
}

function closeImportModal() {
    document.getElementById('importModal').classList.remove('active');
    document.getElementById('importForm').reset();
    calculateAndDisplayTotal();
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    const importId = document.getElementById('importId').value;
    const ingredientId = document.getElementById('ingredientId').value;
    const quantity = parseFloat(document.getElementById('quantity').value);
    const unitPrice = parseFloat(document.getElementById('unitPrice').value);
    const note = document.getElementById('importNotes').value.trim();

    // Validation
    if (!ingredientId || !quantity || !unitPrice) {
        showNotification('Vui lòng điền đầy đủ thông tin bắt buộc!', 'error');
        return;
    }

    if (quantity <= 0 || unitPrice <= 0) {
        showNotification('Số lượng và đơn giá phải lớn hơn 0!', 'error');
        return;
    }

    // Tổng tiền lấy trực tiếp theo số tiền người dùng nhập
    const totalCost = Math.round(unitPrice);

    // Payload theo DTO backend: InventoryImportReq
    const payload = {
        ingredientId: parseInt(ingredientId),
        importQuantity: quantity,
        totalCost: totalCost,
        note: note || null
    };

    try {
        let endpoint = IMPORTS_ENDPOINT;
        let method = 'POST';

        if (currentMode === 'edit' && importId) {
            endpoint = `${IMPORTS_ENDPOINT}/${importId}`;
            method = 'PUT';
        }

        const result = await fetchWithAuth(endpoint, {
            method: method,
            body: JSON.stringify(payload)
        });

        showNotification(result, 200, currentMode === 'add' ? 'Thêm phiếu nhập thành công!' : 'Cập nhật phiếu nhập thành công!');
        closeImportModal();
        fetchAndRenderImports();
    } catch (error) {
        console.error('Error submitting form:', error);
        showNotification(error.data || error.message || 'Có lỗi xảy ra. Vui lòng thử lại!', error.status || 500, currentMode === 'add' ? 'Thêm phiếu nhập thất bại!' : 'Cập nhật phiếu nhập thất bại!');
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteImport(importId) {
    if (!confirm('Bạn có chắc chắn muốn xóa phiếu nhập này không?')) return;

    try {
        const result = await fetchWithAuth(`${IMPORTS_ENDPOINT}/${importId}`, {
            method: 'DELETE'
        });

        showNotification(result, 200, 'Xóa phiếu nhập thành công!');
        fetchAndRenderImports();
    } catch (error) {
        console.error('Error deleting import:', error);
        showNotification(error.data || error.message || 'Có lỗi xảy ra khi xóa phiếu nhập!', error.status || 500, 'Xóa phiếu nhập thất bại!');
    }
}

// ========== SEARCH ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderImports(keyword);
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    if (!allImports || allImports.length === 0) {
        showNotification('Không có dữ liệu để xuất!', 'error');
        return;
    }

    exportToExcel({
        filename: 'phieu-nhap-kho',
        sheetName: 'Phiếu Nhập',
        title: 'DANH SÁCH PHIẾU NHẬP KHO – COFFEEHOUSE',
        headers: ['STT', 'Ngày Nhập', 'Nguyên Liệu', 'Số Lượng', 'Đơn Vị', 'Tổng Tiền', 'Ghi Chú'],
        rows: allImports.map((imp, index) => [
            index + 1,
            formatDateVN(imp.importDate),
            imp.ingredientName || '-',
            imp.importQuantity || 0,
            imp.ingredientUnit || '-',
            imp.totalCost || 0,
            imp.note || '-'
        ])
    });
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    document.getElementById('sidebar')?.classList.toggle('collapsed');
}

// ========== UTILITY FUNCTIONS ==========
function escapeHtml(text) {
    if (text == null) return '';
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function formatNumber(num) {
    return new Intl.NumberFormat('vi-VN').format(num || 0);
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0
    }).format(amount || 0);
}

// ========== EXPOSE FUNCTIONS FOR ONCLICK ==========
window.openImportModal = openImportModal;
window.handleDeleteImport = handleDeleteImport;
