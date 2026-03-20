/**
 * InventoryCheck.js - Frontend Logic for Inventory Check Management
 */

const API_BASE_URL = 'http://localhost:8080/api';
const CHECKS_ENDPOINT = `${API_BASE_URL}/inventory-check`;
const INGREDIENTS_ENDPOINT = `${API_BASE_URL}/ingredients`;

let currentMode = 'add';
let currentCheckId = null;
let allChecks = [];
let ingredients = [];

document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadIngredients();
    fetchAndRenderChecks();
});

function initializeEventListeners() {
    document.getElementById('btnAddCheck')?.addEventListener('click', () => openCheckModal('add'));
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

async function fetchAndRenderChecks(keyword = '') {
    try {
        let url = CHECKS_ENDPOINT;
        if (keyword.trim()) {
            url += `?search=${encodeURIComponent(keyword)}`;
        }
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        allChecks = await response.json();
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
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="8" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có bản kiểm kho nào!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = checks.map((check, index) => {
        const ingredient = ingredients.find(i => i.id === check.ingredientId);
        const difference = check.actualQty - check.expectedQty;
        let diffClass = 'difference-zero';
        let diffText = '0';

        if (difference > 0) {
            diffClass = 'difference-positive';
            diffText = `+${difference.toFixed(2)}`;
        } else if (difference < 0) {
            diffClass = 'difference-negative';
            diffText = difference.toFixed(2);
        }

        const status = check.status || 'pending';
        const statusClass = `status-${status}`;
        const statusText = status === 'approved' ? 'Đã kiểm duyệt' : 'Chờ xử lý';

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${formatDate(check.checkDate)}</td>
                <td>${escapeHtml(ingredient?.name || '-')}</td>
                <td>${check.expectedQty}</td>
                <td>${check.actualQty}</td>
                <td><span class="difference-badge ${diffClass}">${diffText}</span></td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>
                    <button class="btn-edit" onclick="openCheckModal('edit', ${escapeHtml(JSON.stringify(check))})" title="Sửa">✏️ Sửa</button>
                    <button class="btn-delete" onclick="handleDeleteCheck(${check.id})" title="Xóa">🗑️ Xóa</button>
                </td>
            </tr>
        `;
    }).join('');
}

function showTableEmpty() {
    document.getElementById('checksTableBody').innerHTML = `
        <tr id="emptyState">
            <td colspan="8" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có bản kiểm kho nào!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalChecks').textContent = count;
}

function openCheckModal(mode, check = null) {
    currentMode = mode;
    const modal = document.getElementById('checkModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('checkForm');

    form.reset();

    if (mode === 'add') {
        modalTitle.textContent = 'Thêm kiểm kho mới';
        document.getElementById('checkId').value = '';
        document.getElementById('checkDate').valueAsDate = new Date();
        currentCheckId = null;
    } else if (mode === 'edit' && check) {
        modalTitle.textContent = 'Sửa kiểm kho';
        document.getElementById('checkId').value = check.id || '';
        document.getElementById('checkDate').value = check.checkDate?.split('T')[0] || '';
        document.getElementById('ingredientId').value = check.ingredientId || '';
        document.getElementById('expectedQty').value = check.expectedQty || '';
        document.getElementById('actualQty').value = check.actualQty || '';
        document.getElementById('checkStatus').value = check.status || 'pending';
        currentCheckId = check.id;
    }

    modal.classList.add('active');
}

function closeCheckModal() {
    document.getElementById('checkModal').classList.remove('active');
    document.getElementById('checkForm').reset();
}

async function handleFormSubmit(e) {
    e.preventDefault();

    const checkId = document.getElementById('checkId').value;
    const checkDate = document.getElementById('checkDate').value;
    const ingredientId = document.getElementById('ingredientId').value;
    const expectedQty = parseFloat(document.getElementById('expectedQty').value);
    const actualQty = parseFloat(document.getElementById('actualQty').value);
    const status = document.getElementById('checkStatus').value;

    if (!checkDate || !ingredientId || expectedQty === '' || actualQty === '') {
        alert('Vui lòng điền đầy đủ thông tin bắt buộc!');
        return;
    }

    const payload = {
        checkDate: checkDate,
        ingredientId: parseInt(ingredientId),
        expectedQty: expectedQty,
        actualQty: actualQty,
        status: status
    };

    try {
        let url = CHECKS_ENDPOINT;
        let method = 'POST';

        if (currentMode === 'edit' && checkId) {
            url += `/${checkId}`;
            method = 'PUT';
        }

        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        alert(currentMode === 'add' ? 'Thêm kiểm kho thành công!' : 'Cập nhật kiểm kho thành công!');
        closeCheckModal();
        fetchAndRenderChecks();
    } catch (error) {
        console.error('Error submitting form:', error);
        alert('Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

async function handleDeleteCheck(checkId) {
    if (!confirm('Bạn có chắc chắn muốn xóa bản kiểm kho này không?')) return;

    try {
        const response = await fetch(`${CHECKS_ENDPOINT}/${checkId}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        alert('Xóa bản kiểm kho thành công!');
        fetchAndRenderChecks();
    } catch (error) {
        console.error('Error deleting check:', error);
        alert('Có lỗi xảy ra khi xóa bản kiểm kho!');
    }
}

function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderChecks(keyword);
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
