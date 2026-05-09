import { fetchWithAuth } from "../../../utils/api.js";
import { exportToExcel } from "../../../utils/excel.js";
import { notifyFromApi, notifyMessage } from "../../../utils/notification.js";


const API_URL = "/users";
const PHONE_REGEX = /^\d{10,11}$/;

let customers = [];
let editingCustomer = null;
let searchKeyword = "";

const getName = (customer) => customer.fullName || customer.full_name || "";
const getPhone = (customer) => customer.phoneNumber || customer.phone_number || customer.phone || "";
const normalizeText = (text = "") =>
  text.toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const escapeHtml = (value = "") =>
  value
    .toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const getRoleId = (customer) =>
  customer?.idRole ?? customer?.roleId ?? customer?.role?.id ?? customer?.role;

function initCustomersPage() {
  bindEvents();
  loadCustomers();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCustomersPage);
} else {
  initCustomersPage();
}

function bindEvents() {
  const btnCloseModal = document.getElementById("btnCloseModal");
  const btnCancelModal = document.getElementById("btnCancelModal");
  const customerForm = document.getElementById("customerForm");
  const btnSearch = document.getElementById("btnSearch");
  const btnShowAll = document.getElementById("btnShowAll");
  const btnExportExcel = document.getElementById("btnExportExcel");
  const sidebarToggle = document.getElementById("sidebarToggle");
  const searchInput = document.getElementById("searchInput");
  const customerModal = document.getElementById("customerModal");
  const customersTableBody = document.getElementById("customersTableBody");

  if (btnCloseModal) {
    btnCloseModal.addEventListener("click", closeModal);
  }

  if (btnCancelModal) {
    btnCancelModal.addEventListener("click", closeModal);
  }

  if (customerForm) {
    customerForm.addEventListener("submit", saveCustomer);
  }

  if (btnSearch) {
    btnSearch.addEventListener("click", searchCustomers);
  }

  if (btnShowAll) {
    btnShowAll.addEventListener("click", function() {
      if (searchInput) {
        searchInput.value = "";
      }
      searchKeyword = "";
      renderCustomers();
      btnShowAll.style.display = "none";
    });
  }

  if (btnExportExcel) {
    btnExportExcel.addEventListener("click", exportCustomers);
  }

  if (sidebarToggle) {
    sidebarToggle.addEventListener("click", function() {
      const sidebar = document.getElementById("sidebar");
      if (sidebar) {
        sidebar.classList.toggle("collapsed");
      }
    });
  }

  if (searchInput) {
    searchInput.addEventListener("keypress", function(event) {
      if (event.key === "Enter") {
        searchCustomers();
      }
    });
  }

  if (customerModal) {
    customerModal.addEventListener("click", function(event) {
      if (event.target.id === "customerModal") {
        closeModal();
      }
    });
  }

  if (customersTableBody) {
    customersTableBody.addEventListener("click", function(event) {
      const editButton = event.target.closest(".js-edit-customer");
      if (editButton) {
        const customerId = editButton.dataset.id;
        openEditModalById(customerId);
        return;
      }

      const deleteButton = event.target.closest(".js-delete-customer");
      if (deleteButton) {
        const customerId = deleteButton.dataset.id;
        const customerName = deleteButton.dataset.name || "Khách hàng";
        deleteCustomer(customerId, customerName);
      }
    });
  }
}

async function loadCustomers() {
  try {
    const response = await fetchWithAuth(API_URL);
    let data = Array.isArray(response) ? response : response.data || response.content || [];

    // Sắp xếp khách hàng theo ID giảm dần để vị trí luôn cố định
    customers = data.sort((a, b) => Number(b.id) - Number(a.id));

    renderCustomers();
  } catch (error) {
    console.error("Error loading customers:", error);
    customers = [];
    renderCustomers();
  }
}

function renderCustomers() {
  const filteredCustomers = filterCustomers();
  renderTable(filteredCustomers);
  updateTotal(filteredCustomers.length);
  toggleShowAllButton();
}

function filterCustomers() {
  const keyword = normalizeText(searchKeyword);
  if (!keyword) return customers;
  return customers.filter((customer) => normalizeText(getName(customer)).includes(keyword));
}

function renderTable(data) {
  const tbody = document.getElementById("customersTableBody");
  if (!tbody) return;

  if (!data.length) {
    tbody.innerHTML = `<tr id="emptyState"><td colspan="7" class="no-data"><p>📭 Không có dữ liệu khách hàng</p></td></tr>`;
    return;
  }

  tbody.innerHTML = data.map(createCustomerRow).join("");
}

function createCustomerRow(customer) {
  const name = getName(customer);

  return `
    <tr>
      <td>${customer.id}</td>
      <td>${escapeHtml(name)}</td>
      <td>${escapeHtml(getPhone(customer) || "-")}</td>
      <td>${escapeHtml(customer.email || "-")}</td>
      <td><strong>${Number(customer.points || 0)}</strong> điểm</td>
      <td>
        <div class="action-buttons">
          <button class="btn btn-primary btn-sm js-edit-customer" data-id="${customer.id}" title="Sửa">✏️ Sửa</button>
          <button class="btn btn-danger btn-sm js-delete-customer" data-id="${customer.id}" data-name="${escapeHtml(name)}" title="Xóa">🗑️ Xóa</button>
        </div>
      </td>
    </tr>`;
}

