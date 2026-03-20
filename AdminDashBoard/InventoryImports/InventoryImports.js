/**
 * InventoryImports.js - Frontend Logic for Inventory Imports Management
 */

const API_BASE_URL = 'http://localhost:8080/api';
const IMPORTS_ENDPOINT = `${API_BASE_URL}/inventory-imports`;
const INGREDIENTS_ENDPOINT = `${API_BASE_URL}/ingredients`;

let currentMode = 'add';
let currentImportId = null;
let allImports = [];
let ingredients = [];

document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadIngredients();
    fetchAndRenderImports();
});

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
    document.getElementById('quantity')?.addEventListener('change', calculateTotal);
    document.getElementById('unitPrice')?.addEventListener('change', calculateTotal);
}

async function loadIngredients() {
    try {
        const response = await fetch(INGREDIENTS_ENDPOINT);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        ingredients = await response.json();
        populateIngredientSelect();
    } catch (error) {
        console.error('Error loading ingredients:', error);
    }
}

function populateIngredientSelect() {
    const select = document.getElementById('ingredientId');
    if (select) {
        select.innerHTML = '<option value="">-- Chọn nguyên liệu --</option>' +
            ingredients.map(i => `<option value="${i.id}">${escapeHtml(i.name)}</option>`).join('');
    }
}

function calculateTotal() {
    const quantity = parseFloat(document.getElementById('quantity').value) || 0;
    const unitPrice = parseFloat(document.getElementById('unitPrice').value) || 0;
    const total = quantity * unitPrice;
    // Display total if needed (optional feature)
}

async function fetchAndRenderImports(keyword = '') {
    try {
        let url = IMPORTS_ENDPOINT;
        if (keyword.trim()) {
            url += `?search=${encodeURIComponent(keyword)}`;
        }
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        allImports = await response.json();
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
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="9" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có phiếu nhập nào!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = imports.map((imp, index) => {
        const ingredient = ingredients.find(i => i.id === imp.ingredientId);
        const total = imp.quantity * imp.unitPrice;
        const status = imp.status || 'pending';
        const statusClass = `status-${status}`;
        const statusText = status === 'pending' ? 'Chờ xử lý' : status === 'completed' ? 'Hoàn thành' : 'Hủy bỏ';

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${formatDate(imp.importDate)}</td>
                <td>${escapeHtml(ingredient?.name || '-')}</td>
                <td>${imp.quantity}</td>
                <td class="currency">${formatCurrency(imp.unitPrice)}</td>
                <td class="currency">${formatCurrency(total)}</td>
                <td>${escapeHtml(imp.supplier || '-')}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>
                    <button class="btn-edit" onclick="openImportModal('edit', ${escapeHtml(JSON.stringify(imp))})" title="Sửa">✏️ Sửa</button>
                    <button class="btn-delete" onclick="handleDeleteImport(${imp.id})" title="Xóa">🗑️ Xóa</button>
                </td>
            </tr>
        `;
    }).join('');
}

function showTableEmpty() {
    document.getElementById('importsTableBody').innerHTML = `
        <tr id="emptyState">
            <td colspan="9" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có phiếu nhập nào!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalImports').textContent = count;
}

function openImportModal(mode, imp = null) {
    currentMode = mode;
    const modal = document.getElementById('importModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('importForm');

    form.reset();

    if (mode === 'add') {
        modalTitle.textContent = 'Thêm phiếu nhập mới';
        document.getElementById('importId').value = '';
        document.getElementById('importDate').valueAsDate = new Date();
        currentImportId = null;
    } else if (mode === 'edit' && imp) {
        modalTitle.textContent = 'Sửa phiếu nhập';
        document.getElementById('importId').value = imp.id || '';
        document.getElementById('importDate').value = imp.importDate?.split('T')[0] || '';
        document.getElementById('ingredientId').value = imp.ingredientId || '';
        document.getElementById('quantity').value = imp.quantity || '';
        document.getElementById('unitPrice').value = imp.unitPrice || '';
        document.getElementById('supplier').value = imp.supplier || '';
        document.getElementById('importNotes').value = imp.notes || '';
        document.getElementById('importStatus').value = imp.status || 'pending';
        currentImportId = imp.id;
    }

    modal.classList.add('active');
}

function closeImportModal() {
    document.getElementById('importModal').classList.remove('active');
    document.getElementById('importForm').reset();
}

async function handleFormSubmit(e) {
    e.preventDefault();

    const importId = document.getElementById('importId').value;
    const importDate = document.getElementById('importDate').value;
    const ingredientId = document.getElementById('ingredientId').value;
    const quantity = parseFloat(document.getElementById('quantity').value);
    const unitPrice = parseFloat(document.getElementById('unitPrice').value);
    const supplier = document.getElementById('supplier').value.trim();
    const notes = document.getElementById('importNotes').value.trim();
    const status = document.getElementById('importStatus').value;

    if (!importDate || !ingredientId || !quantity || !unitPrice || !supplier) {
        alert('Vui lòng điền đầy đủ thông tin bắt buộc!');
        return;
    }

    const payload = {
        importDate: importDate,
        ingredientId: parseInt(ingredientId),
        quantity: quantity,
        unitPrice: unitPrice,
        supplier: supplier,
        notes: notes,
        status: status
    };

    try {
        let url = IMPORTS_ENDPOINT;
        let method = 'POST';

        if (currentMode === 'edit' && importId) {
            url += `/${importId}`;
            method = 'PUT';
        }

        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        alert(currentMode === 'add' ? 'Thêm phiếu nhập thành công!' : 'Cập nhật phiếu nhập thành công!');
        closeImportModal();
        fetchAndRenderImports();
    } catch (error) {
        console.error('Error submitting form:', error);
        alert('Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

async function handleDeleteImport(importId) {
    if (!confirm('Bạn có chắc chắn muốn xóa phiếu nhập này không?')) return;

    try {
        const response = await fetch(`${IMPORTS_ENDPOINT}/${importId}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        alert('Xóa phiếu nhập thành công!');
        fetchAndRenderImports();
    } catch (error) {
        console.error('Error deleting import:', error);
        alert('Có lỗi xảy ra khi xóa phiếu nhập!');
    }
}

function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderImports(keyword);
}

function handleExportExcel() {
    alert('Chức năng xuất Excel sẽ được triển khai sớm!');
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('collapsed');
}

function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('vi-VN');
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0
    }).format(amount);
}
