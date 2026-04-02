/**
 * InventoryCheckMonth.js - Frontend Logic for Inventory Loss Report by Date Range
 */

import { fetchWithAuth } from '../../../utils/api.js';

const REPORT_ENDPOINT = '/inventory-checks/report/by-date-range';
const CHECKS_ENDPOINT = '/inventory-checks';
const EMPTY_TABLE_HTML = `
    <tr id="emptyState">
        <td colspan="5" style="padding: 40px; text-align: center; color: #999;">
            📭 Không có dữ liệu kiểm kho!
        </td>
    </tr>
`;

let allInventoryRows = [];
let currentFromDate = '';
let currentToDate = '';

const inventoryCheckApi = {
    async getLossReportByDateRange(dateRange) {
        const query = buildDateRangeQuery(dateRange);
        const response = await fetchWithAuth(`${REPORT_ENDPOINT}?${query}`);
        return extractSummaryData(response);
    },

    async getAllChecks() {
        const response = await fetchWithAuth(CHECKS_ENDPOINT);
        return extractSummaryData(response);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    initializeDefaultDateRange();
    fetchAndRenderMonthSummaries();
});

function initializeEventListeners() {
    document.getElementById('btnSearch')?.addEventListener('click', handleSearch);
    document.getElementById('btnRefresh')?.addEventListener('click', handleRefresh);
    document.getElementById('searchInput')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleSearch();
    });
    document.getElementById('from_date')?.addEventListener('change', handleSearch);
    document.getElementById('to_date')?.addEventListener('change', handleSearch);
    document.getElementById('fromDate')?.addEventListener('change', handleSearch);
    document.getElementById('toDate')?.addEventListener('change', handleSearch);
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);
}

function initializeDefaultDateRange(force = false) {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

    currentFromDate = formatDateInput(firstDay);
    currentToDate = formatDateInput(today);

    const fromEl = getDateInputElement('from');
    const toEl = getDateInputElement('to');

    if (fromEl && (force || !fromEl.value)) fromEl.value = currentFromDate;
    if (toEl && (force || !toEl.value)) toEl.value = currentToDate;
}

async function fetchAndRenderMonthSummaries(keyword = '') {
    try {
        const dateRange = getDateRangeFilters();
        const validationMessage = validateDateRange(dateRange);
        if (validationMessage) {
            alert(validationMessage);
            return;
        }

        const normalizedRows = await fetchReportRowsWithFallback(dateRange);

        allInventoryRows = applyKeywordFilter(normalizedRows, keyword);
        renderTable(allInventoryRows);
        updateTotalCount(allInventoryRows.length);
    } catch (error) {
        console.error('Error fetching inventory report:', error);
        alert('Không thể tải báo cáo. Vui lòng kiểm tra endpoint backend hoặc thử lại!');
        showTableEmpty();
        updateTotalCount(0);
    }
}

function validateDateRange(dateRange) {
    if (!dateRange.fromDate || !dateRange.toDate) {
        return 'Vui lòng chọn đầy đủ từ ngày và đến ngày!';
    }

    if (new Date(dateRange.fromDate) > new Date(dateRange.toDate)) {
        return 'Từ ngày phải nhỏ hơn hoặc bằng đến ngày!';
    }

    return '';
}

async function fetchReportRowsWithFallback(dateRange) {
    try {
        const reportRows = await inventoryCheckApi.getLossReportByDateRange(dateRange);
        return normalizeRowsForDailyTable(reportRows);
    } catch (error) {
        if (!isMissingEndpointError(error)) {
            throw error;
        }
    }

    const checks = await inventoryCheckApi.getAllChecks();
    return aggregateDailyRowsFromChecks(checks, dateRange);
}

function isMissingEndpointError(error) {
    const message = String(error?.message || '').toLowerCase();
    return (
        message.includes('no static resource') ||
        message.includes('nosuch') ||
        message.includes('404') ||
        message.includes('not found')
    );
}

function renderTable(rows) {
    const tbody = document.getElementById('monthsTableBody');
    if (!tbody) return;

    if (!rows || rows.length === 0) {
        tbody.innerHTML = EMPTY_TABLE_HTML;
        return;
    }

    tbody.innerHTML = rows.map((row) => {
        const difference = Number(row.totalDifference || 0);
        const diffClass = difference < 0 ? 'negative' : difference > 0 ? 'positive' : 'zero';

        return `
            <tr>
                <td class="ingredient-name">${escapeHtml(row.ingredient || '-')}</td>
                <td class="date-col">${formatDisplayDate(row.checkDate)}</td>
                <td class="quantity-col">${formatNumber(row.totalTheory || 0)}</td>
                <td class="quantity-col">${formatNumber(row.totalActual || 0)}</td>
                <td class="difference-col ${diffClass}">${formatSignedNumber(difference)}</td>
            </tr>
        `;
    }).join('');
}

function showTableEmpty() {
    const tbody = document.getElementById('monthsTableBody');
    if (!tbody) return;

    tbody.innerHTML = EMPTY_TABLE_HTML;
}

function updateTotalCount(count) {
    const totalEl = document.getElementById('totalMonths');
    if (totalEl) totalEl.textContent = count;
}

function handleSearch() {
    const keyword = document.getElementById('searchInput')?.value?.trim() || '';
    fetchAndRenderMonthSummaries(keyword);
}

