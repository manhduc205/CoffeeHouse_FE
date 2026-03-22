/**
 * InventoryCheckMonth.js - Frontend Logic for Monthly Inventory Check Summary (Display-only)
 */

const API_BASE_URL = 'http://localhost:8080/api';
const CHECK_MONTH_ENDPOINT = `${API_BASE_URL}/inventory-check-month`;

let allMonthSummaries = [];

document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    fetchAndRenderMonthSummaries();
});

function initializeEventListeners() {
    document.getElementById('btnSearch')?.addEventListener('click', handleSearch);
    document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);
}

async function fetchAndRenderMonthSummaries(keyword = '') {
    try {
        let url = CHECK_MONTH_ENDPOINT;
        if (keyword.trim()) {
            url += `?search=${encodeURIComponent(keyword)}`;
        }
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        allMonthSummaries = await response.json();
        renderTable(allMonthSummaries);
        updateTotalCount(allMonthSummaries.length);
    } catch (error) {
        console.error('Error fetching month summaries:', error);
        showTableEmpty();
        updateTotalCount(0);
    }
}

function renderTable(summaries) {
    const tbody = document.getElementById('monthsTableBody');
    if (!summaries || summaries.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="8" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có dữ liệu tóm tắt!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = summaries.map((summary, index) => {
        const month = (summary.month || 1).toString().padStart(2, '0');
        const year = summary.year || new Date().getFullYear();
        const lostCount = summary.lostItemsCount || 0;
        const lossValue = summary.itemsValue || 0;

        const status = lostCount > 0 ? 'loss' : 'ok';
        const statusClass = `status-${status}`;
        const statusText = lostCount > 0 ? '⚠️ Có mất mát' : '✅ Bình thường';

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${month}</td>
                <td>${year}</td>
                <td>${(summary.totalDifference || 0).toFixed(2)}</td>
                <td>${lostCount}</td>
                <td class="currency">${formatCurrency(lossValue)}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>
                    <button class="btn-view" onclick="handleViewDetails(${summary.id})" title="Chi tiết">👁️ Xem</button>
                </td>
            </tr>
        `;
    }).join('');
}

function showTableEmpty() {
    document.getElementById('monthsTableBody').innerHTML = `
        <tr id="emptyState">
            <td colspan="8" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có dữ liệu tóm tắt!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
    document.getElementById('totalMonths').textContent = count;
}

function handleViewDetails(monthId) {
    alert(`Chi tiết kiểm kho tháng ${monthId} sẽ được triển khai sớm!`);
}

function handleSearch() {
    const keyword = document.getElementById('searchInput').value.trim();
    fetchAndRenderMonthSummaries(keyword);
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
