/**
 * product_report.js
 * Frontend Logic for Product Report page integrated with API
 */

import { BASE_URL } from '../../../utils/config.js';

const PRODUCT_REPORTS_ENDPOINT = `${BASE_URL}/product-report/data`;
const CATEGORIES_ENDPOINT = `${BASE_URL}/product-report/categories`;
const PLACEHOLDER_IMG = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50" viewBox="0 0 50 50"><rect width="50" height="50" fill="#f3f4f6"/><text x="25" y="28" text-anchor="middle" font-family="Arial" font-size="7" fill="#9ca3af">No Image</text></svg>')}`;

// ========== GLOBAL STATE ==========
let allCategories = [];
let rawProductDetails = []; // To store fetched details
let filterSummaryMap = null; // Store summary returned by API
let currentFilter = {
    fromDate: '',
    toDate: '',
    categoryId: 'all',
    sortBy: 'desc'
};

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', async function() {
    setDefaultDates();
    setupEventListeners();
    await fetchCategories();
    await fetchAndRenderReport();
});

// ========== UTILITY FUNCTIONS ==========
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.toggle('collapsed');
    }
}

function setDefaultDates() {
    const today = new Date();
    // Lấy ngày đầu tháng và ngày hiện tại
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

    const toDateInput = document.getElementById('to-date');
    const fromDateInput = document.getElementById('from-date');

    // Chuyển local time sang định dạng YYYY-MM-DD
    const formatYMD = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    toDateInput.value = formatYMD(today);
    fromDateInput.value = formatYMD(firstDay);

    currentFilter.fromDate = fromDateInput.value;
    currentFilter.toDate = toDateInput.value;
}

function formatCurrency(amount) {
    if (amount == null) amount = 0;
    return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        minimumFractionDigits: 0
    }).format(amount);
}

function formatNumber(num) {
    if (num == null) num = 0;
    return new Intl.NumberFormat('vi-VN').format(num);
}

function truncateText(text, maxLength) {
    if (typeof text !== 'string') return text;
    if (text.length > maxLength) {
        return text.substring(0, maxLength) + '...';
    }
    return text;
}

