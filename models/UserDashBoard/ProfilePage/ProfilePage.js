/**
 * ProfilePage.js – Logic for User Profile
 */

function initProfilePage() {
    console.log('--- Initializing Profile Page ---');
    loadProfileUIData();
    setupProfileEventListeners();
}

/**
 * Load data into the profile form
 */
async function loadProfileUIData() {
    const user = JSON.parse(sessionStorage.getItem('user') || '{}');
    if (!user || !user.id) {
        showNotification('Vui lòng đăng nhập để xem hồ sơ.', 'error');
        navigateTo('home');
        return;
    }

    // Fill display fields
    const name = user.fullName || user.username || 'Người dùng';
    document.getElementById('profileFullnameDisplay').textContent = name;
    document.getElementById('profileAvatarBig').textContent = name.charAt(0).toUpperCase();
    // Role mapping
    const roles = { 1: 'Admin', 2: 'Khách hàng', 3: 'Barista', 4: 'Shipper', 5: 'Employee' };
    const roleLabel = roles[user.roleId] || user.roleName || 'Khách hàng';
    document.getElementById('profileRoleDisplay').textContent = roleLabel.toUpperCase();

    // Fill form fields
    const form = document.getElementById('profileForm');
    if (!form) return;

    form.elements['username'].value = user.username || '';
    form.elements['fullname'].value = user.fullName || '';
    form.elements['email'].value = user.email || '';
    form.elements['phoneNumber'].value = user.phoneNumber || '';
    form.elements['address'].value = user.address || '';

    // Load fresh data from /users/me
    try {
        const res = await fetchWithAuth('/users/me');
        if (res && res.success && res.data) {
            const freshUser = res.data;
            sessionStorage.setItem('user', JSON.stringify(freshUser));
            
            // Re-fill with fresh data
            const name = freshUser.fullName || freshUser.username || 'Người dùng';
            document.getElementById('profileFullnameDisplay').textContent = name;
            document.getElementById('profileAvatarBig').textContent = name.charAt(0).toUpperCase();
            
            const roles = { 1: 'Admin', 2: 'Khách hàng', 3: 'Barista', 4: 'Shipper', 5: 'Employee' };
            const roleLabel = roles[freshUser.roleId] || freshUser.roleName || 'Khách hàng';
            document.getElementById('profileRoleDisplay').textContent = roleLabel.toUpperCase();

            form.elements['username'].value = freshUser.username || '';
            form.elements['fullname'].value = freshUser.fullName || '';
            form.elements['email'].value = freshUser.email || '';
            form.elements['phoneNumber'].value = freshUser.phoneNumber || '';
            form.elements['address'].value = freshUser.address || '';

            // Handle stats
            if (freshUser.orderCount !== undefined) {
                document.getElementById('orderCount').textContent = freshUser.orderCount;
            } else if (Array.isArray(freshUser.orders)) {
                document.getElementById('orderCount').textContent = freshUser.orders.length;
            }
        }
    } catch (e) {
        console.warn('Could not load fresh profile data', e);
    }
}

/**
 * Setup event listeners for the profile page
 */
function setupProfileEventListeners() {
    const form = document.getElementById('profileForm');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const btn = document.getElementById('btnUpdateProfile');
        const oldBtnHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...';

        const formData = new FormData(form);
        const userReq = {
            fullName: formData.get('fullname'),
            email: formData.get('email'),
            phoneNumber: formData.get('phoneNumber'),
            address: formData.get('address')
        };

        try {
            const res = await fetchWithAuth('/users/me', {
                method: 'PUT',
                body: JSON.stringify(userReq)
            });

            if (res && res.success) {
                showNotification('✅ Cập nhật hồ sơ thành công!');

                // Refresh global user state
                if (typeof window.loadUserProfile === 'function') {
                    await window.loadUserProfile();
                } else {
                    // Fallback refresh local UI
                    loadProfileUIData();
                }
            } else {
                showNotification(res.message || 'Có lỗi xảy ra khi cập nhật.', 'error');
            }
        } catch (error) {
            console.error('Update profile error:', error);
            showNotification(error.message || 'Lỗi kết nối máy chủ.', 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = oldBtnHtml;
        }
    });

    const resetBtn = document.getElementById('btnResetProfile');
    if (resetBtn) {
        resetBtn.addEventListener('click', (e) => {
            e.preventDefault();
            loadProfileUIData();
        });
    }

    // Handle logout link in profile sidebar
    const logoutLink = document.querySelector('.profile-nav-link.logout-link');
    if (logoutLink) {
        logoutLink.addEventListener('click', (e) => {
            e.preventDefault();
            if (typeof window.logout === 'function') {
                window.logout();
            }
        });
    }
}

window.initProfilePage = initProfilePage;