function handleRefresh() {
    const searchInput = document.getElementById('searchInput');
    if (searchInput) searchInput.value = '';
    initializeDefaultDateRange(true);
    fetchAndRenderMonthSummaries();
}

function handleExportExcel() {
    if (!allInventoryRows.length) {
        alert('Không có dữ liệu để xuất!');
        return;
    }

    const headers = ['Nguyên liệu', 'Ngày kiểm kho', 'Tổng lý thuyết', 'Tổng thực tế', 'Tổng chênh lệch'];
    const rows = allInventoryRows.map((row) => [
        row.ingredient || '',
        formatDisplayDate(row.checkDate),
        formatNumber(row.totalTheory || 0),
        formatNumber(row.totalActual || 0),
        formatSignedNumber(Number(row.totalDifference || 0))
    ]);

    const csvContent = [headers, ...rows]
        .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const objectUrl = URL.createObjectURL(blob);
    link.href = objectUrl;
    link.download = `bao-cao-that-thoat-${currentFromDate}-den-${currentToDate}.csv`;
    link.click();
    URL.revokeObjectURL(objectUrl);
}

function toggleSidebar() {
    document.getElementById('sidebar')?.classList.toggle('collapsed');
}

function formatNumber(num) {
    return new Intl.NumberFormat('vi-VN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(Number(num || 0));
}

function formatSignedNumber(num) {
    const value = Number(num || 0);
    const formatted = formatNumber(Math.abs(value));
    if (value > 0) return `+${formatted}`;
    if (value < 0) return `-${formatted}`;
    return '0.00';
}

function formatDisplayDate(dateValue) {
    if (!dateValue) return '-';
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return '-';

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
}

function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function extractSummaryData(response) {
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.data)) return response.data;
    if (Array.isArray(response?.content)) return response.content;
    return [];
}

function aggregateDailyRowsFromChecks(checks, dateRange) {
    const from = new Date(`${dateRange.fromDate}T00:00:00`);
    const to = new Date(`${dateRange.toDate}T23:59:59`);
    const grouped = new Map();

    (checks || []).forEach((check) => {
        const checkedAt = check?.checkedAt ? new Date(check.checkedAt) : null;
        if (!checkedAt || Number.isNaN(checkedAt.getTime())) return;
        if (checkedAt < from || checkedAt > to) return;

        const dateKey = formatDateInput(checkedAt);
        const key = `${check.ingredient || ''}-${dateKey}`;

        if (!grouped.has(key)) {
            grouped.set(key, {
                id: key,
                ingredient: check.ingredient || '-',
                checkDate: dateKey,
                totalTheory: 0,
                totalActual: 0,
                totalDifference: 0
            });
        }

        const row = grouped.get(key);
        row.totalTheory += Number(check.theoryQuantity || 0);
        row.totalActual += Number(check.actualQuantity || 0);
        row.totalDifference += Number(check.difference || 0);
    });

    return sortRowsByDateAndIngredient(Array.from(grouped.values()));
}

function normalizeRowsForDailyTable(data) {
    const rows = (data || []).map((item) => ({
        id: item.id || `${item.ingredient || ''}-${item.checkDate || item.checkedAt || ''}`,
        ingredient: item.ingredient || '-',
        checkDate: item.checkDate || item.checkedAt || null,
        totalTheory: Number(item.totalTheory ?? item.theoryQuantity ?? 0),
        totalActual: Number(item.totalActual ?? item.actualQuantity ?? 0),
        totalDifference: Number(item.totalDifference ?? item.difference ?? 0)
    }));

    return sortRowsByDateAndIngredient(rows);
}

function sortRowsByDateAndIngredient(rows) {
    return rows.sort((a, b) => {
        const aDate = a.checkDate ? new Date(a.checkDate) : new Date(0);
        const bDate = b.checkDate ? new Date(b.checkDate) : new Date(0);

        if (aDate.getTime() === bDate.getTime()) {
            return a.ingredient.localeCompare(b.ingredient, 'vi');
        }

        return bDate - aDate;
    });
}

function applyKeywordFilter(rows, keyword) {
    const keywordLower = (keyword || '').trim().toLowerCase();
    if (!keywordLower) return rows;

    return rows.filter((item) => {
        const ingredientText = (item.ingredient || '').toLowerCase();
        const dateText = formatDisplayDate(item.checkDate).toLowerCase();
        return ingredientText.includes(keywordLower) || dateText.includes(keywordLower);
    });
}

function getDateInputElement(type) {
    if (type === 'from') {
        return document.getElementById('from_date') || document.getElementById('fromDate');
    }
    return document.getElementById('to_date') || document.getElementById('toDate');
}

function getDateRangeFilters() {
    const fromEl = getDateInputElement('from');
    const toEl = getDateInputElement('to');

    const fromDate = (fromEl?.value || currentFromDate || '').trim();
    const toDate = (toEl?.value || currentToDate || '').trim();

    currentFromDate = fromDate;
    currentToDate = toDate;

    return { fromDate, toDate };
}

function buildDateRangeQuery(dateRange) {
    const params = new URLSearchParams({
        from_date: dateRange.fromDate,
        to_date: dateRange.toDate
    });

    return params.toString();
}

function formatDateInput(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