function normalizeImageUrl(rawUrl) {
    if (!rawUrl) return '';
    const trimmed = String(rawUrl).trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed)) return trimmed;

    let clean = trimmed.replace(/\\/g, '/');
    clean = clean.replace(/^\.?\//, '');
    clean = clean.replace(/^.*src\/assets\//i, 'Assets/');
    clean = clean.replace(/^src\/assets\//i, 'Assets/');
    clean = clean.replace(/^\/+/, '');

    return `${BASE_URL}/${clean}`;
}

// ========== API INTEGRATION ==========
async function fetchCategories() {
    try {
        const token = sessionStorage.getItem('authToken');
        const headers = { 'accept': '*/*' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(CATEGORIES_ENDPOINT, { headers });
        if (!response.ok) throw new Error('Cannot fetch categories');

        const json = await response.json();
        if (json.success && Array.isArray(json.data)) {
            allCategories = json.data;
            populateCategorySelect();
        }
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

function populateCategorySelect() {
    const select = document.getElementById('category-select');
    if (!select) return;

    select.innerHTML = '<option value="all">Tất cả danh mục</option>' + 
        allCategories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
}

async function fetchAndRenderReport() {
    const fromDate = document.getElementById('from-date').value;
    const toDate = document.getElementById('to-date').value;
    const sortSelect = document.getElementById('sort-select').value;
    const categoryId = document.getElementById('category-select').value;

    if (!fromDate || !toDate) {
        showError("Vui lòng chọn từ ngày và đến ngày");
        return;
    }

    const dateRangeValid = new Date(fromDate) <= new Date(toDate);
    if (!dateRangeValid) {
        showError('Khoảng ngày không hợp lệ: Từ ngày phải nhỏ hơn hoặc bằng Đến ngày.');
        return;
    }

    // Determine actual sort_by for API
    let apiSortBy = 'desc';
    if (sortSelect === 'asc' || sortSelect === 'top_5_low') {
        apiSortBy = 'asc';
    }

    currentFilter = { fromDate, toDate, categoryId, sortBy: sortSelect };

    const url = new URL(PRODUCT_REPORTS_ENDPOINT);
    url.searchParams.append('from_date', fromDate);
    url.searchParams.append('to_date', toDate);
    url.searchParams.append('sort_by', apiSortBy);
    url.searchParams.append('dateRangeValid', String(dateRangeValid));
    if (categoryId !== 'all') {
        url.searchParams.append('category_id', categoryId);
    }

    try {
        hideError();
        const token = sessionStorage.getItem('authToken');
        const headers = { 'accept': '*/*' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch(url.toString(), { headers });
        
        // Cố gắng parse JSON để lấy message của backend ngay cả khi bị lỗi 400
        let json;
        try {
            json = await response.json();
        } catch (e) {
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        }

        if (!response.ok) {
            const apiError = new Error((json && json.message) ? json.message : `HTTP error! status: ${response.status}`);
            apiError.status = response.status;
            throw apiError;
        }
        
        if (json.success && json.data) {
            rawProductDetails = json.data.details || [];
            filterSummaryMap = json.data.summary || null;
            applyLocalFilterAndRender();
        } else {
            rawProductDetails = [];
            filterSummaryMap = null;
            applyLocalFilterAndRender();
        }
    } catch (error) {
        console.error('Lỗi khi tải dữ liệu báo cáo:', error);

        showError(error.message || 'Không thể tải dữ liệu báo cáo. Xin thử lại sau.');
        rawProductDetails = [];
        filterSummaryMap = null;
        applyLocalFilterAndRender();
    }
}

// ========== FILTER & SORT ==========
function applyFilter(event) {
    if (event) event.preventDefault();
    fetchAndRenderReport();
}

function applyLocalFilterAndRender() {
    let filteredProducts = [...rawProductDetails];

    // Category filter is handled by backend via category_id query param.

    // Local Top 5 Filter
    if (currentFilter.sortBy === 'top_5_high' || currentFilter.sortBy === 'top_5_low') {
        filteredProducts = filteredProducts.slice(0, 5);
    }

    updateKpis();
    updateTable(filteredProducts);
}

// ========== UI RENDER FUNCTIONS ==========
function updateKpis() {
    let totalVolume = 0;
    let totalRevenue = 0;
    let bestSellerQty = 'N/A';
    let bestSellerRev = 'N/A';

    if (filterSummaryMap) {
        totalVolume = filterSummaryMap.totalVolume || 0;
        totalRevenue = filterSummaryMap.totalRevenue || 0;
        bestSellerQty = filterSummaryMap.bestSellerQty || 'N/A';
        bestSellerRev = filterSummaryMap.bestSellerRev || 'N/A';
    }

    document.getElementById('kpi-volume').textContent = formatNumber(totalVolume);
    document.getElementById('kpi-revenue').textContent = formatCurrency(totalRevenue) ;
    document.getElementById('kpi-best-seller').textContent = truncateText(bestSellerQty, 20);
    document.getElementById('kpi-best-seller').title = bestSellerQty;
    document.getElementById('kpi-highest-revenue').textContent = truncateText(bestSellerRev, 20);
    document.getElementById('kpi-highest-revenue').title = bestSellerRev;
}

function updateTable(productsToRender) {
    const tbody = document.getElementById('table-body');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (!productsToRender || productsToRender.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center">Không có dữ liệu trong khoảng thời gian này.</td></tr>`;
        return;
    }

    productsToRender.forEach((product, index) => {
        const percent = product.percent || 0;
        const placeholderImg = PLACEHOLDER_IMG;
        const imgUrl = normalizeImageUrl(product.imageUrl) || placeholderImg;

        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="text-center">${index + 1}</td>
            <td>
                <div class="product-info-cell" style="display: flex; align-items: center; gap: 10px;">
                    <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(product.productName)}" style="width: 40px; height: 40px; object-fit: cover; border-radius: 4px; border: 1px solid #ddd;" onerror="this.src='${placeholderImg}'">
                    <span>${escapeHtml(product.productName || '-')}</span>
                </div>
            </td>
            <td class="text-center"><span class="badge-cat">${escapeHtml(product.categoryName || '-')}</span></td>
            <td class="text-right">${formatNumber(product.totalQuantity || 0)}</td>
            <td class="text-right bold">${formatCurrency(product.totalRevenue || 0)} đ</td>
            <td class="text-left">
                <div class="progress-wrapper">
                    <span class="progress-text">${percent.toFixed(1)}%</span>
                    <div class="progress-bar-bg" style="width: 100%; max-width: 100px; background: #e0e0e0; border-radius: 4px; height: 8px; margin-top: 5px;">
                        <div class="progress-bar-fill" style="width: ${percent}%; background: #27ae60; height: 100%; border-radius: 4px;"></div>
                    </div>
                </div>
            </td>
            <td class="text-right">${formatCurrency(product.avgPrice || 0)} đ</td>
        `;
        tbody.appendChild(row);
    });
}

function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showError(message) {
    const errDiv = document.getElementById('error-alert');
    const errMsg = document.getElementById('error-message');
    if (errDiv && errMsg) {
        errMsg.textContent = message;
        errDiv.style.display = 'flex';
    }
}

function hideError() {
    const errDiv = document.getElementById('error-alert');
    if (errDiv) errDiv.style.display = 'none';
}

// ========== EVENT LISTENERS ==========
function setupEventListeners() {
    // Form lọc
    const form = document.querySelector('.filter-form');
    if (form) {
        form.addEventListener('submit', applyFilter);
    }

    // Chỉ cập nhật state khi đổi Category; việc lọc chỉ chạy khi submit form.
    document.getElementById('category-select')?.addEventListener('change', () => {
        currentFilter.categoryId = document.getElementById('category-select').value;
    });

    // Chỉ cập nhật state khi đổi Sort; việc lọc chỉ chạy khi submit form.
    document.getElementById('sort-select')?.addEventListener('change', () => {
        currentFilter.sortBy = document.getElementById('sort-select').value;
    });
}

// ========== EXPORT EXCEL ==========
function exportExcel() {
    alert('Chức năng xuất Excel đang được nâng cấp!');
}

// ========== EXPOSE FUNCTIONS TO GLOBAL SCOPE ==========
window.toggleSidebar = toggleSidebar;
window.applyFilter = applyFilter;
window.exportExcel = exportExcel;
