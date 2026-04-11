/**
 * Recipe.js - Refactored Frontend Logic for Recipe Management
 */
import { showNotification } from '../../../utils/notification.js';

const API_BASE_URL = 'http://localhost:8080';
const RECIPES_ENDPOINT = `${API_BASE_URL}/recipes`;
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/products`;
const INGREDIENTS_ENDPOINT = `${API_BASE_URL}/ingredients`;

let currentMode = 'add';
let allRecipes = [];
let allProducts = [];
let allIngredients = [];

document.addEventListener('DOMContentLoaded', async () => {
    initEvents();
    await Promise.all([loadProducts(), loadIngredients()]);
    fetchAndRenderRecipes();
});

function initEvents() {
    document.getElementById('recipeForm').addEventListener('submit', handleFormSubmit);
    document.getElementById('btnCancelForm').addEventListener('click', resetForm);
    document.getElementById('btnSearch').addEventListener('click', handleSearch);
    document.getElementById('searchInput').addEventListener('keypress', (e) => { if (e.key === 'Enter') handleSearch(); });
    document.getElementById('btnExportExcel').addEventListener('click', handleExportExcel);
    document.getElementById('btnAddIngredientRow').addEventListener('click', () => addIngredientRow());
    
    const productSelect = document.getElementById('productId');
    if (productSelect) {
        productSelect.addEventListener('change', clearProductError);
    }
}

// ========== DATA LOADING ==========
async function loadProducts() {
    try {
        const res = await fetch(PRODUCTS_ENDPOINT);
        const data = await res.json();
        allProducts = Array.isArray(data) ? data : (data.data || []);
        populateSelect('productId', allProducts, '-- Chọn sản phẩm --');
    } catch (e) { console.error('Error loading products', e); }
}

async function loadIngredients() {
    try {
        const res = await fetch(INGREDIENTS_ENDPOINT);
        const data = await res.json();
        allIngredients = Array.isArray(data) ? data : (data.data || []);
    } catch (e) { console.error('Error loading ingredients', e); }
}

function populateSelect(selectId, items, defaultText) {
    const select = document.getElementById(selectId);
    if (!select) return;
    select.innerHTML = `<option value="">${defaultText}</option>`;
    items.forEach(i => {
        select.innerHTML += `<option value="${i.id}">${escapeHtml(i.name || i.id)}</option>`;
    });
}

// ========== RECIPES TABLE ==========
async function fetchAndRenderRecipes(productId = '') {
    try {
        const url = productId ? `${RECIPES_ENDPOINT}/product/${encodeURIComponent(productId)}` : RECIPES_ENDPOINT;
        const res = await fetch(url);
        if (!res.ok) throw new Error();
        const data = await res.json();
        allRecipes = Array.isArray(data) ? data : (data.data || []);
        renderTable(allRecipes);
    } catch (e) {
        document.getElementById('recipesTableBody').innerHTML = `<tr id="emptyState"><td colspan="4" class="empty-state">Lỗi kết nối hoặc không có dữ liệu.</td></tr>`;
        document.getElementById('totalRecipes').textContent = 0;
    }
}

function renderTable(flatRecipes) {
    const tbody = document.getElementById('recipesTableBody');
    if (!flatRecipes.length) {
        tbody.innerHTML = `<tr id="emptyState"><td colspan="4" class="empty-state"><div class="empty-content"><span class="empty-icon">📭</span><p>Không có công thức nào!</p></div></td></tr>`;
        document.getElementById('totalRecipes').textContent = 0;
        return;
    }

    // Group logic
    const groups = {};
    flatRecipes.forEach(r => {
        if (!groups[r.productId]) groups[r.productId] = [];
        groups[r.productId].push(r);
    });

    const entries = Object.entries(groups);
    document.getElementById('totalRecipes').textContent = entries.length;

    let html = '';
    entries.forEach(([prodId, list], idx) => {
        const product = allProducts.find(p => p.id === parseInt(prodId));
        
        const ingredientsRows = list.map(r => {
            const ing = allIngredients.find(i => i.id === r.ingredientId);
            return `<div class="ingredient-row">
                      <span class="name">${escapeHtml(ing?.name || r.ingredientId)}</span>
                      <span class="quantity">${formatNumber(r.baseAmount)} ${ing?.unit || ''}</span>
                    </div>`;
        }).join('');
        
        const ingredientsHtml = `<div class="ingredient-list">${ingredientsRows}</div>`;

        html += `
            <tr>
                <td class="text-center">${idx + 1}</td>
                <td><strong>${escapeHtml(product?.name || prodId)}</strong></td>
                <td>${ingredientsHtml}</td>
                <td class="text-center">
                    <button class="btn-edit-row" onclick="editRecipeGroup(${prodId})">Sửa</button>
                    <button class="btn-delete-row" onclick="deleteRecipeGroup(${prodId})">Xóa</button>
                </td>
            </tr>
        `;
    });

    tbody.innerHTML = html;
}

// ========== FORM & EDIT LOGIC ==========
function resetForm() {
    currentMode = 'add';
    document.getElementById('formTitle').textContent = 'Tạo Công Thức Mới';
    document.getElementById('recipeForm').reset();
    document.getElementById('productId').disabled = false;
    document.getElementById('ingredientsList').innerHTML = '';
    clearProductError();
    // default 1 empty row
    addIngredientRow();
}

function clearProductError() {
    const errorEl = document.getElementById('productError');
    if (errorEl) {
        errorEl.style.display = 'none';
        errorEl.textContent = '';
    }
    const productSelect = document.getElementById('productId');
    if (productSelect) {
        productSelect.style.borderColor = '';
    }
}

function editRecipeGroup(productId) {
    resetForm();
    currentMode = 'edit';
    document.getElementById('formTitle').textContent = 'Cập Nhật Công Thức';
    document.getElementById('productId').value = productId;
    document.getElementById('productId').disabled = true; // Lock product

    const group = allRecipes.filter(r => r.productId === parseInt(productId));
    document.getElementById('ingredientsList').innerHTML = ''; // clear default row
    
    group.forEach(r => {
        const row = addIngredientRow(r.ingredientId, r.baseAmount);
        row.dataset.recipeId = r.id; // Store ID for PUT reference if needed
    });
}

// ========== DYNAMIC INGREDIENT ROWS ==========
function addIngredientRow(ingredientId = '', amount = '') {
    const list = document.getElementById('ingredientsList');
    const rowId = `ing_row_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const div = document.createElement('div');
    div.className = 'ingredient-item';
    div.id = rowId;

    let options = `<option value="">-- Chọn nguyên liệu --</option>`;
    allIngredients.forEach(i => {
        options += `<option value="${i.id}">${escapeHtml(i.name)} (${i.unit || 'đv'})</option>`;
    });

    div.innerHTML = `
        <select class="form-control ing-select" required>
            ${options}
        </select>
        <input type="number" class="form-control ing-amount" placeholder="Số lượng" min="0" step="0.01" value="${amount}" required>
        <button type="button" class="btn-remove" onclick="removeIngredientRow('${rowId}')">✕</button>
    `;

    list.appendChild(div);
    if (ingredientId) {
        div.querySelector('.ing-select').value = ingredientId;
    }
    
    // Controlled: Prevent duplicate selection automatically
    const select = div.querySelector('.ing-select');
    select.addEventListener('change', checkDuplicates);

    return div;
}

