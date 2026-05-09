import { fetchWithAuth } from '../../../utils/api.js';
import { exportToExcel, formatDateVN } from '../../../utils/excel.js';
import { notifyFromApi, notifyMessage } from '../../../utils/notification.js';

const API_URL = '/employees';
const ROLES_API = '/roles';
const PHONE_REGEX = /^\d{10,11}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let employees = [];
let roles = [];
let editingEmployee = null;
let searchKeyword = '';

const getName = (emp) => emp.fullName || emp.fullname || emp.name || '';
const getPhone = (emp) => {
  const usernameAsPhone = (emp?.username && /^\d{9,11}$/.test(emp.username)) ? emp.username : '';
  const rawPhone = emp?.phoneNumber ?? emp?.phone ?? usernameAsPhone;
  if (!rawPhone) return '';
  const digits = String(rawPhone).replace(/\D/g, '');
  return digits.length === 9 ? `0${digits}` : digits;
};

const normalizeText = (text = '') =>
  String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();

const escapeHtml = (value = '') =>
  value.toString().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

const formatCurrency = (value) => {
  const num = parseFloat(value);
  if (isNaN(num)) return '0 VND';
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', minimumFractionDigits: 0 }).format(num);
};

const formatDate = (dateString) => {
  if (!dateString) return '-';
  try {
    return new Date(dateString).toLocaleDateString('vi-VN', { year: 'numeric', month: '2-digit', day: '2-digit' });
  } catch {
    return dateString;
  }
};

const formatDateForInput = (dateString) => {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  } catch {
    return '';
  }
};

function initEmployeesPage() {
  bindEvents();
  loadRoles();
  loadEmployees();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initEmployeesPage);
} else {
  initEmployeesPage();
}

function bindEvents() {
  const btnAddEmployee = document.getElementById('btnAddEmployee');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const btnCancelModal = document.getElementById('btnCancelModal');
  const employeeForm = document.getElementById('employeeForm');
  const btnSearch = document.getElementById('btnSearch');
  const btnExportExcel = document.getElementById('btnExportExcel');
  const sidebarToggle = document.getElementById('sidebarToggle');
  const searchInput = document.getElementById('searchInput');
  const employeeModal = document.getElementById('employeeModal');

  if (btnAddEmployee) {
    btnAddEmployee.addEventListener('click', function() {
      openModal('add');
    });
  }

  if (btnCloseModal) {
    btnCloseModal.addEventListener('click', closeModal);
  }

  if (btnCancelModal) {
    btnCancelModal.addEventListener('click', closeModal);
  }

  if (employeeForm) {
    employeeForm.addEventListener('submit', saveEmployee);
  }

  if (btnSearch) {
    btnSearch.addEventListener('click', searchEmployees);
  }

  if (btnExportExcel) {
    btnExportExcel.addEventListener('click', exportEmployees);
  }

  if (sidebarToggle) {
    sidebarToggle.addEventListener('click', function() {
      const sidebar = document.getElementById('sidebar');
      if (sidebar) {
        sidebar.classList.toggle('collapsed');
      }
    });
  }

  if (searchInput) {
    searchInput.addEventListener('keypress', function(event) {
      if (event.key === 'Enter') {
        searchEmployees();
      }
    });
  }

  if (employeeModal) {
    employeeModal.addEventListener('click', function(event) {
      if (event.target.id === 'employeeModal') {
        closeModal();
      }
    });
  }
}

async function loadRoles() {
  try {
    const response = await fetchWithAuth(ROLES_API);
    roles = Array.isArray(response) ? response : response.data || [];
    renderRoleDropdown();
  } catch (error) {
    console.error('Error loading roles:', error);
  }
}

function renderRoleDropdown() {
  const select = document.getElementById('role');
  if (!select) return;

  select.innerHTML = '<option value="">-- Chọn vai trò --</option>' +
    roles.map(role => `<option value="${role.id || role}">${escapeHtml(role.name || role)}</option>`).join('');
}

async function loadEmployees() {
  try {
    const response = await fetchWithAuth(API_URL);
    let data = Array.isArray(response) ? response : response.data || response.content || [];

    // Sắp xếp theo ID giảm dần để giữ vị trí ổn định
    employees = data.sort((a, b) => Number(b.id) - Number(a.id));

    renderEmployees();
  } catch (error) {
    console.error('Error loading employees:', error);
    employees = [];
    renderEmployees();
  }
}

