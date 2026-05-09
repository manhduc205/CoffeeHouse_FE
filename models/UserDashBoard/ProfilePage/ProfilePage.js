const PROFILE_SELECTORS = {
    form: 'profileForm',
    submitButton: 'btnUpdateProfile',
    resetButton: 'btnResetProfile',
    fullNameDisplay: 'profileFullnameDisplay',
    avatar: 'profileAvatarBig',
    roleDisplay: 'profileRoleDisplay',
    orderCount: 'orderCount',
    logoutLink: '.profile-nav-link.logout-link'
};

const ROLE_LABELS = {
    1: 'Admin',
    2: 'Khách hàng',
    3: 'Barista',
    4: 'Shipper',
    5: 'Employee'
};

const ProfileApi = {
    getProfile() {
        return fetchWithAuth('/users/me');
    },

    updateProfile(payload) {
        return fetchWithAuth('/users/me', {
            method: 'PUT',
            body: JSON.stringify(payload)
        });
    }
};

const ProfileView = {
    get form() {
        return document.getElementById(PROFILE_SELECTORS.form);
    },

    render(user) {
        if (!user) return;

        this.renderSummary(user);
        this.renderForm(user);
        this.renderStats(user);
    },

    renderSummary(user) {
        const name = user.fullName || user.username || 'Người dùng';
        this.setText(PROFILE_SELECTORS.fullNameDisplay, name);
        this.setText(PROFILE_SELECTORS.avatar, name.charAt(0).toUpperCase());
        this.setText(PROFILE_SELECTORS.roleDisplay, this.getRoleLabel(user).toUpperCase());
    },

    renderForm(user) {
        const form = this.form;
        if (!form) return;

        this.setFieldValue(form, 'username', user.username);
        this.setFieldValue(form, 'fullname', user.fullName);
        this.setFieldValue(form, 'email', user.email);
        this.setFieldValue(form, 'phoneNumber', user.phoneNumber);
        this.setFieldValue(form, 'address', user.address);
    },

    renderStats(user) {
        const orderCount = user.orderCount ?? (Array.isArray(user.orders) ? user.orders.length : null);
        if (orderCount !== null) {
            this.setText(PROFILE_SELECTORS.orderCount, orderCount);
        }
    },

    getFormData() {
        const formData = new FormData(this.form);
        return {
            fullName: formData.get('fullname')?.trim() || '',
            email: formData.get('email')?.trim() || '',
            phoneNumber: formData.get('phoneNumber')?.trim() || '',
            address: formData.get('address')?.trim() || ''
        };
    },

    setLoading(isLoading) {
        const button = document.getElementById(PROFILE_SELECTORS.submitButton);
        if (!button) return;

        if (!button.dataset.defaultHtml) {
            button.dataset.defaultHtml = button.innerHTML;
        }

        button.disabled = isLoading;
        button.innerHTML = isLoading
            ? '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...'
            : button.dataset.defaultHtml;
    },

    getRoleLabel(user) {
        return ROLE_LABELS[user.roleId] || user.roleName || 'Khách hàng';
    },

    setFieldValue(form, name, value) {
        if (form.elements[name]) {
            form.elements[name].value = value || '';
        }
    },

    setText(id, value) {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
        }
    }
};

const ProfileController = {
    async init() {
        this.bindEvents();
        await this.loadProfile();
    },

    async loadProfile() {
        try {
            const response = await ProfileApi.getProfile();
            if (response?.success && response.data) {
                ProfileView.render(response.data);
                return;
            }

            showNotification(response?.message || 'Không thể tải thông tin hồ sơ.', 'error');
        } catch (error) {
            console.error('Load profile error:', error);
            showNotification(error.message || 'Vui lòng đăng nhập để xem hồ sơ.', 'error');
            navigateTo('home');
        }
    },

    bindEvents() {
        const form = ProfileView.form;
        if (!form || form.dataset.profileBound === 'true') return;

        form.addEventListener('submit', this.handleSubmit.bind(this));

        const resetButton = document.getElementById(PROFILE_SELECTORS.resetButton);
        resetButton?.addEventListener('click', this.handleReset.bind(this));

        const logoutLink = document.querySelector(PROFILE_SELECTORS.logoutLink);
        logoutLink?.addEventListener('click', this.handleLogout.bind(this));

        form.dataset.profileBound = 'true';
    },

    async handleSubmit(event) {
        event.preventDefault();
        ProfileView.setLoading(true);

        try {
            const response = await ProfileApi.updateProfile(ProfileView.getFormData());
            if (!response?.success) {
                showNotification(response?.message || 'Có lỗi xảy ra khi cập nhật.', 'error');
                return;
            }

            showNotification('✅ Cập nhật hồ sơ thành công!');
            await this.loadProfile();

            if (typeof window.loadUserProfile === 'function') {
                await window.loadUserProfile();
            }
        } catch (error) {
            console.error('Update profile error:', error);
            showNotification(error.message || 'Lỗi kết nối máy chủ.', 'error');
        } finally {
            ProfileView.setLoading(false);
        }
    },

    handleReset(event) {
        event.preventDefault();
        this.loadProfile();
    },

    handleLogout(event) {
        event.preventDefault();
        if (typeof window.logout === 'function') {
            window.logout();
        }
    }
};

function initProfilePage() {
    ProfileController.init();
}

window.initProfilePage = initProfilePage;
