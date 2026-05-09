/**
 * Ingredients.js - Frontend Logic for Ingredients Management
 * Handles CRUD operations, modal management, search, and API integration
 */
import { exportToExcel } from "../../../utils/excel.js";
import { showNotification } from "../../../utils/notification.js";
import { fetchWithAuth } from "../../../utils/api.js";

// ========== API CONFIGURATION ==========
const INGREDIENTS_ENDPOINT = "/ingredients";

// ========== STATE ==========
let currentMode = "add"; // 'add' or 'edit'
let currentIngredientId = null;
let currentStockQuantity = null;
let allIngredients = [];

// ========== INITIALIZATION ==========
document.addEventListener("DOMContentLoaded", () => {
  initializeEventListeners();
  fetchAndRenderIngredients();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
  // Modal Controls
  document
    .getElementById("btnAddIngredient")
    ?.addEventListener("click", () => openIngredientModal("add"));
  document
    .getElementById("btnCloseModal")
    ?.addEventListener("click", closeIngredientModal);
  document
    .getElementById("btnCancelModal")
    ?.addEventListener("click", closeIngredientModal);

  // Form Submission
  document
    .getElementById("ingredientForm")
    ?.addEventListener("submit", handleFormSubmit);

  // Search
  document.getElementById("btnSearch")?.addEventListener("click", handleSearch);
  document.getElementById("searchInput")?.addEventListener("keypress", (e) => {
    if (e.key === "Enter") handleSearch();
  });

  // Export Excel
  document
    .getElementById("btnExportExcel")
    ?.addEventListener("click", handleExportExcel);

  // Sidebar Toggle
  document
    .getElementById("sidebarToggle")
    ?.addEventListener("click", toggleSidebar);

  // Close modal when clicking outside
  document.getElementById("ingredientModal")?.addEventListener("click", (e) => {
    if (e.target.id === "ingredientModal") {
      closeIngredientModal();
    }
  });
}

// ========== FETCH & RENDER DATA ==========
async function fetchAndRenderIngredients(keyword = "") {
  try {
    let endpoint = INGREDIENTS_ENDPOINT;
    if (keyword.trim()) {
      endpoint = `${INGREDIENTS_ENDPOINT}/search?keyword=${encodeURIComponent(keyword)}`;
    }

    const data = await fetchWithAuth(endpoint);
    // Handle both direct array and wrapped response (ResponseData.data)
    allIngredients = Array.isArray(data)
      ? data
      : data.data || data.content || [];
    renderTable(allIngredients);
    updateTotalCount(allIngredients.length);
  } catch (error) {
    console.error("Error fetching ingredients:", error);
    showTableEmpty();
    updateTotalCount(0);
  }
}

function renderTable(ingredients) {
  const tbody = document.getElementById("ingredientsTableBody");

  if (!ingredients || ingredients.length === 0) {
    tbody.innerHTML = `
            <tr id="emptyState">
                <td colspan="6" style="padding: 40px; text-align: center; color: #999;">
                    📭 Không có nguyên liệu nào!
                </td>
            </tr>
        `;
    return;
  }

  tbody.innerHTML = ingredients
    .map(
      (ingredient, index) => `
        <tr>
            <td>${index + 1}</td>
            <td><strong>${escapeHtml(getIngredientName(ingredient) || "-")}</strong></td>
            <td>${escapeHtml(getIngredientUnit(ingredient) || "-")}</td>
            <td><strong>${formatNumber(getIngredientStock(ingredient))}</strong></td>
            <td>${renderIngredientStatus(getIngredientStatus(ingredient))}</td>
            <td>
                <button class="btn-edit" onclick="openIngredientModal('edit', ${escapeJson(ingredient)})" title="Sửa">
                    ✏️ Sửa
                </button>
                <button class="btn-delete" onclick="handleDeleteIngredient(${ingredient.id})" title="Xóa">
                    🗑️ Xóa
                </button>
            </td>
        </tr>
    `,
    )
    .join("");
}

function showTableEmpty() {
  const tbody = document.getElementById("ingredientsTableBody");
  tbody.innerHTML = `
        <tr id="emptyState">
            <td colspan="6" style="padding: 40px; text-align: center; color: #999;">
                📭 Không có nguyên liệu nào!
            </td>
        </tr>
    `;
}

function updateTotalCount(count) {
  document.getElementById("totalIngredients").textContent = count;
}

// ========== MODAL MANAGEMENT ==========
function openIngredientModal(mode, ingredient = null) {
  currentMode = mode;
  const modal = document.getElementById("ingredientModal");
  const modalTitle = document.getElementById("modalTitle");
  const form = document.getElementById("ingredientForm");
  const stockQuantityGroup = document.getElementById("stockQuantityGroup");
  const stockQuantityInput = document.getElementById("stockQuantity");
  const statusActiveInput = document.getElementById("statusActive");

  // Reset form
  form.reset();

  if (mode === "add") {
    modalTitle.textContent = "Thêm nguyên liệu mới";
    document.getElementById("ingredientId").value = "";
    currentIngredientId = null;
    currentStockQuantity = null;
    stockQuantityGroup.style.display = "";
    stockQuantityInput.required = true;
    if (statusActiveInput) {
      statusActiveInput.checked = true;
    }
  } else if (mode === "edit" && ingredient) {
    modalTitle.textContent = "Sửa thông tin nguyên liệu";
    document.getElementById("ingredientId").value = ingredient.id || "";
    document.getElementById("ingredientName").value =
      getIngredientName(ingredient) || "";
    document.getElementById("ingredientUnit").value =
      getIngredientUnit(ingredient) || "";
    stockQuantityInput.value = getIngredientStock(ingredient) ?? "";
    currentStockQuantity = getIngredientStock(ingredient) ?? 0;
    stockQuantityGroup.style.display = "none";
    stockQuantityInput.required = false;
    currentIngredientId = ingredient.id;
    if (statusActiveInput) {
      const statusValue = getIngredientStatus(ingredient);
      if (statusValue !== null && statusValue !== undefined) {
        statusActiveInput.checked = Boolean(statusValue);
      }
    }
  }

  modal.classList.add("active");
}

function closeIngredientModal() {
  const modal = document.getElementById("ingredientModal");
  modal.classList.remove("active");
  document.getElementById("ingredientForm").reset();
}

// ========== FORM SUBMISSION ==========
async function handleFormSubmit(e) {
  e.preventDefault();

  const ingredientId = document.getElementById("ingredientId").value;
  const name = document.getElementById("ingredientName").value.trim();
  const unit = document.getElementById("ingredientUnit").value.trim();
  const statusActive = document.getElementById("statusActive")?.checked ?? true;
  const stockQuantityInput = document.getElementById("stockQuantity");
  const stockQuantity =
    currentMode === "add"
      ? parseFloat(stockQuantityInput.value)
      : currentStockQuantity;

  // Validation
  if (!name) {
    showNotification("Tên nguyên liệu không được để trống!", "error");
    return;
  }

  if (!unit) {
    showNotification("Đơn vị tính không được để trống!", "error");
    return;
  }

  if (currentMode === "add" && (isNaN(stockQuantity) || stockQuantity < 0)) {
    showNotification("Số lượng tồn kho phải là số không âm!", "error");
    return;
  }

  const payload = buildIngredientPayload({
    name,
    unit,
    stockQuantity,
    statusActive,
  });

  try {
    let endpoint = INGREDIENTS_ENDPOINT;
    let method = "POST";

    if (currentMode === "edit" && ingredientId) {
      endpoint += `/${ingredientId}`;
      method = "PUT";
    }

    const result = await fetchWithAuth(endpoint, {
      method: method,
      body: JSON.stringify(payload),
    });

    showNotification(
      result,
      200,
      currentMode === "add"
        ? "Thêm nguyên liệu thành công!"
        : "Cập nhật nguyên liệu thành công!",
    );

    closeIngredientModal();
    fetchAndRenderIngredients(); // Refresh list
  } catch (error) {
    console.error("Error submitting form:", error);
    showNotification(
      error.data || error.message || "Có lỗi xảy ra. Vui lòng thử lại!",
      error.status || 500,
      "Lưu nguyên liệu thất bại!",
    );
  }
}

// ========== DELETE OPERATION ==========
async function handleDeleteIngredient(ingredientId) {
  if (!confirm("Bạn có chắc chắn muốn xóa nguyên liệu này không?")) {
    return;
  }

  try {
    const result = await fetchWithAuth(
      `${INGREDIENTS_ENDPOINT}/${ingredientId}`,
      {
        method: "DELETE",
      },
    );

    showNotification(result, 200, "Xóa nguyên liệu thành công!");
    fetchAndRenderIngredients(); // Refresh list
  } catch (error) {
    console.error("Error deleting ingredient:", error);
    showNotification(
      error.data || error.message || "Có lỗi xảy ra. Vui lòng thử lại!",
      error.status || 500,
      "Xóa nguyên liệu thất bại!",
    );
  }
}

// ========== SEARCH OPERATION ==========
function handleSearch() {
  const keyword = document.getElementById("searchInput").value.trim();
  fetchAndRenderIngredients(keyword);
}

// ========== EXPORT EXCEL ==========
function handleExportExcel() {
  if (!allIngredients || allIngredients.length === 0) {
    showNotification("Không có dữ liệu để xuất!", "error");
    return;
  }

  exportToExcel({
    filename: "quan-ly-nguyen-lieu",
    sheetName: "Nguyên Liệu",
    title: "DANH SÁCH NGUYÊN LIỆU – COFFEEHOUSE",
    headers: ["STT", "Tên Nguyên Liệu", "Đơn Vị Tính", "Tồn Kho"],
    rows: allIngredients.map((ing, idx) => [
      idx + 1,
      getIngredientName(ing) || "-",
      getIngredientUnit(ing) || "-",
      getIngredientStock(ing) ?? 0,
    ]),
  });
}

// ========== SIDEBAR TOGGLE ==========
function toggleSidebar() {
  const sidebar = document.getElementById("sidebar");
  sidebar.classList.toggle("collapsed");
}

// ========== UTILITY FUNCTIONS ==========
function escapeHtml(text) {
  if (typeof text !== "string") return text;
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function escapeJson(obj) {
  try {
    return JSON.stringify(obj).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  } catch {
    return "{}";
  }
}

function formatNumber(num) {
  return new Intl.NumberFormat("vi-VN").format(num ?? 0);
}

function getIngredientName(ingredient) {
  return (
    ingredient?.name ??
    ingredient?.ingredientName ??
    ingredient?.ingredient_name ??
    ""
  );
}

function getIngredientUnit(ingredient) {
  return (
    ingredient?.unit ??
    ingredient?.ingredientUnit ??
    ingredient?.ingredient_unit ??
    ""
  );
}

function getIngredientStock(ingredient) {
  return (
    ingredient?.stockQuantity ??
    ingredient?.quantity ??
    ingredient?.stock_quantity ??
    0
  );
}

function getIngredientStatus(ingredient) {
  if (!ingredient) return null;
  if (ingredient.statusActive !== undefined) return ingredient.statusActive;
  if (ingredient.active !== undefined) return ingredient.active;
  if (ingredient.isActive !== undefined) return ingredient.isActive;
  if (ingredient.status !== undefined) return ingredient.status;
  return null;
}

function renderIngredientStatus(statusValue) {
  if (statusValue === null || statusValue === undefined) return "-";
  return statusValue ? "Hoạt động" : "Ngừng";
}

function buildIngredientPayload({ name, unit, stockQuantity, statusActive }) {
  const sample = allIngredients[0] || {};
  const usesAltKeys =
    "ingredientName" in sample ||
    "ingredientUnit" in sample ||
    "ingredient_name" in sample ||
    "ingredient_unit" in sample;

  if (usesAltKeys) {
    const payload = {
      ingredientName: name,
      ingredientUnit: unit,
      statusActive,
    };

    if ("quantity" in sample || "stock_quantity" in sample) {
      payload.quantity = stockQuantity;
    } else {
      payload.stockQuantity = stockQuantity;
    }

    return payload;
  }

  return {
    name,
    unit,
    stockQuantity,
    statusActive,
  };
}

// Expose functions to window
window.openIngredientModal = openIngredientModal;
window.handleDeleteIngredient = handleDeleteIngredient;