function renderEmployees() {
  const filteredEmployees = filterEmployees();
  renderTable(filteredEmployees);
  updateTotal(filteredEmployees.length);
}

function filterEmployees() {
  const keyword = normalizeText(searchKeyword);
  if (!keyword) return employees;
  return employees.filter((emp) => normalizeText(getName(emp)).includes(keyword));
}

function renderTable(data) {
  const tbody = document.getElementById('employeesTableBody');
  if (!tbody) return;

  if (!data.length) {
    tbody.innerHTML = `<tr id="emptyState"><td colspan="9" style="padding: 40px; text-align: center; color: #999;">📭 Không có nhân viên nào!</td></tr>`;
    return;
  }

  tbody.innerHTML = data.map((emp, index) => createEmployeeRow(emp, index)).join('');
}

function createEmployeeRow(emp, index) {
  const name = getName(emp);
  const salary = formatCurrency(emp.salary || 0);
  const hireDate = formatDate(emp.hireDate || emp.createdAt);
  const role = emp.roleName || emp.role || 'N/A';

  return `
    <tr>
      <td>${index + 1}</td>
      <td><strong>${escapeHtml(emp.username || '-')}</strong></td>
      <td>${escapeHtml(name)}</td>
      <td><span class="role-badge ${role}">${escapeHtml(role)}</span></td>
      <td>${escapeHtml(emp.email || '-')}</td>
      <td>${escapeHtml(getPhone(emp) || '-')}</td>
      <td><span class="salary-display">${salary}</span></td>
      <td><span class="date-display">${hireDate}</span></td>
      <td>
        <button class="btn-edit" onclick="window.openEmployeeModalById(${emp.id})" title="Sửa">✏️ Sửa</button>
        <button class="btn-delete" onclick="window.deleteEmployee(${emp.id}, '${escapeHtml(name)}')" title="Xóa">🗑️ Xóa</button>
      </td>
    </tr>`;
}

function updateTotal(total) {
  const totalElement = document.getElementById('totalEmployees');
  if (totalElement) {
    totalElement.textContent = total;
  }
}

function openEmployeeModalById(employeeId) {
  const employee = employees.find((item) => Number(item.id) === Number(employeeId));
  if (!employee) return notifyMessage('Không tìm thấy thông tin nhân viên!', 404);
  openModal('edit', employee);
}

function openModal(mode, employee = null) {
  const form = document.getElementById('employeeForm');
  const passwordField = document.getElementById('password');
  const modalTitle = document.getElementById('modalTitle');
  const employeeModal = document.getElementById('employeeModal');

  if (form) {
    form.reset();
  }

  if (modalTitle) {
    modalTitle.textContent = mode === 'add' ? 'Thêm nhân viên mới' : 'Sửa thông tin nhân viên';
  }

  if (mode === 'add') {
    editingEmployee = null;
    const employeeIdField = document.getElementById('employeeId');
    if (employeeIdField) {
      employeeIdField.value = '';
    }
    if (passwordField) {
      passwordField.required = true;
    }
  } else {
    editingEmployee = employee;
    const employeeIdField = document.getElementById('employeeId');
    const usernameField = document.getElementById('username');
    const fullnameField = document.getElementById('fullname');
    const emailField = document.getElementById('email');
    const phoneField = document.getElementById('phone');
    const roleField = document.getElementById('role');
    const salaryField = document.getElementById('salary');
    const createdAtField = document.getElementById('createdAt');
    const addressField = document.getElementById('address');

    if (employeeIdField) employeeIdField.value = employee.id || '';
    if (usernameField) usernameField.value = employee.username || '';
    if (fullnameField) fullnameField.value = getName(employee);
    if (emailField) emailField.value = employee.email || '';
    if (phoneField) phoneField.value = getPhone(employee);
    if (roleField) roleField.value = employee.roleId || employee.role || '';
    if (salaryField) salaryField.value = employee.salary || '';
    if (createdAtField) createdAtField.value = formatDateForInput(employee.hireDate || employee.createdAt);
    if (addressField) addressField.value = employee.address || '';
    if (passwordField) passwordField.required = false;
  }

  if (employeeModal) {
    employeeModal.classList.add('active');
  }
}