function removeIngredientRow(rowId) {
    document.getElementById(rowId)?.remove();
    checkDuplicates();
}

function checkDuplicates() {
    const selects = Array.from(document.querySelectorAll('.ing-select'));
    const vals = selects.map(s => s.value).filter(v => v);
    const hasDuplicates = new Set(vals).size !== vals.length;
    
    if (hasDuplicates) {
        selects.forEach(s => s.style.borderColor = 'var(--danger)');
    } else {
        selects.forEach(s => s.style.borderColor = 'var(--border-color)');
    }
    return hasDuplicates;
}

// ========== FORM SUBMIT ==========
async function handleFormSubmit(e) {
    e.preventDefault();

    const productIdElement = document.getElementById('productId');
    const productId = parseInt(productIdElement.value);
    
    if (currentMode === 'add') {
        const selectedProduct = allProducts.find(p => p.id === productId);
        const selectedProductName = selectedProduct ? selectedProduct.name.toLowerCase().trim() : '';

        const existingProductIds = [...new Set(allRecipes.map(r => r.productId))];
        const existingProductNames = existingProductIds.map(id => {
            const p = allProducts.find(x => x.id === id);
            return p ? p.name.toLowerCase().trim() : '';
        });

        if (existingProductNames.includes(selectedProductName)) {
            const errorEl = document.getElementById('productError');
            if (errorEl) {
                errorEl.textContent = 'Sản phẩm này đã có công thức. Vui lòng cập nhật thay vì thêm mới.';
                errorEl.style.display = 'block';
            }
            productIdElement.style.borderColor = 'var(--danger, red)';
            return;
        }
    }

    if (checkDuplicates()) {
        showNotification('Có nguyên liệu bị trùng lặp. Vui lòng kiểm tra lại!', 'error');
        return;
    }

    const rows = document.querySelectorAll('.ingredient-item');
    const ingredientsList = [];
    
    rows.forEach(row => {
        const iId = parseInt(row.querySelector('.ing-select').value);
        const amnt = parseFloat(row.querySelector('.ing-amount').value);
        if (iId && !isNaN(amnt)) {
            ingredientsList.push({ ingredientId: iId, baseAmount: amnt });
        }
    });

    if (!ingredientsList.length) {
        showNotification('Phải có ít nhất 1 nguyên liệu!', 'error');
        return;
    }

    const payload = { 
        productId, 
        ingredientsList 
    };

    try {
        let url = RECIPES_ENDPOINT;
        let method = 'POST';

        // The Backend uses updateRecipe(Long productId, RecipeReq request)
        // so the path variable MUST be the productId, not a flat recipeId.
        if (currentMode === 'edit') {
            url = `${RECIPES_ENDPOINT}/${productId}`;
            method = 'PUT';
        }

        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            showNotification(errorData, res.status, 'Lưu công thức thất bại!');
            return;
        }
        
        resetForm();
        fetchAndRenderRecipes();
        showNotification('Thành công!', 'success');
    } catch (error) {
        showNotification('Lưu thất bại. Hãy kiểm tra lại backend.', 'error');
    }
}

