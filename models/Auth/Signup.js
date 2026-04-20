/**
 * Signup.js - Frontend Logic for User Registration
 * Handles form validation, API integration, and signup process
 */

import { fetchWithoutAuth, fetchWithAuth, loginApi } from "../../utils/api.js";
// ========== DOM ELEMENTS ==========
const signupForm = document.getElementById("signupForm");
const fullnameInput =
  document.getElementById("fullName") || document.getElementById("fullname");
const phoneInput = document.getElementById("phone");
const emailInput = document.getElementById("email");
const addressInput = document.getElementById("address");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirmPassword");
const termsCheckbox = document.getElementById("terms");
const togglePassword1Btn = document.getElementById("togglePassword1");
const togglePassword2Btn = document.getElementById("togglePassword2");
const alertBox = document.getElementById("alertBox");

// ========== INITIALIZATION ==========
document.addEventListener("DOMContentLoaded", () => {
  initializeEventListeners();
  checkExistingToken();
});

// ========== EVENT LISTENERS ==========
function initializeEventListeners() {
  // Form submission
  if (signupForm) {
    signupForm.addEventListener("submit", handleSignup);
  }

  // Password visibility toggles
  if (togglePassword1Btn) {
    togglePassword1Btn.addEventListener("click", () =>
      togglePasswordVisibility(passwordInput, togglePassword1Btn),
    );
  }

  if (togglePassword2Btn) {
    togglePassword2Btn.addEventListener("click", () =>
      togglePasswordVisibility(confirmPasswordInput, togglePassword2Btn),
    );
  }

  // Real-time validation
  if (emailInput) {
    emailInput.addEventListener("blur", validateEmail);
  }

  if (passwordInput) {
    passwordInput.addEventListener("input", validatePasswordStrength);
  }

  if (confirmPasswordInput) {
    confirmPasswordInput.addEventListener("input", validatePasswordMatch);
  }
}

// ========== PASSWORD VISIBILITY TOGGLE ==========
function togglePasswordVisibility(input, button) {
  const isPassword = input.type === "password";
  input.type = isPassword ? "text" : "password";

  const icon = button.querySelector("i");
  if (icon) {
    if (isPassword) {
      icon.classList.remove("fa-eye");
      icon.classList.add("fa-eye-slash");
    } else {
      icon.classList.remove("fa-eye-slash");
      icon.classList.add("fa-eye");
    }
  }
}

// ========== VALIDATION FUNCTIONS ==========
function validateEmail() {
  const email = emailInput.value.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!email) {
    emailInput.classList.remove("error");
    return true;
  }

  if (!emailRegex.test(email)) {
    emailInput.classList.add("error");
    return false;
  }

  emailInput.classList.remove("error");
  return true;
}

function validatePasswordStrength() {
  const password = passwordInput.value;

  if (password.length < 6) {
    passwordInput.classList.add("error");
    return false;
  }

  passwordInput.classList.remove("error");
  return true;
}

function validatePasswordMatch() {
  if (passwordInput.value !== confirmPasswordInput.value) {
    confirmPasswordInput.classList.add("error");
    return false;
  }

  confirmPasswordInput.classList.remove("error");
  return true;
}

function validatePhone() {
  const phone = phoneInput.value.trim();
  const phoneRegex = /^[0-9]{10,11}$/;
  return phoneRegex.test(phone);
}