function closeModal() {
  const employeeModal = document.getElementById('employeeModal');
  const employeeForm = document.getElementById('employeeForm');

  if (employeeModal) {
    employeeModal.classList.remove('active');
  }

  if (employeeForm) {
    employeeForm.reset();
  }

  editingEmployee = null;
}

async function saveEmployee(event) {
  event.preventDefault();

  const employeeId = document.getElementById('employeeId')?.value?.trim() || '';
  const username = document.getElementById('username')?.value?.trim() || '';
  const password = document.getElementById('password')?.value?.trim() || '';
  const fullname = document.getElementById('fullname')?.value?.trim() || '';
  const email = document.getElementById('email')?.value?.trim() || '';
  const phoneNumber = document.getElementById('phone')?.value?.trim() || '';
  const roleId = document.getElementById('role')?.value?.trim() || '';
  const salary = parseFloat(document.getElementById('salary')?.value?.trim() || '0');
  const hireDate = document.getElementById('createdAt')?.value?.trim() || '';
  const address = document.getElementById('address')?.value?.trim() || '';

  // Validation
  if (!username) return notifyMessage('Username không được để trống!', 400);
  if (!editingEmployee && !password) return notifyMessage('Mật khẩu không được để trống!', 400);
  if (!fullname) return notifyMessage('Họ tên không được để trống!', 400);
  if (!email || !EMAIL_REGEX.test(email)) return notifyMessage('Email không hợp lệ!', 400);
  if (!phoneNumber || !PHONE_REGEX.test(phoneNumber)) return notifyMessage('Số điện thoại phải có 10-11 chữ số!', 400);
  if (!roleId) return notifyMessage('Vai trò không được để trống!', 400);
  if (isNaN(salary) || salary < 0) return notifyMessage('Lương phải là số dương!', 400);
  if (!hireDate) return notifyMessage('Ngày vào làm không được để trống!', 400);

  const payload = {
    username,
    fullName: fullname,
    email,
    phoneNumber,
    idRole: parseInt(roleId),
    salary,
    hireDate,
    address
  };

  if (password) payload.password = password;

  try {
    const isEdit = editingEmployee && employeeId;
    const url = isEdit ? `${API_URL}/${employeeId}` : API_URL;
    const method = isEdit ? 'PUT' : 'POST';

    await fetchWithAuth(url, { method, body: JSON.stringify(payload) });

    notifyMessage(isEdit ? 'Cập nhật nhân viên thành công!' : 'Thêm nhân viên thành công!', 200);
    closeModal();
    loadEmployees();
  } catch (error) {
    console.error('Error saving employee:', error);
    notifyFromApi(error, 'Có lỗi xảy ra. Vui lòng thử lại!');
  }
}

async function deleteEmployee(employeeId, employeeName) {
  if (!confirm(`Bạn có chắc chắn muốn xóa nhân viên "${employeeName}" không?`)) return;

  try {
    await fetchWithAuth(`${API_URL}/${employeeId}`, { method: 'DELETE' });
    notifyMessage('Xóa nhân viên thành công!', 200);
    loadEmployees();
  } catch (error) {
    console.error('Error deleting employee:', error);
    notifyFromApi(error, 'Có lỗi xảy ra. Vui lòng thử lại!');
  }
}

function searchEmployees() {
  const searchInput = document.getElementById('searchInput');
  searchKeyword = searchInput?.value?.trim() || '';
  renderEmployees();
}

function exportEmployees() {
  if (!employees.length) return notifyMessage('Không có dữ liệu để xuất!', 400);

  exportToExcel({
    filename: 'quan-ly-nhan-vien',
    sheetName: 'Nhân Viên',
    title: 'DANH SÁCH NHÂN VIÊN – COFFEEHOUSE',
    headers: ['STT', 'Username', 'Họ Tên', 'Email', 'Số Điện Thoại', 'Vai Trò', 'Lương', 'Ngày Vào Làm', 'Địa Chỉ'],
    rows: employees.map((emp, idx) => [
      idx + 1,
      emp.username || '-',
      getName(emp) || '-',
      emp.email || '-',
      getPhone(emp) || '-',
      emp.roleName || emp.role || 'N/A',
      emp.salary || 0,
      formatDateVN(emp.hireDate || emp.createdAt),
      emp.address || '-'
    ])
  });
}

window.openEmployeeModal = openModal;
window.openEmployeeModalById = openEmployeeModalById;
window.deleteEmployee = deleteEmployee;

