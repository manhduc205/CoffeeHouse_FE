/**
 * Recipe.js - Frontend Logic for Recipe Management
 * Handles CRUD operations, modal management, search, and API integration
 */

const API_BASE_URL = 'http://localhost:8080/api';
const RECIPES_ENDPOINT = `${API_BASE_URL}/recipes`;
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/products`;
const INGREDIENTS_ENDPOINT = `${API_BASE_URL}/ingredients`;

let currentMode = 'add';
let currentRecipeId = null;
let allRecipes = [];
let products = [];
let ingredients = [];
let currentIngredients = [];

document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadProducts();
    loadIngredients();
    fetchAndRenderRecipes();
});

function initializeEventListeners() {
    document.getElementById('btnAddRecipe')?.addEventListener('click', () => openRecipeModal('add'));
    document.getElementById('btnCloseModal')?.addEventListener('click', closeRecipeModal);
    document.getElementById('btnCancelModal')?.addEventListener('click', closeRecipeModal);
    document.getElementById('recipeForm')?.addEventListener('submit', handleFormSubmit);
    document.getElementById('btnSearch')?.addEventListener('click', handleSearch);
    document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);
    document.getElementById('recipeModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'recipeModal') closeRecipeModal();
    });
    document.getElementById('btnAddIngredient')?.addEventListener('click', addIngredientRow);
}

async function loadProducts() {
    try {
        const response = await fetch(PRODUCTS_ENDPOINT);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        products = await response.json();
        populateProductSelect();
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

async function loadIngredients() {
    try {
        const response = await fetch(INGREDIENTS_ENDPOINT);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        ingredients = await response.json();
    } catch (error) {
        console.error('Error loading ingredients:', error);
    }
}

function populateProductSelect() {
    const select = document.getElementById('productId');
    if (select) {
        select.innerHTML = '<option value="">-- Chọn sản phẩm --</option>' +
            products.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
    }
}

function addIngredientRow() {
    const list = document.getElementById('ingredientsList');
    const row = document.createElement('div');
    row.className = 'ingredient-item';
    row.innerHTML = `
        <select class="ingredient-select" required>
            <option value="">-- Chọn nguyên liệu --</option>
            ${ingredients.map(i => `<option value="${i.id}">${escapeHtml(i.name)}</option>`).join('')}
        </select>
        <input type="number" class="ingredient-quantity" placeholder="Số lượng" min="0" step="0.01" required>
        <button type="button" class="btn-remove-ingredient">🗑️ Xóa</button>
    `;
    row.querySelector('.btn-remove-ingredient').addEventListener('click', (e) => {
        e.preventDefault();
        row.remove();
    });
    list.insertBefore(row, document.getElementById('btnAddIngredient'));
}

async function fetchAndRenderRecipes(keyword = '') {
    try {
        let url = RECIPES_ENDPOINT;
        if (keyword.trim()) {
            url += `?search=${encodeURIComponent(keyword)}`;
        }
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        allRecipes = await response.json();
        renderTable(allRecipes);
        updateTotalCount(allRecipes.length);
    } catch (error) {
        console.error('Error fetching recipes:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function renderTable(recipes) {
    const tbody = document.getElementById('recipesTableBody');
    if (!recipes || recipes.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="7" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có công thức nào!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = recipes.map((recipe, index) => {
        const product = products.find(p => p.id === recipe.productId);
        const status = recipe.status === 'active' ? 'Hoạt động' : 'Không hoạt động';
        const statusClass = recipe.status === 'active' ? 'status-active' : 'status-inactive';
        return `
            <tr>
                <td>${index + 1}</td>
                <td><strong>${escapeHtml(recipe.name)}</strong></td>
                <td>${escapeHtml(product?.name || '-')}</td>
                <td>${recipe.ingredients?.length || 0}</td>
                <td><span class="status-badge ${statusClass}">${status}</span></td>
                <td>${formatDate(recipe.createdAt)}</td>
                <td>
                    <button class="btn-edit" onclick="openRecipeModal('edit', ${escapeHtml(JSON.stringify(recipe))})" title="Sửa">✏️ Sửa</button>
                    <button class="btn-delete" onclick="handleDeleteRecipe(${recipe.id})" title="Xóa">🗑️ Xóa</button>
                </td>
            </tr>
        `;
    }).join('');
}

function showTableEmpty() {
    document.getElementById('recipesTableBody').innerHTML = `
        <tr id="emptyState">
            <td colspan="7" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có công thức nào!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalRecipes').textContent = count;
}

