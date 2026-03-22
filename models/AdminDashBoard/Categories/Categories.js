/**
 * Categories.js - Frontend Logic for Categories Management
 * Handles CRUD operations, modal management, search, and API integration
 */

// ========== API CONFIGURATION ==========
const API_BASE_URL = 'http://localhost:8080/api'; // Spring Boot API endpoint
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
            url += `?search=${encodeURIComponent(keyword)}`;
        }

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        allCategories = await response.json();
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
    const emptyState = document.getElementById('emptyState');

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
            <td>
                <div class="category-name">
                    <span class="category-icon">🏷️</span>
                    <strong>${escapeHtml(category.name)}</strong>
                </div>
            </td>
            <td>
                <div class="category-description">
                    ${escapeHtml(category.description || '-')}
                </div>
            </td>
            <td>
                <button class="btn-edit" onclick="openCategoryModal('edit', ${escapeHtml(JSON.stringify(category))})" title="Sửa">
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
        modalTitle.textContent = 'Sửa danh mục';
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
    const categoryName = document.getElementById('categoryName').value.trim();
    const categoryDescription = document.getElementById('categoryDescription').value.trim();

    if (!categoryName) {
        alert('Tên danh mục không được để trống!');
        return;
    }

    const payload = {
        name: categoryName,
        description: categoryDescription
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

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const result = await response.json();
        alert(currentMode === 'add' ? 'Thêm danh mục thành công!' : 'Cập nhật danh mục thành công!');

        closeCategoryModal();
        fetchAndRenderCategories(); // Refresh list
    } catch (error) {
        console.error('Error submitting form:', error);
        alert('Có lỗi xảy ra. Vui lòng thử lại!');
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

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        alert('Xóa danh mục thành công!');
        fetchAndRenderCategories(); // Refresh list
    } catch (error) {
        console.error('Error deleting category:', error);
        alert('Có lỗi xảy ra khi xóa danh mục!');
    }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderCategories(keyword);
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
    // Placeholder for Excel export functionality
    // Build a CSV or use a library like SheetJS to export data
    alert('Chức năng xuất Excel sẽ được triển khai sớm!');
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
