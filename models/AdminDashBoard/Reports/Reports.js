import { fetchWithAuth } from '../../../utils/api.js';

const API = {
  revenue: '/product-report/revenue',
  completedOrders: '/product-report/completed-orders',
  inventoryExpense: '/product-report/inventory-expense',
  salaryExpense: '/product-report/salary-expense',
  employees: '/employees',
  inventoryImports: '/inventory-imports'
};

const DETAIL_CONFIG = {
  revenue: { id: 'revenueDetail', loader: loadRevenueDetails },
  employee: { id: 'employeeDetail', loader: loadEmployeeDetails },
  inventory: { id: 'inventoryDetail', loader: loadInventoryDetails }
};

function initReportsPage() {
  bindEvents();
  setDefaultDates();
  loadSummary();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initReportsPage);
} else {
  initReportsPage();
}

function bindEvents() {
  const dateFilterForm = document.getElementById('dateFilterForm');
  const btnRefresh = document.getElementById('btnRefresh');
  const linkRevenue = document.getElementById('linkRevenue');
  const linkSalary = document.getElementById('linkSalary');
  const linkInventory = document.getElementById('linkInventory');
  const btnCloseRevenue = document.getElementById('btnCloseRevenue');
  const btnCloseEmployee = document.getElementById('btnCloseEmployee');
  const btnCloseInventory = document.getElementById('btnCloseInventory');

  if (dateFilterForm) {
    dateFilterForm.addEventListener('submit', handleFilter);
  }

  if (btnRefresh) {
    btnRefresh.addEventListener('click', handleRefresh);
  }

  if (linkRevenue) {
    linkRevenue.addEventListener('click', function(event) {
      event.preventDefault();
      openDetail('revenue');
    });
  }

  if (linkSalary) {
    linkSalary.addEventListener('click', function(event) {
      event.preventDefault();
      openDetail('employee');
    });
  }

  if (linkInventory) {
    linkInventory.addEventListener('click', function(event) {
      event.preventDefault();
      openDetail('inventory');
    });
  }

  if (btnCloseRevenue) {
    btnCloseRevenue.addEventListener('click', function() {
      hideDetail('revenue');
    });
  }

  if (btnCloseEmployee) {
    btnCloseEmployee.addEventListener('click', function() {
      hideDetail('employee');
    });
  }

  if (btnCloseInventory) {
    btnCloseInventory.addEventListener('click', function() {
      hideDetail('inventory');
    });
  }
}

function setDefaultDates() {
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
  const fromDate = document.getElementById('from_date');
  const toDate = document.getElementById('to_date');

  if (fromDate) fromDate.valueAsDate = firstDay;
  if (toDate) toDate.valueAsDate = today;
}

function getDateRange() {
  const fromDate = document.getElementById('from_date')?.value || '';
  const toDate = document.getElementById('to_date')?.value || '';
  return { startDate: fromDate, endDate: toDate };
}

function validateDateRange() {
  const { startDate, endDate } = getDateRange();

  if (!startDate || !endDate) {
    alert('Vui lòng chọn đầy đủ khoảng thời gian!');
    return false;
  }

  if (new Date(startDate) > new Date(endDate)) {
    alert('Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc!');
    return false;
  }

  return true;
}

function buildUrl(url, params = {}) {
  const query = new URLSearchParams(params).toString();
  return query ? `${url}?${query}` : url;
}

function openDetail(type) {
  showDetail(type);
  DETAIL_CONFIG[type].loader();
}

function showDetail(type) {
  Object.keys(DETAIL_CONFIG).forEach(function(key) {
    const section = document.getElementById(DETAIL_CONFIG[key].id);
    if (section) {
      section.style.display = key === type ? 'block' : 'none';
    }
  });
}

function hideDetail(type) {
  const section = document.getElementById(DETAIL_CONFIG[type].id);
  if (section) {
    section.style.display = 'none';
  }
}

function reloadOpenedDetail() {
  Object.keys(DETAIL_CONFIG).forEach(function(key) {
    const section = document.getElementById(DETAIL_CONFIG[key].id);
    if (section && section.style.display === 'block') {
      DETAIL_CONFIG[key].loader();
    }
  });
}

async function loadSummary() {
  if (!validateDateRange()) return;

  const { startDate, endDate } = getDateRange();

  try {
    const [revenueRes, inventoryRes, salaryRes] = await Promise.all([
      fetchReport(API.revenue, { startDate, endDate }, { totalRevenue: 0 }),
      fetchReport(API.inventoryExpense, { startDate, endDate }, { inventoryExpense: 0 }),
      fetchReport(API.salaryExpense, { startDate, endDate }, { totalSalaryExpense: 0 })
    ]);

    const totalRevenue = Number(revenueRes.totalRevenue || 0);
    const totalInventory = Number(inventoryRes.inventoryExpense || 0);
    const totalSalary = Number(salaryRes.totalSalaryExpense || 0);
    const totalExpense = totalInventory + totalSalary;
    const totalProfit = totalRevenue - totalExpense;

    updateSummary({ totalRevenue, totalInventory, totalSalary, totalExpense, totalProfit });
  } catch (error) {
    console.error('Error loading summary:', error);
    alert('Có lỗi khi tải dữ liệu báo cáo!');
  }
}

async function fetchReport(url, params, fallback) {
  try {
    const response = await fetchWithAuth(buildUrl(url, params));
    return response?.data || response || fallback;
  } catch (error) {
    console.error(`Error fetching ${url}:`, error);
    return fallback;
  }
}

