/**
 * Categories.js - Frontend Logic for Categories Management
 * Handles CRUD operations, modal management, search, and API integration
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080';
const CATEGORIES_ENDPOINT = `${API_BASE_URL}/categories`;

// ========== STATE ==========
let currentMode = 'add'; // 'add' or 'edit'
let currentCategoryId = null;
let allCategories = [];

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    fetchAndRenderCategories();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
    // Modal Controls
    document.getElementById('btnAddCategory')?.addEventListener('click', () => openCategoryModal('add'));
    document.getElementById('btnCloseModal')?.addEventListener('click', closeCategoryModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeCategoryModal);

    // Form Submission
    document.getElementById('categoryForm')?.addEventListener('submit', handleFormSubmit);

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
    document.getElementById('categoryModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'categoryModal') {
            closeCategoryModal();
        }
    });
}

// ========== FETCH & RENDER DATA ==========
async function fetchAndRenderCategories(keyword = '') {
    try {
        let url = CATEGORIES_ENDPOINT;
        if (keyword.trim()) {
            url = `${CATEGORIES_ENDPOINT}/search?keyword=${encodeURIComponent(keyword)}`;
        }

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const data = await response.json();
        // Handle both direct array and wrapped response (ResponseData.data)
        allCategories = Array.isArray(data) ? data : (data.data || data.content || []);
        renderTable(allCategories);
        updateTotalCount(allCategories.length);
    } catch (error) {
        console.error('Error fetching categories:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function renderTable(categories) {
    const tbody = document.getElementById('categoriesTableBody');

    if (!categories || categories.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="4" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có danh mục nào!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = categories.map((category, index) => `
        <tr>
            <td>${index + 1}</td>
            <td><strong>${escapeHtml(category.name || '-')}</strong></td>
            <td>${escapeHtml(category.description || '-')}</td>
            <td>
                <button class="btn-edit" onclick="openCategoryModal('edit', ${escapeJson(category)})" title="Sửa">
                    ✏️ Sửa
                </button>
                <button class="btn-delete" onclick="handleDeleteCategory(${category.id})" title="Xóa">
                    🗑️ Xóa
                </button>
            </td>
        </tr>
    `).join('');
}

function showTableEmpty() {
    const tbody = document.getElementById('categoriesTableBody');
    tbody.innerHTML = `
        <tr id="emptyState">
            <td colspan="4" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có danh mục nào!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalCategories').textContent = count;
}

// ========== MODAL MANAGEMENT ==========
function openCategoryModal(mode, category = null) {
    currentMode = mode;
    const modal = document.getElementById('categoryModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('categoryForm');

    // Reset form
    form.reset();

    if (mode === 'add') {
        modalTitle.textContent = 'Thêm danh mục mới';
        document.getElementById('categoryId').value = '';
        currentCategoryId = null;
    } else if (mode === 'edit' && category) {
        modalTitle.textContent = 'Sửa thông tin danh mục';
        document.getElementById('categoryId').value = category.id || '';
        document.getElementById('categoryName').value = category.name || '';
        document.getElementById('categoryDescription').value = category.description || '';
        currentCategoryId = category.id;
    }

    modal.classList.add('active');
}

function closeCategoryModal() {
    const modal = document.getElementById('categoryModal');
    modal.classList.remove('active');
    document.getElementById('categoryForm').reset();
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    const categoryId = document.getElementById('categoryId').value;
    const name = document.getElementById('categoryName').value.trim();
    const description = document.getElementById('categoryDescription').value.trim();

    // Validation
    if (!name) {
        alert('Tên danh mục không được để trống!');
        return;
    }

    const payload = {
        name: name,
        description: description
    };

    try {
        let url = CATEGORIES_ENDPOINT;
        let method = 'POST';

        if (currentMode === 'edit' && categoryId) {
            url += `/${categoryId}`;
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
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
        }

        alert(currentMode === 'add' ? 'Thêm danh mục thành công!' : 'Cập nhật danh mục thành công!');

        closeCategoryModal();
        fetchAndRenderCategories(); // Refresh list
    } catch (error) {
        console.error('Error submitting form:', error);
        alert(`Có lỗi xảy ra: ${error.message || 'Vui lòng thử lại!'}`);
    }
}

// ========== DELETE OPERATION ==========
async function handleDeleteCategory(categoryId) {
    if (!confirm('Bạn có chắc chắn muốn xóa danh mục này không?')) {
        return;
    }

    try {
        const response = await fetch(`${CATEGORIES_ENDPOINT}/${categoryId}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
        }

        alert('Xóa danh mục thành công!');
        fetchAndRenderCategories(); // Refresh list
    } catch (error) {
        console.error('Error deleting category:', error);
        alert(`Có lỗi xảy ra: ${error.message || 'Vui lòng thử lại!'}`);
    }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderCategories(keyword);
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    if (allCategories.length === 0) {
        alert('Không có dữ liệu để xuất!');
        return;
    }

    // Prepare CSV data
    const headers = ['STT', 'Tên danh mục', 'Mô tả'];
    const rows = allCategories.map((cat, idx) => [
        idx + 1,
        cat.name || '-',
        cat.description || '-'
    ]);

    // Create CSV
    let csv = headers.join(',') + '\n';
    rows.forEach(row => {
        csv += row.map(cell => `"${cell}"`).join(',') + '\n';
    });

    // Download CSV
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `categories_${new Date().getTime()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    alert('Xuất Excel thành công!');
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('collapsed');
}

// ========== UTILITY FUNCTIONS ==========
function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function escapeJson(obj) {
    try {
        return JSON.stringify(obj).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    } catch {
        return '{}';
    }
}