function updateTotal(total) {
  const totalElement = document.getElementById("totalCustomers");
  if (totalElement) {
    totalElement.textContent = total;
  }
}

function toggleShowAllButton() {
  const button = document.getElementById("btnShowAll");
  if (button) {
    button.style.display = searchKeyword ? "inline-flex" : "none";
  }
}

function openEditModalById(customerId) {
  const customer = customers.find((item) => Number(item.id) === Number(customerId));
  if (!customer) return notifyMessage("Không tìm thấy thông tin khách hàng để chỉnh sửa!", 404);
  openEditModal(customer);
}

function openEditModal(customer) {
  editingCustomer = customer;

  const modalTitle = document.getElementById("modalTitle");
  const customerModal = document.getElementById("customerModal");
  const customerIdField = document.getElementById("customerId");
  const txtFullName = document.getElementById("txtFullName");
  const txtPhone = document.getElementById("txtPhone");
  const txtEmail = document.getElementById("txtEmail");
  const txtPoints = document.getElementById("txtPoints");
  const ddlStatus = document.getElementById("ddlStatus");

  if (modalTitle) {
    modalTitle.textContent = "Sửa Khách Hàng";
  }

  if (customerIdField) customerIdField.value = customer.id || "";
  if (txtFullName) txtFullName.value = getName(customer);
  if (txtPhone) txtPhone.value = getPhone(customer);
  if (txtEmail) txtEmail.value = customer.email || "";
  if (txtPoints) txtPoints.value = customer.points || 0;
  if (ddlStatus) ddlStatus.value = customer.status ? 1 : 0;

  if (customerModal) {
    customerModal.classList.add("active");
  }
}

function closeModal() {
  const customerModal = document.getElementById("customerModal");
  const customerForm = document.getElementById("customerForm");

  if (customerModal) {
    customerModal.classList.remove("active");
  }

  if (customerForm) {
    customerForm.reset();
  }

  editingCustomer = null;
}

async function saveCustomer(event) {
  event.preventDefault();

  const customerId = document.getElementById("customerId")?.value?.trim() || "";
  const fullName = document.getElementById("txtFullName")?.value?.trim() || "";
  const phone = document.getElementById("txtPhone")?.value?.trim() || "";
  const email = document.getElementById("txtEmail")?.value?.trim() || "";
  const points = document.getElementById("txtPoints")?.value || 0;

  if (!customerId) return notifyMessage("Lỗi: Không tìm thấy mã khách hàng!", 404);
  if (!fullName || !phone) return notifyMessage("Họ tên và số điện thoại không được để trống!", 400);
  if (!PHONE_REGEX.test(phone)) return notifyMessage("Số điện thoại không hợp lệ!", 400);

  const roleId = getRoleId(editingCustomer);
  const payload = {
    username: editingCustomer?.username || "",
    email,
    fullName,
    phoneNumber: phone,
    points: parseInt(points, 10) || 0,
  };

  if (roleId !== undefined && roleId !== null && !Number.isNaN(Number(roleId))) {
    payload.idRole = Number(roleId);
  }

  try {
    await fetchWithAuth(`${API_URL}/${customerId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });

    notifyMessage("Cập nhật khách hàng thành công!", 200);
    closeModal();
    loadCustomers();
  } catch (error) {
    console.error("Error saving customer:", error);
    notifyFromApi(error, "Có lỗi xảy ra. Vui lòng thử lại!");
  }
}

async function deleteCustomer(customerId, customerName) {
  if (!confirm(`Bạn có chắc chắn muốn xóa khách hàng "${customerName}" không?`)) return;

  try {
    await fetchWithAuth(`${API_URL}/${customerId}`, { method: "DELETE" });
    notifyMessage("Xóa khách hàng thành công!", 200);
    loadCustomers();
  } catch (error) {
    console.error("Error deleting customer:", error);
    notifyFromApi(error, "Có lỗi xảy ra khi xóa khách hàng!");
  }
}

function searchCustomers() {
  const searchInput = document.getElementById("searchInput");
  searchKeyword = searchInput?.value?.trim() || "";
  renderCustomers();
}

function exportCustomers() {
  if (!customers.length) return notifyMessage("Không có dữ liệu để xuất!", 400);

  exportToExcel({
    filename: "quan-ly-khach-hang",
    sheetName: "Khách Hàng",
    title: "DANH SÁCH KHÁCH HÀNG – COFFEEHOUSE",
    headers: ["STT", "Mã KH", "Họ Tên", "Số Điện Thoại", "Email", "Điểm Tích Lũy"],
    rows: customers.map((customer, index) => [
      index + 1,
      customer.id,
      getName(customer) || "-",
      getPhone(customer) || "-",
      customer.email || "-",
      customer.points || 0,
    ]),
  });
}

window.openEditModal = openEditModal;
window.openEditModalById = openEditModalById;
window.handleDeleteCustomer = deleteCustomer;