function openRecipeModal(mode, recipe = null) {
    currentMode = mode;
    const modal = document.getElementById('recipeModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('recipeForm');

    form.reset();
    currentIngredients = [];
    document.getElementById('ingredientsList').innerHTML = '<button type="button" id="btnAddIngredient" class="btn-add-ingredient">+ Thêm nguyên liệu</button>';
    document.getElementById('btnAddIngredient').addEventListener('click', addIngredientRow);

    if (mode === 'add') {
        modalTitle.textContent = 'Thêm công thức mới';
        document.getElementById('recipeId').value = '';
        currentRecipeId = null;
    } else if (mode === 'edit' && recipe) {
        modalTitle.textContent = 'Sửa công thức';
        document.getElementById('recipeId').value = recipe.id || '';
        document.getElementById('recipeName').value = recipe.name || '';
        document.getElementById('productId').value = recipe.productId || '';
        document.getElementById('recipeNotes').value = recipe.notes || '';
        document.getElementById('recipeStatus').value = recipe.status || 'active';
        currentRecipeId = recipe.id;

        if (recipe.ingredients && recipe.ingredients.length > 0) {
            recipe.ingredients.forEach(ing => {
                addIngredientRow();
                const rows = document.querySelectorAll('.ingredient-item');
                const lastRow = rows[rows.length - 1];
                lastRow.querySelector('.ingredient-select').value = ing.ingredientId;
                lastRow.querySelector('.ingredient-quantity').value = ing.quantity;
            });
        }
    }

    modal.classList.add('active');
}

function closeRecipeModal() {
    document.getElementById('recipeModal').classList.remove('active');
    document.getElementById('recipeForm').reset();
}

async function handleFormSubmit(e) {
    e.preventDefault();

    const recipeId = document.getElementById('recipeId').value;
    const recipeName = document.getElementById('recipeName').value.trim();
    const productId = document.getElementById('productId').value;
    const notes = document.getElementById('recipeNotes').value.trim();
    const status = document.getElementById('recipeStatus').value;

    if (!recipeName || !productId) {
        alert('Vui lòng điền đầy đủ thông tin bắt buộc!');
        return;
    }

    const ingredientItems = [];
    document.querySelectorAll('.ingredient-item').forEach(row => {
        const ingSelect = row.querySelector('.ingredient-select').value;
        const quantity = row.querySelector('.ingredient-quantity').value;
        if (ingSelect && quantity) {
            ingredientItems.push({
                ingredientId: parseInt(ingSelect),
                quantity: parseFloat(quantity)
            });
        }
    });

    const payload = {
        name: recipeName,
        productId: parseInt(productId),
        notes: notes,
        status: status,
        ingredients: ingredientItems
    };

    try {
        let url = RECIPES_ENDPOINT;
        let method = 'POST';

        if (currentMode === 'edit' && recipeId) {
            url += `/${recipeId}`;
            method = 'PUT';
        }

        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        alert(currentMode === 'add' ? 'Thêm công thức thành công!' : 'Cập nhật công thức thành công!');
        closeRecipeModal();
        fetchAndRenderRecipes();
    } catch (error) {
        console.error('Error submitting form:', error);
        alert('Có lỗi xảy ra. Vui lòng thử lại!');
    }
}

async function handleDeleteRecipe(recipeId) {
    if (!confirm('Bạn có chắc chắn muốn xóa công thức này không?')) return;

    try {
        const response = await fetch(`${RECIPES_ENDPOINT}/${recipeId}`, {
            method: 'DELETE'
        });

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        alert('Xóa công thức thành công!');
        fetchAndRenderRecipes();
    } catch (error) {
        console.error('Error deleting recipe:', error);
        alert('Có lỗi xảy ra khi xóa công thức!');
    }
}

function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderRecipes(keyword);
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