function updateSummary(data) {
  setText('totalRevenue', formatCurrency(data.totalRevenue));
  setText('totalSalary', formatCurrency(data.totalSalary));
  setText('totalInventory', formatCurrency(data.totalInventory));
  setText('totalExpense', formatCurrency(data.totalExpense));
  setText('totalProfit', formatCurrency(data.totalProfit));
  updateProfitStyle(data.totalProfit);
}

function updateProfitStyle(profit) {
  const profitIcon = document.getElementById('profitIcon');
  const profitCard = document.getElementById('profitCard');
  if (!profitIcon || !profitCard) return;

  profitIcon.textContent = profit >= 0 ? '💚' : '💔';
  profitCard.classList.toggle('card-profit', profit >= 0);
  profitCard.classList.toggle('card-loss', profit < 0);
}

async function loadRevenueDetails() {
  const tbody = document.getElementById('revenueTableBody');
  if (!tbody || !validateDateRange()) return;

  showLoading(tbody, 5);

  try {
    const orders = extractListData(await fetchWithAuth(buildUrl(API.completedOrders, getDateRange())));
    renderRows(tbody, orders, 5, '📭 Không có đơn hàng hoàn thành nào trong khoảng này', createRevenueRow);
  } catch (error) {
    showError(tbody, 5, error);
  }
}

async function loadEmployeeDetails() {
  const tbody = document.getElementById('employeeTableBody');
  if (!tbody) return;

  showLoading(tbody, 5);

  try {
    const employees = extractListData(await fetchWithAuth(API.employees));
    renderRows(tbody, employees, 5, '📭 Không có nhân viên nào', createEmployeeRow);
  } catch (error) {
    showError(tbody, 5, error);
  }
}

async function loadInventoryDetails() {
  const tbody = document.getElementById('inventoryTableBody');
  if (!tbody || !validateDateRange()) return;

  showLoading(tbody, 6);

  try {
    const imports = extractListData(await fetchWithAuth(buildUrl(API.inventoryImports, getDateRange())));
    renderRows(tbody, imports, 6, '📭 Không có phiếu nhập nào trong khoảng này', createInventoryRow);
  } catch (error) {
    showError(tbody, 6, error);
  }
}

function createRevenueRow(order) {
  return `
    <tr>
      <td>#${escapeHtml(order.orderCode || order.id || '-')}</td>
      <td>${escapeHtml(order.orderType || '-')}</td>
      <td><span style="color: green; font-weight: bold;">${escapeHtml(order.status || 'COMPLETED')}</span></td>
      <td>${formatDate(order.createdAt || order.created_at)}</td>
      <td class="td-currency">${formatCurrency(order.totalAmount || order.total_amount || 0)}</td>
    </tr>`;
}

function createEmployeeRow(employee) {
  const role = employee.roleName || employee.role || 'N/A';

  return `
    <tr>
      <td>${escapeHtml(employee.id || '-')}</td>
      <td>${escapeHtml(employee.fullName || employee.fullname || employee.name || '-')}</td>
      <td><span class="role-badge ${escapeHtml(role)}">${escapeHtml(role)}</span></td>
      <td class="td-currency">${formatCurrency(employee.salary || employee.luong || 0)}</td>
      <td>${formatDate(employee.hireDate || employee.createdAt || employee.created_at)}</td>
    </tr>`;
}

function createInventoryRow(item) {
  return `
    <tr>
      <td>${escapeHtml(item.id || '-')}</td>
      <td>${escapeHtml(item.ingredientName || item.ingredient_name || '-')}</td>
      <td>${formatNumber(item.importQuantity || item.import_quantity || 0)}</td>
      <td>${escapeHtml(item.ingredientUnit || item.unit || '-')}</td>
      <td class="td-currency">${formatCurrency(item.totalCost || item.total_cost || 0)}</td>
      <td>${formatDate(item.importDate || item.import_date)}</td>
    </tr>`;
}

function renderRows(tbody, data, colspan, emptyMessage, createRow) {
  if (!data.length) {
    tbody.innerHTML = `<tr><td colspan="${colspan}" style="text-align: center; padding: 20px;">${emptyMessage}</td></tr>`;
    return;
  }

  tbody.innerHTML = data.map(createRow).join('');
}

function showLoading(tbody, colspan) {
  tbody.innerHTML = `<tr><td colspan="${colspan}" style="text-align: center; padding: 20px;">Đang tải dữ liệu...</td></tr>`;
}

function showError(tbody, colspan, error) {
  console.error(error);
  tbody.innerHTML = `<tr><td colspan="${colspan}" style="text-align: center; padding: 20px; color: red;">Lỗi tải dữ liệu</td></tr>`;
}

function handleFilter(event) {
  event.preventDefault();
  if (!validateDateRange()) return;

  loadSummary();
  reloadOpenedDetail();
}

function handleRefresh() {
  setDefaultDates();
  loadSummary();
  reloadOpenedDetail();
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) {
    element.textContent = value;
  }
}

function extractListData(response) {
  const data = response?.data || response;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  if (Array.isArray(data?.orders)) return data.orders;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.details)) return data.details;
  return [];
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    minimumFractionDigits: 0
  }).format(Number(amount) || 0);
}

function formatNumber(number) {
  return new Intl.NumberFormat('vi-VN').format(Number(number) || 0);
}

function formatDate(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return value.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