// ========== DELETE ==========
async function deleteRecipeGroup(productId) {
    if (!confirm('Xóa toàn bộ công thức của sản phẩm này?')) return;
    try {
        await deleteGroupSilently(productId);
        fetchAndRenderRecipes();
        showNotification('Đã xóa!', 'success');
    } catch (e) {
        showNotification('Lỗi xóa!', 'error');
    }
}

async function deleteGroupSilently(productId) {
    const group = allRecipes.filter(r => r.productId === parseInt(productId));
    for (const r of group) {
        await fetch(`${RECIPES_ENDPOINT}/${r.id}`, { method: 'DELETE' });
    }
}

// ========== SEARCH & EXPORT ==========
function handleSearch() {
    const kw = document.getElementById('searchInput').value.toLowerCase();
    const filtered = allRecipes.filter(r => {
        const prod = allProducts.find(p => p.id === r.productId);
        return (prod?.name || '').toLowerCase().includes(kw);
    });
    renderTable(filtered);
}

function handleExportExcel() {
    if (!allRecipes.length) return showNotification('Không có dữ liệu', 'error');
    const headers = ['Mã sản phẩm', 'Tên sản phẩm', 'Mã nguyên liệu', 'Tên nguyên liệu', 'Số lượng'];
    let csv = headers.join(',') + '\n';
    
    allRecipes.forEach(r => {
        const p = allProducts.find(x => x.id === r.productId);
        const i = allIngredients.find(x => x.id === r.ingredientId);
        csv += `"${r.productId}","${p?.name || ''}","${r.ingredientId}","${i?.name || ''}","${r.baseAmount}"\n`;
    });

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cong-thuc-${Date.now()}.csv`;
    link.click();
}

function escapeHtml(text) {
    if (!text) return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
function formatNumber(num) { return new Intl.NumberFormat('vi-VN').format(num || 0); }

// Expose functions to window (necessary for onclick attributes when using type="module")
window.editRecipeGroup = editRecipeGroup;
window.deleteRecipeGroup = deleteRecipeGroup;
window.removeIngredientRow = removeIngredientRow;
