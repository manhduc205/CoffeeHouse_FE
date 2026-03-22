/**
 * ProductReports.js - Frontend Logic for Product Reports (Display-only)
 */

const API_BASE_URL = 'http://localhost:8080/api';
const PRODUCT_REPORTS_ENDPOINT = `${API_BASE_URL}/product-reports`;
const CATEGORIES_ENDPOINT = `${API_BASE_URL}/categories`;

let allProductReports = [];
let categories = [];

document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadCategories();
    fetchAndRenderProductReports();
});

function initializeEventListeners() {
    document.getElementById('btnFilter')?.addEventListener('click', handleFilter);
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);
}

async function loadCategories() {
    try {
        const response = await fetch(CATEGORIES_ENDPOINT);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        categories = await response.json();
        populateCategoryFilter();
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

function populateCategoryFilter() {
    const select = document.getElementById('categoryFilter');
    if (select) {
        select.innerHTML = '<option value="">-- Tất cả --</option>' +
            categories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    }
}

async function fetchAndRenderProductReports() {
    try {
        const response = await fetch(PRODUCT_REPORTS_ENDPOINT);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        allProductReports = await response.json();
        handleFilter();
    } catch (error) {
        console.error('Error fetching product reports:', error);
        showTableEmpty();
    }
}

function handleFilter() {
    const categoryId = document.getElementById('categoryFilter').value;
    const limit = parseInt(document.getElementById('limitFilter').value) || 10;

    let filtered = [...allProductReports];

    if (categoryId) {
        filtered = filtered.filter(p => p.categoryId === parseInt(categoryId));
    }

    filtered = filtered.sort((a, b) => (b.totalSold || 0) - (a.totalSold || 0));
    filtered = filtered.slice(0, limit);

    renderTable(filtered);
}

function renderTable(reports) {
    const tbody = document.getElementById('productsTableBody');
    if (!reports || reports.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="7" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có dữ liệu phân tích!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = reports.map((report, index) => {
        const category = categories.find(c => c.id === report.categoryId);
        const rating = (report.rating || 0).toFixed(1);

        return `
            <tr>
                <td>${index + 1}</td>
                <td class="product-name">${escapeHtml(report.productName || '-')}</td>
                <td>${escapeHtml(category?.name || '-')}</td>
                <td>${report.totalSold || 0}</td>
                <td class="td-currency">${formatCurrency(report.revenue || 0)}</td>
                <td class="td-currency">${formatCurrency(report.profit || 0)}</td>
                <td><span class="rating-badge">⭐ ${rating}</span></td>
            </tr>
        `;
    }).join('');
}

function showTableEmpty() {
    document.getElementById('productsTableBody').innerHTML = `
        <tr id="emptyState">
            <td colspan="7" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có dữ liệu phân tích!
            </td>
        </tr>
    `;
}

function handleExportExcel() {
    alert('Chức năng xuất Excel sẽ được triển khai sớm!');
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('collapsed');
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0
    }).format(amount);
}

function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
