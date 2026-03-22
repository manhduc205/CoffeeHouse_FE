/**
 * Reports.js - Frontend Logic for Reports (Display-only)
 */

const API_BASE_URL = 'http://localhost:8080/api';
const REPORTS_ENDPOINT = `${API_BASE_URL}/reports`;

let allReports = [];

document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    setDefaultDates();
    fetchAndRenderReports();
});

function initializeEventListeners() {
    document.getElementById('btnFilter')?.addEventListener('click', handleFilter);
    document.getElementById('btnExportExcel')?.addEventListener('click', handleExportExcel);
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);
}

function setDefaultDates() {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

    document.getElementById('fromDate').valueAsDate = firstDay;
    document.getElementById('toDate').valueAsDate = today;
}

async function fetchAndRenderReports() {
    try {
        const response = await fetch(REPORTS_ENDPOINT);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        allReports = await response.json();
        renderTable(allReports);
        updateSummaryCards(allReports);
    } catch (error) {
        console.error('Error fetching reports:', error);
        showTableEmpty();
    }
}

function handleFilter() {
    const fromDate = document.getElementById('fromDate').value;
    const toDate = document.getElementById('toDate').value;

    if (!fromDate || !toDate) {
        alert('Vui lòng chọn cả hai ngày!');
        return;
    }

    const filtered = allReports.filter(report => {
        const reportDate = new Date(report.period);
        const from = new Date(fromDate);
        const to = new Date(toDate);
        return reportDate >= from && reportDate <= to;
    });

    renderTable(filtered);
    updateSummaryCards(filtered);
}

function renderTable(reports) {
    const tbody = document.getElementById('reportsTableBody');
    if (!reports || reports.length === 0) {
        tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="6" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có dữ liệu báo cáo!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = reports.map((report, index) => {
        const avgValue = report.totalOrders > 0 ? report.totalRevenue / report.totalOrders : 0;
        return `
            <tr>
                <td>${index + 1}</td>
                <td>${formatPeriod(report.period)}</td>
                <td class="td-currency">${formatCurrency(report.totalRevenue)}</td>
                <td>${report.totalOrders}</td>
                <td>${report.totalCustomers}</td>
                <td class="td-currency">${formatCurrency(avgValue)}</td>
            </tr>
        `;
    }).join('');
}

function showTableEmpty() {
    document.getElementById('reportsTableBody').innerHTML = `
        <tr id="emptyState">
            <td colspan="6" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có dữ liệu báo cáo!
            </td>
        </tr>
    `;
}

function updateSummaryCards(reports) {
    if (!reports || reports.length === 0) {
        document.getElementById('totalRevenue').textContent = '0 ₫';
        document.getElementById('totalOrders').textContent = '0';
        document.getElementById('totalCustomers').textContent = '0';
        document.getElementById('avgOrderValue').textContent = '0 ₫';
        return;
    }

    const totalRevenue = reports.reduce((sum, r) => sum + (r.totalRevenue || 0), 0);
    const totalOrders = reports.reduce((sum, r) => sum + (r.totalOrders || 0), 0);
    const totalCustomers = reports.reduce((sum, r) => sum + (r.totalCustomers || 0), 0);
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    document.getElementById('totalRevenue').textContent = formatCurrency(totalRevenue);
    document.getElementById('totalOrders').textContent = totalOrders;
    document.getElementById('totalCustomers').textContent = totalCustomers;
    document.getElementById('avgOrderValue').textContent = formatCurrency(avgOrderValue);
}

function handleExportExcel() {
    alert('Chức năng xuất Excel sẽ được triển khai sớm!');
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('collapsed');
}

function formatPeriod(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${year}`;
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
