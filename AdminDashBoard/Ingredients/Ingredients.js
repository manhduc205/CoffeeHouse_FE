/**
 * Ingredients.js - Frontend Logic for Ingredients Management
 * Handles CRUD operations, modal management, search, and API integration
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api';
const INGREDIENTS_ENDPOINT = `${API_BASE_URL}/ingredients`;

// ========== STATE ==========
let currentMode = 'add';
let currentIngredientId = null;
let allIngredients = [];

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    fetchAndRenderIngredients();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Modal Controls
    document.getElementById('btnAddIngredient')?.addEventListener('click', () => openIngredientModal('add'));
    document.getElementById('btnCloseModal')?.addEventListener('click', closeIngredientModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeIngredientModal);

    // Form Submission
    document.getElementById('ingredientForm')?.addEventListener('submit', handleFormSubmit);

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
    document.getElementById('ingredientModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'ingredientModal') {
            closeIngredientModal();
        }
    });
}

// ========== FETCH & RENDER DATA ==========
async function fetchAndRenderIngredients(keyword = '') {
    try {
        let url = INGREDIENTS_ENDPOINT;
        if (keyword.trim()) {
            url += `?search=${encodeURIComponent(keyword)}`;
        }

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        allIngredients = await response.json();
        renderTable(allIngredients);
        updateTotalCount(allIngredients.length);
    } catch (error) {
        console.error('Error fetching ingredients:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function renderTable(ingredients) {
    const tbody = document.getElementById('ingredientsTableBody');

    if (!ingredients || ingredients.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="6" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có nguyên liệu nào!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = ingredients.map((ingredient, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>
                <div class="ingredient-name">
                    <span style="font-size: 18px; margin-right: 8px;">📦</span>
                    <strong>${escapeHtml(ingredient.name || 'N/A')}</strong>
                </div>
            </td>
            <td>${escapeHtml(ingredient.unit || '-')}</td>
            <td><strong>${formatNumber(ingredient.stockQuantity || 0)}</strong></td>
            <td>${getStatusBadge(ingredient.isActive || false)}</td>
            <td>
                <button class="btn-edit" onclick="openIngredientModal('edit', ${escapeHtml(JSON.stringify(ingredient))})" title="Sửa">
                    ✏️ Sửa
                </button>
                <button class="btn-delete" onclick="handleDeleteIngredient(${ingredient.id})" title="Xóa">
                    🗑️ Xóa
                </button>
            </td>
        </tr>
    `).join('');
}

function showTableEmpty() {
    const tbody = document.getElementById('ingredientsTableBody');
    tbody.innerHTML = `
        <tr id="emptyState">
            <td colspan="6" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có nguyên liệu nào!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalIngredients').textContent = count;
}

// ========== MODAL MANAGEMENT ==========
function openIngredientModal(mode, ingredient = null) {
    currentMode = mode;
    const modal = document.getElementById('ingredientModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('ingredientForm');

    form.reset();

    if (mode === 'add') {
        modalTitle.textContent = 'Thêm nguyên liệu mới';
        document.getElementById('ingredientId').value = '';
        document.getElementById('statusActive').checked = true;
        currentIngredientId = null;
    } else if (mode === 'edit' && ingredient) {
        modalTitle.textContent = 'Sửa nguyên liệu';
        document.getElementById('ingredientId').value = ingredient.id || '';
        document.getElementById('ingredientName').value = ingredient.name || '';
        document.getElementById('ingredientUnit').value = ingredient.unit || '';
        document.getElementById('stockQuantity').value = ingredient.stockQuantity || '';
        document.getElementById('statusActive').checked = ingredient.isActive || false;
        currentIngredientId = ingredient.id;
    }

    modal.classList.add('active');
}

function closeIngredientModal() {
    const modal = document.getElementById('ingredientModal');
    modal.classList.remove('active');
    document.getElementById('ingredientForm').reset();
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    const ingredientId = document.getElementById('ingredientId').value;
    const name = document.getElementById('ingredientName').value.trim();
    const unit = document.getElementById('ingredientUnit').value.trim();
    const stockQuantity = parseFloat(document.getElementById('stockQuantity').value);
    const isActive = document.getElementById('statusActive').checked;

    if (!name || !unit || isNaN(stockQuantity)) {
        alert('Vui lòng điền đầy đủ thông tin!');
        return;
    }

    const payload = {
        name: name,
        unit: unit,
        stockQuantity: stockQuantity,
        isActive: isActive
    };

    try {
        let url = INGREDIENTS_ENDPOINT;
        let method = 'POST';

        if (currentMode === 'edit' && ingredientId) {
            url += `/${ingredientId}`;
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

        alert(currentMode === 'add' ? 'Thêm nguyên liệu thành công!' : 'Cập nhật nguyên liệu thành công!');
        closeIngredientModal();
        fetchAndRenderIngredients();
    } catch (error) {
        console.error('Error submitting form:', error);
        alert('Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteIngredient(ingredientId) {
    if (!confirm('Bạn có chắc chắn muốn xóa nguyên liệu này không?')) {
        return;
    }

    try {
        const response = await fetch(`${INGREDIENTS_ENDPOINT}/${ingredientId}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        alert('Xóa nguyên liệu thành công!');
        fetchAndRenderIngredients();
    } catch (error) {
        console.error('Error deleting ingredient:', error);
        alert('Có lỗi xảy ra khi xóa nguyên liệu!');
    }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderIngredients(keyword);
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
function getStatusBadge(isActive) {
    const statusClass = isActive ? 'status-active' : 'status-inactive';
    const statusLabel = isActive ? 'Hoạt động' : 'Không hoạt động';
    return `<span class="status-badge ${statusClass}">${statusLabel}</span>`;
}

// ========== UTILITY FUNCTIONS ==========
function formatNumber(num) {
    return new Intl.NumberFormat('vi-VN').format(num || 0);
}

function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