// ========== SIGNUP HANDLER ==========
async function handleSignup(e) {
  e.preventDefault();

  // Validate all fields
  const errors = validateAllFields();

  if (errors.length > 0) {
    showAlert(errors.join("<br>"), "error");
    return;
  }

  try {
    // Set loading state
    const submitBtn = signupForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.classList.add("loading");

    const normalizedPhone = phoneInput.value.trim().replace(/\D/g, "");

    // Prepare data
    const signupData = {
      fullName: fullnameInput.value.trim(),
      phoneNumber: normalizedPhone,
      phone: normalizedPhone,
      email: emailInput.value.trim(),
      address: addressInput.value.trim(),
      username: usernameInput.value.trim(),
      password: passwordInput.value,
      userType: "customer",
    };

    // Create account
    await fetchWithoutAuth("/users", {
      method: "POST",
      body: JSON.stringify(signupData),
    });

    // Auto-login to get JWT token for the new user
    const loginResponse = await loginApi({
      username: signupData.username,
      password: signupData.password,
    });

    if (!loginResponse?.success || !loginResponse?.data) {
      throw new Error(
        loginResponse?.message ||
          "Đăng ký thành công nhưng không thể đăng nhập tự động.",
      );
    }

    const token = loginResponse.data;
    sessionStorage.setItem("authToken", token);
    sessionStorage.setItem("userType", "customer");

    // Fallback sync: some backend create-user flows ignore phone fields.
    // After having token, update profile to persist phoneNumber reliably.
    try {
      await fetchWithAuth("/users/me", {
        method: "PUT",
        body: JSON.stringify({
          fullName: signupData.fullName,
          email: signupData.email,
          address: signupData.address,
          phoneNumber: signupData.phoneNumber,
          phone: signupData.phone,
        }),
      });
    } catch (syncPhoneError) {
      console.warn(
        "Khong the dong bo so dien thoai ngay sau signup.",
        syncPhoneError,
      );
    }

    // Try to resolve profile for better session data
    let resolvedUser = {
      username: signupData.username,
      fullName: signupData.fullName,
      email: signupData.email,
      phoneNumber: signupData.phoneNumber,
      address: signupData.address,
      role: "customer",
    };

    try {
      const meResponse = await fetchWithAuth("/users/me");
      const profile =
        meResponse && meResponse.success
          ? meResponse.data
          : meResponse?.data || meResponse;
      if (profile && typeof profile === "object") {
        resolvedUser = { ...resolvedUser, ...profile, role: "customer" };
      }
    } catch (profileError) {
      console.warn(
        "Khong the lay /users/me ngay sau signup, dung du lieu fallback.",
        profileError,
      );
    }

    sessionStorage.setItem("user", JSON.stringify(resolvedUser));

    showAlert("Đăng ký thành công! Đang chuyển hướng...", "success");

    // Redirect to user dashboard after 1 second
    setTimeout(() => {
      window.location.href = "../UserDashBoard/index.html";
    }, 1000);
  } catch (error) {
    console.error("Signup error:", error);
    const backendMessage =
      error?.data?.message ||
      error?.message ||
      "Đăng ký thất bại. Vui lòng thử lại.";
    showAlert(backendMessage, "error");

    // Remove loading state
    const submitBtn = signupForm.querySelector('button[type="submit"]');
    submitBtn.disabled = false;
    submitBtn.classList.remove("loading");
  }
}

// ========== VALIDATION HELPER ==========
function validateAllFields() {
  const errors = [];

  // Fullname
  if (!fullnameInput.value.trim()) {
    errors.push("Vui lòng nhập họ và tên");
  }

  // Phone
  if (!phoneInput.value.trim()) {
    errors.push("Vui lòng nhập số điện thoại");
  } else if (!validatePhone()) {
    errors.push("Số điện thoại không hợp lệ (10-11 chữ số)");
  }

  // Email
  if (!emailInput.value.trim()) {
    errors.push("Vui lòng nhập email");
  } else if (!validateEmail()) {
    errors.push("Email không hợp lệ");
  }

  // Address
  if (!addressInput.value.trim()) {
    errors.push("Vui lòng nhập địa chỉ");
  }

  // Username
  if (!usernameInput.value.trim()) {
    errors.push("Vui lòng nhập tên đăng nhập");
  } else if (usernameInput.value.trim().length < 3) {
    errors.push("Tên đăng nhập phải có ít nhất 3 ký tự");
  }

  // Password
  if (!passwordInput.value) {
    errors.push("Vui lòng nhập mật khẩu");
  } else if (!validatePasswordStrength()) {
    errors.push("Mật khẩu phải có ít nhất 6 ký tự");
  }

  // Confirm Password
  if (!confirmPasswordInput.value) {
    errors.push("Vui lòng xác nhận mật khẩu");
  } else if (!validatePasswordMatch()) {
    errors.push("Mật khẩu xác nhận không khớp");
  }

  // Terms
  if (!termsCheckbox.checked) {
    errors.push("Vui lòng đồng ý với Điều khoản dịch vụ");
  }

  return errors;
}

// ========== CHECK EXISTING TOKEN ==========
function checkExistingToken() {
  const token = sessionStorage.getItem("authToken");
  const userType = sessionStorage.getItem("userType");

  // If user is already logged in, redirect them
  if (token && userType) {
    window.location.href = "../UserDashBoard/index.html";
  }
}

// ========== ALERT HELPER ==========
function showAlert(message, type = "info") {
  // Clear existing alerts
  alertBox.innerHTML = "";

  // Create alert element
  const alertDiv = document.createElement("div");
  alertDiv.className = `alert alert-${type} show`;
  alertDiv.setAttribute("role", "alert");
  alertDiv.innerHTML = message;

  // Add to alert box
  alertBox.appendChild(alertDiv);

  // Auto-remove success alerts after 3 seconds
  if (type === "success") {
    setTimeout(() => {
      alertDiv.remove();
    }, 3000);
  }

  // Scroll to alert
  alertBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
