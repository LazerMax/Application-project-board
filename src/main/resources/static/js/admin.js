// ==================== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ====================
let currentUser = null;
let projectsData = [];
let stompClient = null;
let isWebSocketConnected = false;
let reconnectAttempts = 0;
let notificationCheckInterval = null;
const MAX_RECONNECT_ATTEMPTS = 10;

// Флаги для предотвращения множественных запросов
let isUpdatingProjects = false;
let lastUpdateTime = 0;
const UPDATE_THROTTLE_MS = 2000;
let processingNotification = false;
const processedNotifications = new Set();
let fixedUnreadNotifications = 0;
let isNotificationMenuOpen = false;

// ==================== БАЗОВЫЙ API КЛИЕНТ ====================
async function apiFetch(url, options = {}) {
    const defaultOptions = {
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0',
            ...options.headers
        }
    };

    const finalOptions = { ...defaultOptions, ...options };

    try {
        const response = await fetch('/api' + url, finalOptions);

        if (response.status === 401 || response.status === 403) {
            console.warn('Unauthorized or Forbidden, redirecting to login...');
            window.location.href = '/login';
            throw new Error(`HTTP ${response.status}: Unauthorized`);
        }

        if (!response.ok) {
            try {
                const errorData = await response.json();
                throw new Error(`HTTP ${response.status}: ${errorData.message || response.statusText}`);
            } catch (jsonError) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
        }

        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            return await response.json();
        }

        return await response.text();

    } catch (error) {
        console.error('API call failed:', error);
        throw error;
    }
}

// ==================== ФУНКЦИИ ДЛЯ ПОЛЬЗОВАТЕЛЯ ====================
async function getCurrentUser() {
    try {
        return await apiFetch('/user/me');
    } catch (error) {
        console.error('Failed to get current user:', error);
        return null;
    }
}

// ==================== ПРОФИЛЬ ПОЛЬЗОВАТЕЛЯ ====================

// ✅ Добавьте async перед функцией
async function getUserGroups() {
const container = document.getElementById('addUserGroup');
if (!container) {
    console.warn('Элемент #addUserGroup не найден в DOM!');
    return;
}
    try {
        // ✅ Покажите состояние загрузки
        container.innerHTML = `
            <option value="">Загрузка групп...</option>
        `;

        // ✅ Добавьте await, чтобы дождаться данных
        const groups = await apiFetch('/groups');

        // ✅ Теперь groups — это массив, можно использовать .map()
        if (!groups || groups.length === 0) {
            container.innerHTML = '<option value="">Нет доступных групп</option>';
            return;
        }

        // ✅ Генерируем опции
        // Используем groupName, как у вас в коде
        const optionsHtml = groups.map(group => `
            <option value="${group.id}" data-name="${group.groupName}">${escapeHtml(group.groupName)}</option>
        `).join('');

        // ✅ Вставляем опции в select
        container.innerHTML = `
            <option value="">Выберите группу</option>
            ${optionsHtml}
        `;

    } catch (error) {
        console.error('Ошибка при загрузке групп:', error);
        container.innerHTML = `
            <option value="">Ошибка загрузки</option>
        `;
    }
}

// ✅ Вспомогательная функция для защиты от XSS
function escapeHtml(text) {
    if (!text) return text;
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function setupProfileClick() {
    const userNameElement = document.getElementById('userNameSidebar');
    if (userNameElement) {
        userNameElement.style.cursor = 'pointer';
        userNameElement.title = 'Нажмите для просмотра профиля';
        userNameElement.addEventListener('click', showUserProfile);
    }
}

async function showUserProfile() {
    try {
        const user = await getCurrentUser();
        if (!user) return;

        // Основная информация
        document.getElementById('profileFullName').textContent =
            user.fullName || user.name || user.username || 'Пользователь';

        const roleElement = document.getElementById('profileRole');
        const role = user.profile || user.role || 'student';
        roleElement.textContent = getRoleName(role);
        roleElement.setAttribute('data-role', role);

        document.getElementById('profileUsername').textContent = user.username || '—';
        document.getElementById('profileEmail').textContent = user.email || 'не указан';

        let groupText = '—';
        if (role === 'student') {
            groupText = user.groupName || user.group || 'Без группы';
        }
        document.getElementById('profileGroup').textContent = groupText;

        // Информация о сроке действия пароля
        const passwordExpiryElement = document.getElementById('passwordExpiryInfo');
        if (passwordExpiryElement && user.passwordExpiryDate) {
            const expiryDate = new Date(user.passwordExpiryDate);
            const now = new Date();
            const daysRemaining = user.daysUntilExpiry;

            if (user.passwordExpired) {
                passwordExpiryElement.innerHTML = `
                    <div class="alert alert-danger" style="margin: 10px 0; padding: 10px;">
                        <i class="fas fa-exclamation-triangle"></i>
                        <strong>Внимание!</strong> Срок действия пароля истек!
                        <button class="btn btn-warning btn-sm" onclick="showChangePasswordModal()" style="margin-left: 10px;">
                            Сменить пароль
                        </button>
                    </div>
                `;
            } else if (daysRemaining <= 7) {
                passwordExpiryElement.innerHTML = `
                    <div class="alert alert-warning" style="margin: 10px 0; padding: 10px;">
                        <i class="fas fa-clock"></i>
                        <strong>Внимание!</strong> Срок действия пароля истекает через ${daysRemaining} дней.
                        <button class="btn btn-warning btn-sm" onclick="showChangePasswordModal()" style="margin-left: 10px;">
                            Сменить пароль
                        </button>
                    </div>
                `;
            } else {
                passwordExpiryElement.innerHTML = `
                    <div class="alert alert-success" style="margin: 10px 0; padding: 10px;">
                        <i class="fas fa-check-circle"></i>
                        <strong>Срок действия пароля:</strong> ${daysRemaining} дней
                    </div>
                `;
            }
        } else if (passwordExpiryElement && !user.passwordExpiryDate) {
            passwordExpiryElement.innerHTML = `
                <div class="alert alert-info" style="margin: 10px 0; padding: 10px;">
                    <i class="fas fa-info-circle"></i>
                    Срок действия пароля не ограничен
                </div>
            `;
        }

        // Количество проектов
        try {
            let projects = await apiFetch('/projects/my').catch(() => []);
            document.getElementById('profileProjectsCount').textContent =
                Array.isArray(projects) ? projects.length : 0;
        } catch (e) {
            document.getElementById('profileProjectsCount').textContent = '0';
        }

        const modal = document.getElementById('profileModal');
        if (modal) {
            modal.classList.add('active');
        }

    } catch (error) {
        console.error('Error loading profile:', error);
        showNotification('Ошибка загрузки профиля', 'error');
    }
}

function getRoleName(role) {
    const roles = {
        'admin': 'Администратор',
        'teacher': 'Преподаватель',
        'student': 'Студент'
    };
    return roles[role] || role;
}

// ==================== СМЕНА ПАРОЛЯ ====================
function showChangePasswordModal() {
    console.log('Открытие модального окна смены пароля');

    const profileModal = document.getElementById('profileModal');
    if (profileModal) {
        profileModal.classList.remove('active');
    }

    const currentPassword = document.getElementById('currentPassword');
    const newPassword = document.getElementById('newPassword');
    const confirmPassword = document.getElementById('confirmPassword');

    if (currentPassword) currentPassword.value = '';
    if (newPassword) newPassword.value = '';
    if (confirmPassword) confirmPassword.value = '';

    resetPasswordStrength();

    const modal = document.getElementById('changePasswordModal');
    if (modal) {
        modal.classList.add('active');

        setTimeout(() => {
            if (currentPassword) currentPassword.focus();
        }, 100);
    }
}

function resetPasswordStrength() {
    const bars = document.querySelectorAll('.strength-bar');
    bars.forEach(bar => {
        bar.className = 'strength-bar';
    });

    const strengthText = document.querySelector('.strength-text');
    if (strengthText) {
        strengthText.textContent = 'Сложность пароля';
    }
}

function checkPasswordStrength(password) {
    const bars = document.querySelectorAll('.strength-bar');
    const strengthText = document.querySelector('.strength-text');

    if (!password) {
        resetPasswordStrength();
        return;
    }

    let strength = 0;

    if (password.length >= 8) strength++;
    if (password.length >= 10) strength++;
    if (/\d/.test(password)) strength++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
    if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) strength++;

    strength = Math.min(strength, 3);

    bars.forEach((bar, index) => {
        bar.className = 'strength-bar';
        if (index < strength) {
            if (strength === 1) bar.classList.add('weak');
            else if (strength === 2) bar.classList.add('medium');
            else if (strength >= 3) bar.classList.add('strong');
        }
    });

    const strengthNames = ['', 'Слабый', 'Средний', 'Сильный'];
    if (strengthText) {
        strengthText.textContent = strengthNames[strength] || 'Сложность пароля';
    }
}

async function changePassword() {
    console.log('Функция changePassword вызвана');

    const currentPassword = document.getElementById('currentPassword')?.value.trim();
    const newPassword = document.getElementById('newPassword')?.value.trim();
    const confirmPassword = document.getElementById('confirmPassword')?.value.trim();

    if (!currentPassword || !newPassword || !confirmPassword) {
        showNotification('Заполните все поля!', 'warning');
        return;
    }

    if (newPassword !== confirmPassword) {
        showNotification('Новые пароли не совпадают!', 'error');
        return;
    }

    if (newPassword.length < 8) {
        showNotification('Пароль должен содержать минимум 8 символов!', 'warning');
        return;
    }

    if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
        showNotification('Пароль должен содержать буквы и цифры!', 'warning');
        return;
    }

    const submitBtn = document.getElementById('confirmPasswordChangeBtn');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Изменение...';
    }

    try {
        console.log('Отправка запроса на смену пароля...');

        const response = await apiFetch('/user/change-password', {
            method: 'POST',
            body: JSON.stringify({
                currentPassword: currentPassword,
                newPassword: newPassword
            })
        });

        console.log('Ответ от сервера:', response);
        showNotification('Пароль успешно изменен!', 'success');

        const modal = document.getElementById('changePasswordModal');
        if (modal) {
            modal.classList.remove('active');
        }

        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';

        resetPasswordStrength();

    } catch (error) {
        console.error('Error changing password:', error);

        let errorMessage = 'Ошибка при смене пароля';

        if (error.message.includes('400')) {
            if (error.message.toLowerCase().includes('current')) {
                errorMessage = 'Неверный текущий пароль';
            } else {
                errorMessage = 'Неверные данные. Проверьте введенные значения';
            }
        } else if (error.message.includes('401') || error.message.includes('403')) {
            errorMessage = 'Сессия истекла. Пожалуйста, войдите заново';
            setTimeout(() => {
                window.location.href = '/login';
            }, 2000);
        } else {
            errorMessage = `Ошибка: ${error.message}`;
        }

        showNotification(errorMessage, 'error');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = 'Изменить пароль';
        }
    }
}

function setupPasswordInputListeners() {
    const newPasswordInput = document.getElementById('newPassword');
    if (newPasswordInput) {
        if (window.passwordStrengthHandler) {
            newPasswordInput.removeEventListener('input', window.passwordStrengthHandler);
        }

        window.passwordStrengthHandler = (e) => {
            checkPasswordStrength(e.target.value);
        };

        newPasswordInput.addEventListener('input', window.passwordStrengthHandler);
    }

    const passwordInputs = ['currentPassword', 'newPassword', 'confirmPassword'];
    passwordInputs.forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            if (window.passwordEnterHandler) {
                input.removeEventListener('keydown', window.passwordEnterHandler);
            }

            window.passwordEnterHandler = (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    changePassword();
                }
            };

            input.addEventListener('keydown', window.passwordEnterHandler);
        }
    });
}

// ==================== ТЕМА ====================
function initThemeToggle() {
    const themeToggle = document.getElementById('themeToggle');
    if (!themeToggle) return;

    const savedTheme = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    if (savedTheme === 'dark' || (!savedTheme && prefersDark)) {
        document.body.classList.add('dark-mode');
        updateThemeIcon(true);
    }

    themeToggle.addEventListener('click', () => {
        const isDark = document.body.classList.toggle('dark-mode');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        updateThemeIcon(isDark);
    });
}

function updateThemeIcon(isDark) {
    const themeToggle = document.getElementById('themeToggle');
    if (!themeToggle) return;

    const icon = themeToggle.querySelector('i');
    const span = themeToggle.querySelector('span');

    if (isDark) {
        icon.className = 'fas fa-sun';
        span.textContent = 'Светлая тема';
    } else {
        icon.className = 'fas fa-moon';
        span.textContent = 'Тёмная тема';
    }
}

// ==================== НАВИГАЦИЯ ====================
function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item:not(#logoutBtn)');
    const sections = {
        'dashboard': document.getElementById('dashboard'),
        'admin-projects': document.getElementById('admin-projects'),
        'admin-groups': document.getElementById('admin-groups'),
        'admin-users': document.getElementById('admin-users')
    };

    navItems.forEach(item => {
        item.addEventListener('click', async () => {
            const page = item.dataset.page;

            Object.keys(sections).forEach(key => {
                if (sections[key]) {
                    sections[key].classList.toggle('active', key === page);
                }
            });

            navItems.forEach(i => i.classList.toggle('active', i === item));

            const pageTitle = document.querySelector('.page-title');
            if (pageTitle) {
                pageTitle.textContent = getPageTitle(page);
            }

            await loadSectionContent(page);
        });
    });

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            try {
                await fetch('/logout', {
                    method: 'POST',
                    credentials: 'include'
                });
                window.location.href = '/login';
            } catch (error) {
                console.error('Logout failed:', error);
                window.location.href = '/login';
            }
        });
    }
}

// ==================== НАСТРОЙКА МОДАЛЬНЫХ ОКОН ====================
function setupModalListeners() {
    document.querySelectorAll('.close-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const modal = btn.closest('.modal');
            if (modal) {
                modal.classList.remove('active');
            }
        });
    });

    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.classList.remove('active');
        }
    });

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal.active').forEach(modal => {
                modal.classList.remove('active');
            });
        }
    });
}

function setupProfileModalListeners() {
    setupProfileClick();

    const closeProfileBtn = document.getElementById('closeProfileModal');
    if (closeProfileBtn) {
        closeProfileBtn.addEventListener('click', () => {
            document.getElementById('profileModal').classList.remove('active');
        });
    }

    const changePasswordBtn = document.getElementById('changePasswordBtn');
    if (changePasswordBtn) {
        changePasswordBtn.removeEventListener('click', window.changePasswordBtnHandler);

        window.changePasswordBtnHandler = (e) => {
            e.preventDefault();
            showChangePasswordModal();
        };

        changePasswordBtn.addEventListener('click', window.changePasswordBtnHandler);
    }

    const closePasswordBtn = document.getElementById('closePasswordModal');
    const cancelPasswordBtn = document.getElementById('cancelPasswordChangeBtn');

    if (closePasswordBtn) {
        closePasswordBtn.addEventListener('click', () => {
            document.getElementById('changePasswordModal').classList.remove('active');
        });
    }

    if (cancelPasswordBtn) {
        cancelPasswordBtn.addEventListener('click', () => {
            document.getElementById('changePasswordModal').classList.remove('active');
        });
    }

    const confirmPasswordBtn = document.getElementById('confirmPasswordChangeBtn');
    if (confirmPasswordBtn) {
        const newBtn = confirmPasswordBtn.cloneNode(true);
        confirmPasswordBtn.parentNode.replaceChild(newBtn, confirmPasswordBtn);

        newBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            changePassword();
        });
    }

    setupPasswordInputListeners();
}

// ==================== ФУНКЦИИ ФИЛЬТРАЦИИ ====================
function applyProjectFilters() {
    const searchInput = document.getElementById('adminProjectSearch');
    const statusFilter = document.getElementById('adminProjectStatusFilter');

    if (!searchInput || !statusFilter) return;

    const searchTerm = searchInput.value.toLowerCase();
    const selectedStatus = statusFilter.value;

    const rows = document.querySelectorAll('#adminProjectTable tr[data-project-name]');
    if (!rows.length) return;

    let visibleCount = 0;
    rows.forEach(row => {
        const title = row.querySelector('td:first-child')?.textContent?.toLowerCase() || '';
        const status = row.dataset.projectStatus || '';

        const matchesSearch = title.includes(searchTerm);
        const matchesStatus = !selectedStatus || status === selectedStatus;
        const isVisible = matchesSearch && matchesStatus;

        row.style.display = isVisible ? '' : 'none';
        if (isVisible) visibleCount++;
    });

    const tableInfo = document.querySelector('.table-footer .table-info:first-child');
    if (tableInfo) {
        tableInfo.textContent = `Найдено проектов: ${visibleCount}`;
    }
}

function filterProjectsByStatus(status) {
    const statusFilter = document.getElementById('adminProjectStatusFilter');
    if (statusFilter) {
        statusFilter.value = status;
        applyProjectFilters();
    }
}

function applyGroupFilters() {
    const searchInput = document.getElementById('adminGroupSearch');
    const statusFilter = document.getElementById('adminGroupStatusFilter');

    if (!searchInput || !statusFilter) return;

    const searchTerm = searchInput.value.toLowerCase();
    const selectedStatus = statusFilter.value;

    const rows = document.querySelectorAll('#adminGroupTable tr[data-group-name]');
    if (!rows.length) return;

    let visibleCount = 0;
    rows.forEach(row => {
        const name = row.querySelector('td:first-child')?.textContent?.toLowerCase() || '';
        const status = row.dataset.groupStatus || '';

        const matchesSearch = name.includes(searchTerm);
        const matchesStatus = !selectedStatus || status === selectedStatus;
        const isVisible = matchesSearch && matchesStatus;

        row.style.display = isVisible ? '' : 'none';
        if (isVisible) visibleCount++;
    });

    const tableInfo = document.querySelector('.table-footer .table-info');
    if (tableInfo) {
        tableInfo.textContent = `Найдено групп: ${visibleCount}`;
    }
}

function applyUserFilters() {
    const searchInput = document.getElementById('adminUserSearch');
    const roleFilter = document.getElementById('adminUserRoleFilter');

    if (!searchInput || !roleFilter) return;

    const searchTerm = searchInput.value.toLowerCase();
    const selectedRole = roleFilter.value;

    const rows = document.querySelectorAll('#adminUserTable tr[data-username]');
    if (!rows.length) return;

    let visibleCount = 0;
    rows.forEach(row => {
        const username = row.querySelector('td:first-child code')?.textContent?.toLowerCase() || '';
        const name = row.querySelector('td:nth-child(2)')?.textContent?.toLowerCase() || '';
        const role = row.dataset.userRole || '';

        const matchesSearch = username.includes(searchTerm) || name.includes(searchTerm);
        const matchesRole = !selectedRole || role === selectedRole;
        const isVisible = matchesSearch && matchesRole;

        row.style.display = isVisible ? '' : 'none';
        if (isVisible) visibleCount++;
    });

    const tableInfo = document.querySelector('.table-footer .table-info');
    if (tableInfo) {
        tableInfo.textContent = `Найдено пользователей: ${visibleCount}`;
    }
}

// ==================== ФУНКЦИИ ДЛЯ МОДАЛЬНЫХ ОКОН ====================
function showAddProjectModal() {
    const modal = document.getElementById('addProjectModal');
    if (modal) {
        modal.classList.add('active');
    }
}

function showAddGroupModal() {
    const modal = document.getElementById('addGroupModal');
    if (modal) {
        modal.classList.add('active');
    }
}

async function showAddUserModal() {
    const modal = document.getElementById('addUserModal');
    if (modal) {
        modal.classList.add('active');
        await getUserGroups();
    }
}

async function goToProjectsAndRefresh() {
    const projectsNav = document.querySelector('.nav-item[data-page="admin-projects"]');
    if (projectsNav) {
        projectsNav.click();
        await refreshProjectsList(true);
    }
}

async function refreshProjectsList(force) {
    console.log('refreshProjectsList called with force:', force);
    return throttledFetchAndUpdateProjects();
}

function refreshProjectsAndShow() {
    refreshProjectsList(true);
}

// ==================== WEBSOCKET ФУНКЦИИ ====================
function connectWebSocket() {
    console.log('🔌 Попытка подключения к WebSocket...');

    if (typeof SockJS === 'undefined' || typeof Stomp === 'undefined') {
        console.warn('SockJS или Stomp не загружены, загружаем...');
        loadWebSocketLibraries();
        return;
    }

    try {
        const socket = new SockJS('/ws-notifications');
        stompClient = Stomp.over(socket);
        stompClient.debug = null;
        stompClient.reconnect_delay = 5000;

        stompClient.connect({},
            function(frame) {
                console.log('✅ WebSocket подключен!');
                isWebSocketConnected = true;
                reconnectAttempts = 0;
                showToast('Подключение к серверу уведомлений установлено', 'success');

                stompClient.subscribe('/topic/admin-notifications', function(message) {
                    try {
                        const notification = JSON.parse(message.body);
                        console.log('📨 Получено WebSocket уведомление:', notification);
                        handleWebSocketNotification(notification);
                    } catch (e) {
                        console.error('Ошибка при обработке уведомления:', e);
                    }
                });

                stompClient.subscribe('/user/queue/notifications', function(message) {
                    try {
                        const notification = JSON.parse(message.body);
                        console.log('📨 Получено персональное уведомление:', notification);
                        handleWebSocketNotification(notification);
                    } catch (e) {
                        console.error('Ошибка при обработке персонального уведомления:', e);
                    }
                });

                checkUnreadNotifications();
            },
            function(error) {
                console.error('❌ Ошибка WebSocket подключения:', error);
                isWebSocketConnected = false;
                reconnectWebSocket();
            }
        );

    } catch (error) {
        console.error('❌ Ошибка при создании WebSocket соединения:', error);
        isWebSocketConnected = false;
        reconnectWebSocket();
    }
}

function loadWebSocketLibraries() {
    if (typeof SockJS === 'undefined') {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/sockjs-client@1/dist/sockjs.min.js';
        script.onload = function() {
            console.log('✅ SockJS загружен');
            loadStompLibrary();
        };
        script.onerror = function() {
            console.error('❌ Ошибка загрузки SockJS');
            startFallbackPolling();
        };
        document.head.appendChild(script);
    } else {
        loadStompLibrary();
    }
}

function loadStompLibrary() {
    if (typeof Stomp === 'undefined') {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/stompjs@2.3.3/lib/stomp.min.js';
        script.onload = function() {
            console.log('✅ Stomp загружен');
            setTimeout(connectWebSocket, 500);
        };
        script.onerror = function() {
            console.error('❌ Ошибка загрузки Stomp');
            startFallbackPolling();
        };
        document.head.appendChild(script);
    } else {
        connectWebSocket();
    }
}

function reconnectWebSocket() {
    if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        reconnectAttempts++;
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000);
        console.log(`🔄 Попытка переподключения ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS} через ${delay/1000}с...`);

        setTimeout(() => {
            if (!isWebSocketConnected) {
                connectWebSocket();
            }
        }, delay);
    } else {
        console.warn('⚠️ Достигнуто максимальное количество попыток переподключения');
        startFallbackPolling();
    }
}

function startFallbackPolling() {
    console.log('🔄 Переключение на периодические запросы');
    showToast('Используется режим периодического обновления', 'info');
    startNotificationPolling();
}

// ==================== ФУНКЦИИ ДЛЯ УВЕДОМЛЕНИЙ ====================
function startNotificationPolling() {
    if (notificationCheckInterval) {
        clearInterval(notificationCheckInterval);
    }

    console.log('🔄 Запуск периодической проверки уведомлений (каждые 5 секунд)');

    notificationCheckInterval = setInterval(() => {
        checkUnreadNotifications();
    }, 5000);

    setTimeout(() => {
        checkUnreadNotifications();
    }, 1000);
}

async function checkUnreadNotifications() {
    if (processingNotification) {
        return;
    }

    processingNotification = true;

    try {
        const unreadNotifications = await apiFetch('/notifications/unread');

        updateNotificationBadge(unreadNotifications.length);

        if (unreadNotifications.length !== fixedUnreadNotifications) {
            console.log('📨 Новые непрочитанные уведомления:', unreadNotifications.length);

            const now = Date.now();
            if (now - lastUpdateTime > UPDATE_THROTTLE_MS && !isUpdatingProjects) {
                throttledFetchAndUpdateProjects();
            }

            const shownNotifications = JSON.parse(sessionStorage.getItem('shownNotifications') || '[]');

            unreadNotifications.forEach(notification => {
                if (!shownNotifications.includes(notification.id)) {
                    showNotificationPopup(notification);
                    shownNotifications.push(notification.id);
                }
            });

            if (shownNotifications.length > 20) {
                shownNotifications.splice(0, shownNotifications.length - 20);
            }
            sessionStorage.setItem('shownNotifications', JSON.stringify(shownNotifications));

            const menu = document.getElementById('notificationMenu');
            if (menu && menu.classList.contains('show')) {
                await loadNotifications();
            }

            fixedUnreadNotifications = unreadNotifications.length;
        }

    } catch (error) {
        console.error('Ошибка при проверке уведомлений:', error);
    } finally {
        processingNotification = false;
    }
}

function handleWebSocketNotification(notification) {
    if (!notification || !notification.id) {
        console.error('❌ Некорректное уведомление:', notification);
        return;
    }

    if (processedNotifications.has(notification.id)) {
        console.log('⚠️ Уведомление уже обработано, пропускаем:', notification.id);
        return;
    }

    processedNotifications.add(notification.id);

    if (processedNotifications.size > 100) {
        const iterator = processedNotifications.values();
        for (let i = 0; i < 20; i++) {
            processedNotifications.delete(iterator.next().value);
        }
    }

    console.log('🔄 Обработка уведомления:', notification);

    showNotificationPopup(notification);
    updateNotificationBadge();

    const menu = document.getElementById('notificationMenu');
    if (menu && menu.classList.contains('show')) {
        addNotificationToMenu(notification);
    }

    if (notification.type === 'PROJECT_PENDING' ||
        notification.message?.toLowerCase().includes('новый проект')) {

        console.log('📋 Новый проект на рассмотрении!');
        throttledFetchAndUpdateProjects();
        showProjectPendingAlert(notification);
    }
}

function showNotificationPopup(notification) {
    const popup = document.createElement('div');
    popup.className = 'notification-popup';

    let icon = 'fa-bell';
    let bgColor = '#1a73e8';
    let title = 'Новое уведомление';

    if (notification.type === 'PROJECT_PENDING') {
        icon = 'fa-clock';
        bgColor = '#f9ab00';
        title = '⏳ Новый проект на рассмотрении';
    } else if (notification.type === 'PROJECT_APPROVED') {
        icon = 'fa-check-circle';
        bgColor = '#34a853';
        title = '✅ Проект подтвержден';
    } else if (notification.type === 'PROJECT_REJECTED') {
        icon = 'fa-times-circle';
        bgColor = '#ea4335';
        title = '❌ Проект отклонен';
    } else if (notification.type === 'PROJECT_STATUS_CHANGED') {
        icon = 'fa-sync-alt';
        bgColor = '#1a73e8';
        title = '🔄 Статус проекта изменен';
    }

    const pendingCount = projectsData.filter(p => {
        const status = (p.status || '').toLowerCase();
        return status === 'pending' || status === 'waiting';
    }).length;

    popup.innerHTML = `
        <div class="notification-popup-content" style="border-left-color: ${bgColor}">
            <div class="notification-popup-icon" style="background: ${bgColor}20; color: ${bgColor}">
                <i class="fas ${icon}"></i>
            </div>
            <div class="notification-popup-body">
                <div class="notification-popup-title">${title}</div>
                <div class="notification-popup-message">${escapeHtml(notification.message)}</div>
                <div class="notification-popup-time">${new Date().toLocaleTimeString()}</div>
                ${pendingCount > 0 ? `<div class="notification-popup-count">На рассмотрении: ${pendingCount}</div>` : ''}
            </div>
            <button class="notification-popup-close" onclick="this.parentElement.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        </div>
    `;

    let container = document.getElementById('notification-popup-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'notification-popup-container';
        document.body.appendChild(container);
    }

    container.appendChild(popup);

    setTimeout(() => {
        if (popup.parentElement) {
            popup.style.animation = 'slideOutRight 0.3s ease-out';
            setTimeout(() => popup.remove(), 300);
        }
    }, 7000);
}

function showProjectPendingAlert(notification) {
    if (document.querySelector('.new-project-alert')) {
        return;
    }

    const pendingCount = projectsData.filter(p => {
        const status = (p.status || '').toLowerCase();
        return status === 'pending' || status === 'waiting';
    }).length;

    const alertHtml = `
        <div class="alert alert-warning alert-dismissible fade show new-project-alert" role="alert" style="margin: 20px; animation: slideDown 0.3s ease-out; border-left: 4px solid #f9ab00; background: #fff3e0;">
            <div class="alert-content" style="display: flex; align-items: center; gap: 15px; flex-wrap: wrap;">
                <i class="fas fa-exclamation-triangle" style="color: #f9ab00; font-size: 24px;"></i>
                <div class="alert-text">
                    <strong>⚠️ Новый проект на рассмотрении!</strong><br>
                    ${escapeHtml(notification.message || 'Появился новый проект, требующий подтверждения')}
                    <br><small>Всего на рассмотрении: <strong>${pendingCount}</strong></small>
                </div>
                <div class="alert-actions" style="margin-left: auto; display: flex; gap: 10px;">
                    <button class="btn btn-sm btn-primary" onclick="goToProjectsAndRefresh()">
                        <i class="fas fa-eye"></i> Перейти к проектам
                    </button>
                    <button class="btn btn-sm btn-outline-secondary" onclick="refreshProjectsAndShow()">
                        <i class="fas fa-sync-alt"></i> Обновить
                    </button>
                    <button type="button" class="close" onclick="this.closest('.alert').remove()" style="padding: 0 5px;">
                        <span>&times;</span>
                    </button>
                </div>
            </div>
        </div>
    `;

    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
        document.querySelectorAll('.new-project-alert').forEach(el => el.remove());
        mainContent.insertAdjacentHTML('afterbegin', alertHtml);
    }
}

function updateNotificationBadge(count) {
    const badge = document.getElementById('notificationBadge');
    const icon = document.getElementById('notificationIcon');

    if (!badge || !icon) return;

    if (count > 0) {
        badge.textContent = count > 9 ? '9+' : count;
        badge.style.display = 'inline-block';
        icon.classList.add('has-notifications');
    } else {
        badge.style.display = 'none';
        icon.classList.remove('has-notifications');
    }
}

// ==================== МЕНЮ УВЕДОМЛЕНИЙ ====================
async function toggleNotificationMenu() {
    const menu = document.getElementById('notificationMenu');
    const icon = document.getElementById('notificationIcon');

    if (!menu || !icon) return;

    if (menu.classList.contains('show')) {
        menu.classList.remove('show');
        icon.classList.remove('active');
        isNotificationMenuOpen = false;
    } else {
        menu.classList.add('show');
        icon.classList.add('active');
        isNotificationMenuOpen = true;
        await loadNotifications();
    }
}

function closeNotificationMenu() {
    const menu = document.getElementById('notificationMenu');
    const icon = document.getElementById('notificationIcon');

    if (menu) menu.classList.remove('show');
    if (icon) icon.classList.remove('active');
    isNotificationMenuOpen = false;
}

async function loadNotifications() {
    const list = document.getElementById('notificationList');
    if (!list) return;

    try {
        list.innerHTML = '<div class="loading">Загрузка уведомлений...</div>';

        const notifications = await apiFetch('/notifications');
        renderNotifications(notifications);

        const unreadCount = notifications.filter(n => !n.read).length;
        updateNotificationBadge(unreadCount);

    } catch (error) {
        console.error('Ошибка загрузки уведомлений:', error);
        list.innerHTML = '<div class="error-item">Ошибка загрузки уведомлений</div>';
    }
}

function renderNotifications(notifications) {
    const list = document.getElementById('notificationList');
    if (!list) return;

    if (!notifications || notifications.length === 0) {
        list.innerHTML = '<div class="empty-notifications">Нет уведомлений</div>';
        return;
    }

    const sorted = [...notifications].sort((a, b) =>
        new Date(b.createdAt) - new Date(a.createdAt)
    );

    list.innerHTML = sorted.map(notification => {
        const { icon, bgColor } = getNotificationStyle(notification.type);
        const timeAgo = getTimeAgo(new Date(notification.createdAt));
        const isRead = notification.read ? 'read' : 'unread';

        return `
            <div class="notification-item ${isRead}" data-id="${notification.id}" onclick="markNotificationRead('${notification.id}')">
                <div class="notification-icon-small" style="background: ${bgColor}20; color: ${bgColor}">
                    <i class="fas ${icon}"></i>
                </div>
                <div class="notification-content">
                    <div class="notification-text">${escapeHtml(notification.message)}</div>
                    <div class="notification-time">${timeAgo}</div>
                </div>
                ${!notification.read ? '<span class="unread-dot"></span>' : ''}
            </div>
        `;
    }).join('');
}

function addNotificationToMenu(notification) {
    const list = document.getElementById('notificationList');
    if (!list) return;

    if (list.children.length === 1 &&
        (list.children[0].classList.contains('empty-notifications') ||
         list.children[0].classList.contains('loading'))) {
        list.innerHTML = '';
    }

    const { icon, bgColor } = getNotificationStyle(notification.type);
    const timeAgo = 'только что';

    const notificationHtml = `
        <div class="notification-item unread" data-id="${notification.id}" onclick="markNotificationRead('${notification.id}')">
            <div class="notification-icon-small" style="background: ${bgColor}20; color: ${bgColor}">
                <i class="fas ${icon}"></i>
            </div>
            <div class="notification-content">
                <div class="notification-text">${escapeHtml(notification.message)}</div>
                <div class="notification-time">${timeAgo}</div>
            </div>
            <span class="unread-dot"></span>
        </div>
    `;

    list.insertAdjacentHTML('afterbegin', notificationHtml);

    while (list.children.length > 20) {
        list.removeChild(list.lastChild);
    }
}

function getNotificationStyle(type) {
    switch (type) {
        case 'PROJECT_PENDING':
            return {
                icon: 'fa-clock',
                bgColor: '#f9ab00',
                title: '⏳ Новый проект'
            };
        case 'PROJECT_APPROVED':
            return {
                icon: 'fa-check-circle',
                bgColor: '#34a853',
                title: '✅ Проект подтвержден'
            };
        case 'PROJECT_REJECTED':
            return {
                icon: 'fa-times-circle',
                bgColor: '#ea4335',
                title: '❌ Проект отклонен'
            };
        case 'PROJECT_STATUS_CHANGED':
            return {
                icon: 'fa-sync-alt',
                bgColor: '#1a73e8',
                title: '🔄 Статус изменен'
            };
        default:
            return {
                icon: 'fa-bell',
                bgColor: '#1a73e8',
                title: 'Новое уведомление'
            };
    }
}

async function markNotificationRead(notificationId) {
    try {
        await apiFetch(`/notifications/${notificationId}/read`, {
            method: 'PUT'
        });

        const item = document.querySelector(`.notification-item[data-id="${notificationId}"]`);
        if (item) {
            item.classList.remove('unread');
            item.classList.add('read');
            const dot = item.querySelector('.unread-dot');
            if (dot) dot.remove();
        }

        const unread = await apiFetch('/notifications/unread');
        updateNotificationBadge(unread.length);

    } catch (error) {
        console.error('Ошибка отметки уведомления как прочитанного:', error);
    }
}

async function markAllNotificationsRead() {
    try {
        await apiFetch('/notifications/read-all', {
            method: 'PUT'
        });

        document.querySelectorAll('.notification-item.unread').forEach(item => {
            item.classList.remove('unread');
            item.classList.add('read');
            const dot = item.querySelector('.unread-dot');
            if (dot) dot.remove();
        });

        updateNotificationBadge(0);
        showToast('Все уведомления отмечены как прочитанные', 'success');

    } catch (error) {
        console.error('Ошибка отметки всех уведомлений как прочитанных:', error);
    }
}

function showAllNotifications() {
    const menu = document.getElementById('notificationMenu');
    if (menu) menu.classList.remove('show');

    const icon = document.getElementById('notificationIcon');
    if (icon) icon.classList.remove('active');

    const modal = document.getElementById('allNotificationsModal');
    if (modal) {
        loadAllNotifications();
        modal.classList.add('active');
    }
}

async function loadAllNotifications() {
    const list = document.getElementById('allNotificationsList');
    if (!list) return;

    try {
        list.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Загрузка...</div>';

        const notifications = await apiFetch('/notifications');

        if (!notifications || notifications.length === 0) {
            list.innerHTML = '<div class="empty-notifications">Нет уведомлений</div>';
            return;
        }

        const sorted = [...notifications].sort((a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt)
        );

        list.innerHTML = sorted.map(notification => {
            const { icon, bgColor } = getNotificationStyle(notification.type);
            const date = new Date(notification.createdAt).toLocaleString('ru-RU');

            return `
                <div class="notification-item ${notification.read ? 'read' : 'unread'}" data-id="${notification.id}">
                    <div class="notification-icon-small" style="background: ${bgColor}20; color: ${bgColor}">
                        <i class="fas ${icon}"></i>
                    </div>
                    <div class="notification-content">
                        <div class="notification-text">${escapeHtml(notification.message)}</div>
                        <div class="notification-time">${date}</div>
                    </div>
                    ${!notification.read ? '<span class="unread-dot"></span>' : ''}
                </div>
            `;
        }).join('');

    } catch (error) {
        console.error('Ошибка загрузки всех уведомлений:', error);
        list.innerHTML = '<div class="error-item">Ошибка загрузки уведомлений</div>';
    }
}

function getTimeAgo(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 60) return 'только что';
    if (diffMin < 60) return `${diffMin} мин назад`;
    if (diffHour < 24) return `${diffHour} ч назад`;
    if (diffDay < 7) return `${diffDay} д назад`;

    return date.toLocaleDateString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
}

// ==================== ОБНОВЛЕНИЕ ПРОЕКТОВ ====================
async function throttledFetchAndUpdateProjects() {
    const now = Date.now();

    if (isUpdatingProjects) {
        console.log('🔄 Обновление уже выполняется, пропускаем...');
        return projectsData;
    }

    if (now - lastUpdateTime < UPDATE_THROTTLE_MS) {
        console.log(`⏳ Слишком частое обновление, пропускаем. Прошло: ${now - lastUpdateTime}ms`);
        return projectsData;
    }

    isUpdatingProjects = true;

    try {
        console.log('🔄 Обновление данных проектов...');
        const projects = await apiFetch('/projects');
        console.log(`📊 Получено ${projects.length} проектов`);

        projectsData = projects;
        lastUpdateTime = Date.now();

        const pendingCount = projects.filter(p => {
            const status = (p.status || '').toLowerCase();
            return status === 'pending' || status === 'waiting';
        }).length;

        updateProjectsNavBadge(pendingCount);

        const projectsSection = document.getElementById('admin-projects');
        if (projectsSection && projectsSection.classList.contains('active')) {
            await renderAdminProjectsSection(projects);
        }

        const dashboardSection = document.getElementById('dashboard');
        if (dashboardSection && dashboardSection.classList.contains('active')) {
            await loadDashboardSection();
        }

        return projects;

    } catch (error) {
        console.error('❌ Ошибка при обновлении проектов:', error);
        throw error;
    } finally {
        isUpdatingProjects = false;
    }
}

function updateProjectsNavBadge(count) {
    const projectsNavItem = document.querySelector('.nav-item[data-page="admin-projects"]');
    if (projectsNavItem) {
        const oldBadge = projectsNavItem.querySelector('.nav-badge');
        if (oldBadge) oldBadge.remove();

        if (count > 0) {
            const badge = document.createElement('span');
            badge.className = 'nav-badge';
            badge.textContent = count > 9 ? '9+' : count;
            projectsNavItem.style.position = 'relative';
            projectsNavItem.appendChild(badge);
        }
    }
}

// ==================== ЗАГРУЗКА СЕКЦИЙ ====================
function getPageTitle(page) {
    const titles = {
        'dashboard': 'Администрирование — ИУЦТ',
        'admin-projects': 'Управление темами проектов',
        'admin-groups': 'Управление группами',
        'admin-users': 'Управление пользователями'
    };
    return titles[page] || 'Админка — ИУЦТ';
}

async function loadSectionContent(section) {
    switch (section) {
        case 'dashboard':
            await loadDashboardSection();
            break;
        case 'admin-projects':
            await loadAdminProjectsSection();
            break;
        case 'admin-groups':
            await loadAdminGroupsSection();
            break;
        case 'admin-users':
            await loadAdminUsersSection();
            break;
    }
}

async function loadDashboardSection() {
    const container = document.getElementById('dashboard');
    if (!container) return;

    try {
        container.innerHTML = `
            <div class="admin-section">
                <h3>Панель управления</h3>
                <div class="loading">Загрузка статистики...</div>
            </div>
        `;

        const [users, groups] = await Promise.allSettled([
            apiFetch('/users').catch(() => []),
            apiFetch('/groups').catch(() => [])
        ]);

        const projects = projectsData;

        let pendingProjects = 0;
        let activeProjects = 0;
        let completedProjects = 0;
        let cancelledProjects = 0;

        projects.forEach(project => {
            const status = (project.status || '').toLowerCase();
            if (status === 'pending' || status === 'waiting') {
                pendingProjects++;
            } else if (status === 'active') {
                activeProjects++;
            } else if (status === 'completed') {
                completedProjects++;
            } else if (status === 'cancelled' || status === 'rejected') {
                cancelledProjects++;
            }
        });

        container.innerHTML = `
            <div class="welcome-card">
                <h2>Администрирование проектной деятельности</h2>
                <div class="project-activity-info">
                    <p>Вы вошли как администратор системы. Здесь вы можете:</p>
                    <ul style="padding-left:20px; margin-top:10px;">
                        <li>Добавлять, редактировать и удалять темы проектов</li>
                        <li>Назначать и управлять студенческими группами</li>
                        <li>Регистрировать и удалять пользователей системы</li>
                        <li>Контролировать соответствие проектов учебному плану</li>
                        <li><strong>Подтверждать или отклонять проекты на рассмотрении</strong></li>
                    </ul>
                </div>
            </div>

            <div class="admin-section">
                <h3>Системная статистика</h3>
                <div class="stats-grid">
                    <div class="stat-card">
                        <h4>Пользователи</h4>
                        <div class="stat-number">${users.status === 'fulfilled' ? users.value.length : '0'}</div>
                        <div class="stat-detail">${getUsersStatDetail(users.value)}</div>
                    </div>

                    <div class="stat-card">
                        <h4>Группы</h4>
                        <div class="stat-number">${groups.status === 'fulfilled' ? groups.value.length : '0'}</div>
                        <div class="stat-detail">${getGroupsStatDetail(groups.value)}</div>
                    </div>

                    <div class="stat-card">
                        <h4>Проекты</h4>
                        <div class="stat-number">${projects.length}</div>
                        <div class="stat-detail">Активные: ${activeProjects}, Ожидают: ${pendingProjects}</div>
                    </div>

                    <div class="stat-card stat-card-warning pending-projects-card" style="grid-column: span 2; ${pendingProjects > 0 ? 'border-left: 4px solid #f9ab00;' : ''}">
                        <h4>Проекты на рассмотрении</h4>
                        <div class="stat-number pending-projects-count ${pendingProjects > 0 ? 'pulse' : ''}">${pendingProjects}</div>
                        <div class="stat-detail">
                            Требуют вашего внимания
                            ${pendingProjects > 0 ? `<br><button class="btn btn-sm btn-primary" onclick="goToProjectsAndRefresh()" style="margin-top:8px;">
                                <i class="fas fa-arrow-right"></i> Перейти к управлению
                            </button>` : ''}
                        </div>
                    </div>
                </div>
            </div>
        `;

    } catch (error) {
        console.error('Error loading dashboard:', error);
        container.innerHTML = `
            <div class="admin-section">
                <h3>Панель управления</h3>
                <div class="error-message">Ошибка загрузки статистики: ${error.message}</div>
            </div>
        `;
    }
}

function getUsersStatDetail(users) {
    if (!users || users.length === 0) return 'Нет пользователей';
    const counts = { admin: 0, teacher: 0, student: 0 };
    users.forEach(user => {
        if (user.profile) {
            counts[user.profile] = (counts[user.profile] || 0) + 1;
        }
    });
    return `Админов: ${counts.admin}, Препод.: ${counts.teacher}, Студ.: ${counts.student}`;
}

function getGroupsStatDetail(groups) {
    if (!groups || groups.length === 0) return 'Нет групп';
    const activeGroups = groups.filter(g => g.status === true || g.status === 'true').length;
    return `Активных: ${activeGroups} из ${groups.length}`;
}

async function loadAdminProjectsSection() {
    const container = document.getElementById('admin-projects');
    if (!container) return;

    try {
        container.innerHTML = `
            <div class="admin-section">
                <h3>Управление темами проектов</h3>
                <div class="loading">Загрузка тем проектов...</div>
            </div>
        `;

        await renderAdminProjectsSection(projectsData);

    } catch (error) {
        console.error('Error loading projects section:', error);
        container.innerHTML = `
            <div class="admin-section">
                <h3>Управление темами проектов</h3>
                <div class="error-message">Ошибка загрузки тем проектов: ${error.message}</div>
            </div>
        `;
    }
}

async function renderAdminProjectsSection(projects) {
    const container = document.getElementById('admin-projects');
    if (!container) return;

    const pendingProjects = projects.filter(p => {
        const status = (p.status || '').toLowerCase();
        return status === 'pending' || status === 'waiting';
    }).length;

    container.innerHTML = `
        <div class="admin-section">
            <h3>Управление темами проектов</h3>

            ${pendingProjects > 0 ? `
            <div class="alert alert-warning" style="margin-bottom: 20px; padding: 15px; background: #fff3e0; border-left: 4px solid #f9ab00; border-radius: 4px; animation: slideDown 0.3s;">
                <i class="fas fa-exclamation-triangle" style="color: #f9ab00; margin-right: 10px;"></i>
                <strong>Есть проекты, требующие подтверждения:</strong> ${pendingProjects} проект(а/ов) ожидают вашего решения.
                <button class="btn btn-sm btn-primary" style="margin-left: 15px;" onclick="filterProjectsByStatus('pending')">
                    <i class="fas fa-eye"></i> Показать
                </button>
            </div>
            ` : ''}

            <div class="filter-section">
                <div class="filter-item">
                    <label for="adminProjectSearch">Поиск</label>
                    <input type="text" id="adminProjectSearch" placeholder="Поиск по названию...">
                </div>
                <div class="filter-item">
                    <label for="adminProjectStatusFilter">Статус</label>
                    <select id="adminProjectStatusFilter">
                        <option value="">Все статусы</option>
                        <option value="pending">Ожидает подтверждения</option>
                        <option value="active">Активные</option>
                        <option value="completed">Завершенные</option>
                        <option value="cancelled">Отмененные</option>
                        <option value="rejected">Отклоненные</option>
                    </select>
                </div>
                <div class="filter-item" style="display: flex; align-items: flex-end;">
                    <button class="btn btn-primary" onclick="applyProjectFilters()" style="padding: 10px 20px;">
                        <i class="fas fa-search"></i> Применить
                    </button>
                </div>
            </div>

            <div class="table-actions">
                <button class="btn btn-primary" onclick="showAddProjectModal()">
                    <i class="fas fa-plus"></i> Добавить тему проекта
                </button>
                <button class="btn btn-secondary" onclick="refreshProjectsList(true)">
                    <i class="fas fa-sync-alt"></i> Обновить
                </button>
            </div>

            <div class="table-container">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Название</th>
                            <th>Описание</th>
                            <th>Статус</th>
                            <th>Автор</th>
                            <th>Дата создания</th>
                            <th>Действия</th>
                        </tr>
                    </thead>
                    <tbody id="adminProjectTable">
                        ${renderProjectsTable(projects)}
                    </tbody>
                </table>
            </div>

            <div class="table-footer">
                <span class="table-info">Найдено проектов: ${projects.length}</span>
                ${pendingProjects > 0 ? `
                <span class="table-info" style="color: #e74c3c;">
                    <i class="fas fa-clock"></i> Ожидают подтверждения: ${pendingProjects}
                </span>
                ` : ''}
            </div>
        </div>
    `;

    setupProjectFilters();
    setupDeleteProjectHandlers();
    setupProjectStatusHandlers();
}

function renderProjectsTable(projects) {
    if (!projects || projects.length === 0) {
        return '<tr><td colspan="6" class="no-data">Нет созданных проектов</td></tr>';
    }

    return projects.map(project => {
        const createdDate = project.createdAt ? new Date(project.createdAt).toLocaleDateString('ru-RU') : 'Не указана';
        const status = project.status || 'active';
        const statusLower = status.toLowerCase();

        let statusText = status;
        let statusClass = 'active';

        if (statusLower === 'pending' || statusLower === 'waiting') {
            statusText = 'Ожидает подтверждения';
            statusClass = 'pending';
        } else if (statusLower === 'active') {
            statusText = 'Активный';
            statusClass = 'active';
        } else if (statusLower === 'completed') {
            statusText = 'Завершен';
            statusClass = 'completed';
        } else if (statusLower === 'cancelled') {
            statusText = 'Отменен';
            statusClass = 'cancelled';
        } else if (statusLower === 'rejected') {
            statusText = 'Отклонен';
            statusClass = 'rejected';
        }

        let actionButtons = '';
        if (statusClass === 'pending') {
            actionButtons = `
                <button class="btn btn-sm btn-success approve-project-btn"
                        data-name="${escapeHtml(project.projectName)}"
                        data-title="${escapeHtml(project.projectName)}">
                    <i class="fas fa-check"></i> Подтвердить
                </button>
                <button class="btn btn-sm btn-warning reject-project-btn"
                        data-name="${escapeHtml(project.projectName)}"
                        data-title="${escapeHtml(project.projectName)}">
                    <i class="fas fa-times"></i> Отклонить
                </button>
                <button class="btn btn-sm btn-danger delete-project-btn"
                        data-name="${escapeHtml(project.projectName)}"
                        data-title="${escapeHtml(project.projectName)}">
                    <i class="fas fa-trash"></i> Удалить
                </button>
            `;
        } else if (statusClass === 'active') {
            actionButtons = `
                <button class="btn btn-sm btn-success complete-project-btn"
                        data-name="${escapeHtml(project.projectName)}"
                        data-title="${escapeHtml(project.projectName)}">
                    <i class="fas fa-flag-checkered"></i> Завершить
                </button>
                <button class="btn btn-sm btn-warning cancel-project-btn"
                        data-name="${escapeHtml(project.projectName)}"
                        data-title="${escapeHtml(project.projectName)}">
                    <i class="fas fa-ban"></i> Отменить
                </button>
                <button class="btn btn-sm btn-danger delete-project-btn"
                        data-name="${escapeHtml(project.projectName)}"
                        data-title="${escapeHtml(project.projectName)}">
                    <i class="fas fa-trash"></i> Удалить
                </button>
            `;
        } else {
            actionButtons = `
                <button class="btn btn-sm btn-danger delete-project-btn"
                        data-name="${escapeHtml(project.projectName)}"
                        data-title="${escapeHtml(project.projectName)}">
                    <i class="fas fa-trash"></i> Удалить
                </button>
            `;
        }

        return `
            <tr data-project-name="${project.projectName}"
                data-project-status="${statusClass}"
                data-project-id="${project.id}">
                <td><strong>${escapeHtml(project.projectName || 'Без названия')}</strong></td>
                <td>${escapeHtml(project.description || 'Нет описания')}</td>
                <td>
                    <span class="status-badge ${statusClass}">
                        ${statusText}
                    </span>
                </td>
                <td>${escapeHtml(project.authorName || project.author || 'Не указан')}</td>
                <td>${createdDate}</td>
                <td class="action-buttons">
                    ${actionButtons}
                </td>
            </tr>
        `;
    }).join('');
}

function setupProjectFilters() {
    const searchInput = document.getElementById('adminProjectSearch');
    const statusFilter = document.getElementById('adminProjectStatusFilter');

    if (searchInput) {
        searchInput.addEventListener('input', debounce(applyProjectFilters, 300));
    }

    if (statusFilter) {
        statusFilter.addEventListener('change', applyProjectFilters);
    }
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function setupProjectStatusHandlers() {
    const oldHandler = window.projectStatusHandler;
    if (oldHandler) {
        document.removeEventListener('click', oldHandler);
    }

    const handler = async (e) => {
        let btn, projectName, projectTitle, newStatus;

        if (e.target.closest('.approve-project-btn')) {
            btn = e.target.closest('.approve-project-btn');
            projectName = btn.dataset.name;
            projectTitle = btn.dataset.title;
            newStatus = 'active';
        } else if (e.target.closest('.reject-project-btn')) {
            btn = e.target.closest('.reject-project-btn');
            projectName = btn.dataset.name;
            projectTitle = btn.dataset.title;
            newStatus = 'rejected';
        } else if (e.target.closest('.complete-project-btn')) {
            btn = e.target.closest('.complete-project-btn');
            projectName = btn.dataset.name;
            projectTitle = btn.dataset.title;
            newStatus = 'completed';
        } else if (e.target.closest('.cancel-project-btn')) {
            btn = e.target.closest('.cancel-project-btn');
            projectName = btn.dataset.name;
            projectTitle = btn.dataset.title;
            newStatus = 'cancelled';
        } else {
            return;
        }

        e.preventDefault();
        e.stopPropagation();

        if (!confirm(`Изменить статус проекта "${projectTitle}"?`)) {
            return;
        }

        if (btn) {
            btn.disabled = true;
            const originalText = btn.innerHTML;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Обработка...';
            btn.dataset.originalText = originalText;
        }

        try {
            if (notificationCheckInterval) {
                clearInterval(notificationCheckInterval);
                notificationCheckInterval = null;
            }

            await updateProjectStatus(projectName, newStatus);

            const statusMessages = {
                'active': 'подтвержден и переведен в активные',
                'rejected': 'отклонен',
                'completed': 'завершен',
                'cancelled': 'отменен'
            };

            showToast(`Проект "${projectTitle}" ${statusMessages[newStatus]}!`, 'success');

            await throttledFetchAndUpdateProjects();

        } catch (error) {
            console.error('Error updating project status:', error);
            showToast(`Ошибка при изменении статуса: ${error.message}`, 'error');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = btn.dataset.originalText || 'Действие';
            }
            startNotificationPolling();
        }
    };

    window.projectStatusHandler = handler;
    document.addEventListener('click', handler);
}

function setupDeleteProjectHandlers() {
    document.addEventListener('click', async (e) => {
        if (e.target.closest('.delete-project-btn')) {
            const btn = e.target.closest('.delete-project-btn');
            const projectName = btn.dataset.name;
            const projectTitle = btn.dataset.title;

            if (!confirm(`Вы уверены, что хотите удалить проект "${projectTitle}"?`)) {
                return;
            }

            try {
                await apiFetch(`/projects/${projectName}`, {
                    method: 'DELETE'
                });

                showToast(`Проект "${projectTitle}" успешно удален!`, 'success');
                await refreshProjectsList(true);

            } catch (error) {
                console.error('Error deleting project:', error);
            }
        }
    });
}

async function updateProjectStatus(projectName, status) {
    try {
        const response = await apiFetch(`/projects/${projectName}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status: status })
        });
        return response;
    } catch (error) {
        console.error('Error updating project status:', error);
        throw error;
    }
}

async function loadAdminGroupsSection() {
    const container = document.getElementById('admin-groups');
    if (!container) return;

    try {
        container.innerHTML = `
            <div class="admin-section">
                <h3>Управление группами</h3>
                <div class="loading">Загрузка групп...</div>
            </div>
        `;

        const groups = await apiFetch('/groups');

        container.innerHTML = `
            <div class="admin-section">
                <h3>Управление группами</h3>

                <div class="filter-section">
                    <div class="filter-item">
                        <label for="adminGroupSearch">Поиск</label>
                        <input type="text" id="adminGroupSearch" placeholder="Поиск по названию группы...">
                    </div>
                    <div class="filter-item">
                        <label for="adminGroupStatusFilter">Статус</label>
                        <select id="adminGroupStatusFilter">
                            <option value="">Все статусы</option>
                            <option value="active">Активные</option>
                            <option value="inactive">Неактивные</option>
                        </select>
                    </div>
                </div>

                <div class="table-actions">
                    <button class="btn btn-primary" onclick="showAddGroupModal()">
                        <i class="fas fa-plus"></i> Добавить группу
                    </button>
                    <button class="btn btn-secondary" onclick="loadAdminGroupsSection()">
                        <i class="fas fa-sync-alt"></i> Обновить
                    </button>
                </div>

                <div class="table-container">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Название группы</th>
                                <th>Количество студентов</th>
                                <th>Статус</th>
                                <th>Действия</th>
                            </tr>
                        </thead>
                        <tbody id="adminGroupTable">
                            ${renderGroupsTable(groups)}
                        </tbody>
                    </table>
                </div>

                <div class="table-footer">
                    <span class="table-info">Найдено групп: ${groups.length}</span>
                </div>
            </div>
        `;

        setupGroupFilters();
        setupDeleteGroupHandlers();

    } catch (error) {
        console.error('Error loading groups section:', error);
        container.innerHTML = `
            <div class="admin-section">
                <h3>Управление группами</h3>
                <div class="error-message">Ошибка загрузки групп: ${error.message}</div>
            </div>
        `;
    }
}

function renderGroupsTable(groups) {
    if (!groups || groups.length === 0) {
        return '<tr><td colspan="4" class="no-data">Нет созданных групп</td></tr>';
    }

    return groups.map(group => {
        const studentsCount = group.studentsNumber ||
                             (group.students ? group.students.length : 0) ||
                             (group.studentCount || 0);

        return `
            <tr data-group-name="${group.groupName}"
                data-group-status="${group.status ? 'active' : 'inactive'}">
                <td><strong>${escapeHtml(group.groupName || 'Без названия')}</strong></td>
                <td>${studentsCount}</td>
                <td>
                    <span class="status-badge ${group.status ? 'active' : 'inactive'}">
                        ${group.status ? 'Активна' : 'Неактивна'}
                    </span>
                </td>
                <td class="action-buttons">
                    <button class="btn btn-sm btn-danger delete-group-btn"
                            data-name="${escapeHtml(group.groupName)}"
                            data-students="${studentsCount}">
                        <i class="fas fa-trash"></i> Удалить
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

function setupGroupFilters() {
    const searchInput = document.getElementById('adminGroupSearch');
    const statusFilter = document.getElementById('adminGroupStatusFilter');

    if (searchInput) {
        searchInput.addEventListener('input', debounce(applyGroupFilters, 300));
    }

    if (statusFilter) {
        statusFilter.addEventListener('change', applyGroupFilters);
    }
}

function setupDeleteGroupHandlers() {
    document.addEventListener('click', async (e) => {
        if (e.target.closest('.delete-group-btn')) {
            const btn = e.target.closest('.delete-group-btn');
            const groupName = btn.dataset.name;
            const studentsCount = btn.dataset.students || 0;

            const message = studentsCount > 0
                ? `Вы уверены, что хотите удалить группу "${groupName}"? Будут также удалены ${studentsCount} студентов этой группы.`
                : `Вы уверены, что хотите удалить группу "${groupName}"?`;

            if (!confirm(message)) {
                return;
            }

            try {
                await apiFetch(`/group/${encodeURIComponent(groupName)}`, {
                    method: 'DELETE'
                });

                showToast(`Группа "${groupName}" успешно удалена!`, 'success');
                await loadAdminGroupsSection();

            } catch (error) {
                console.error('Error deleting group:', error);
            }
        }
    });
}

async function loadAdminUsersSection() {
    const container = document.getElementById('admin-users');
    if (!container) return;

    try {
        container.innerHTML = `
            <div class="admin-section">
                <h3>Управление пользователями</h3>
                <div class="loading">Загрузка пользователей...</div>
            </div>
        `;

        const users = await apiFetch('/users');

        container.innerHTML = `
            <div class="admin-section">
                <h3>Управление пользователями</h3>

                <div class="filter-section">
                    <div class="filter-item">
                        <label for="adminUserSearch">Поиск</label>
                        <input type="text" id="adminUserSearch" placeholder="Поиск по ФИО или username...">
                    </div>
                    <div class="filter-item">
                        <label for="adminUserRoleFilter">Фильтр по роли</label>
                        <select id="adminUserRoleFilter">
                            <option value="">Все роли</option>
                            <option value="student">Студент</option>
                            <option value="teacher">Преподаватель</option>
                            <option value="admin">Администратор</option>
                        </select>
                    </div>
                </div>

                <div class="table-actions">
                    <button class="btn btn-primary" onclick="showAddUserModal()">
                        <i class="fas fa-plus"></i> Добавить пользователя
                    </button>
                    <button class="btn btn-secondary" onclick="loadAdminUsersSection()">
                        <i class="fas fa-sync-alt"></i> Обновить
                    </button>
                </div>

                <div class="table-container">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Логин</th>
                                <th>ФИО</th>
                                <th>Роль</th>
                                <th>Группа</th>
                                <th>Действия</th>
                            </tr>
                        </thead>
                        <tbody id="adminUserTable">
                            ${renderUsersTable(users)}
                        </tbody>
                    </table>
                </div>

                <div class="table-footer">
                    <span class="table-info">Найдено пользователей: ${users.length}</span>
                </div>
            </div>
        `;

        setupUserFilters();
        setupDeleteUserHandlers();

    } catch (error) {
        console.error('Error loading users section:', error);
        container.innerHTML = `
            <div class="admin-section">
                <h3>Управление пользователей</h3>
                <div class="error-message">Ошибка загрузки пользователей: ${error.message}</div>
            </div>
        `;
    }

}

function renderUsersTable(users) {
    if (!users || users.length === 0) {
        return '<tr><td colspan="5" class="no-data">Нет зарегистрированных пользователей</td></tr>';
    }

    return users.map(user => {
        const roleName = {
            'student': 'Студент',
            'teacher': 'Преподаватель',
            'admin': 'Администратор'
        }[user.profile] || user.profile;

        const isCurrentUser = currentUser && user.username === currentUser.username;

        return `
            <tr data-username="${user.username}"
                data-user-role="${user.profile}">
                <td><code>${escapeHtml(user.username || '')}</code></td>
                <td>${escapeHtml(user.fullName || user.name || 'Не указано')}</td>
                <td>
                    <span class="role-badge ${user.profile}">
                        ${roleName}
                    </span>
                </td>
                <td>${escapeHtml(user.groupName || user.group || '—')}</td>
                <td class="action-buttons">
                    ${!isCurrentUser ? `
                        <button class="btn btn-sm btn-danger delete-user-btn"
                                data-username="${escapeHtml(user.username)}"
                                data-name="${escapeHtml(user.fullName || user.username)}">
                            <i class="fas fa-trash"></i> Удалить
                        </button>
                    ` : `
                        <span class="current-user-label">Вы</span>
                    `}
                </td>
            </tr>
        `;
    }).join('');
}

function setupUserFilters() {
    const searchInput = document.getElementById('adminUserSearch');
    const roleFilter = document.getElementById('adminUserRoleFilter');

    if (searchInput) {
        searchInput.addEventListener('input', debounce(applyUserFilters, 300));
    }

    if (roleFilter) {
        roleFilter.addEventListener('change', applyUserFilters);
    }
}

function setupDeleteUserHandlers() {
    document.addEventListener('click', async (e) => {
        if (e.target.closest('.delete-user-btn')) {
            const btn = e.target.closest('.delete-user-btn');
            const username = btn.dataset.username;
            const userName = btn.dataset.name;

            if (currentUser && username === currentUser.username) {
                alert('Нельзя удалить самого себя!');
                return;
            }

            if (!confirm(`Вы уверены, что хотите удалить пользователя "${userName}"?`)) {
                return;
            }

            try {
                await apiFetch(`/user/${encodeURIComponent(username)}`, {
                    method: 'DELETE'
                });

                showToast(`Пользователь "${userName}" успешно удален!`, 'success');
                await loadAdminUsersSection();

            } catch (error) {
                console.error('Error deleting user:', error);
            }
        }
    });
}

function showNotification(message, type = 'info') {
    let container = document.getElementById('notification-container');

    if (!container) {
        container = document.createElement('div');
        container.id = 'notification-container';
        document.body.appendChild(container);
    }

    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <span>${message}</span>
        <button class="close-notification">&times;</button>
    `;

    container.appendChild(notification);

    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.animation = 'slideOut 0.3s ease-out forwards';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.remove();
                }
            }, 300);
        }
    }, 5000);

    notification.querySelector('.close-notification').addEventListener('click', () => {
        notification.style.animation = 'slideOut 0.3s ease-out forwards';
        setTimeout(() => notification.remove(), 300);
    });
}

function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast-notification ${type}`;
    toast.innerHTML = `
        <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
        <span>${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function escapeHtml(str) {
    if (typeof str !== 'string') return str || '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// ==================== НАСТРОЙКА ОБРАБОТЧИКОВ УВЕДОМЛЕНИЙ ====================
function setupNotificationHandlers() {
    console.log('Настройка обработчиков уведомлений...');

    const notificationIcon = document.getElementById('notificationIcon');
    if (notificationIcon) {
        console.log('Иконка уведомлений найдена');

        notificationIcon.removeEventListener('click', window.notificationIconHandler);

        window.notificationIconHandler = (e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleNotificationMenu();
        };

        notificationIcon.addEventListener('click', window.notificationIconHandler);
    } else {
        console.error('Иконка уведомлений не найдена!');
    }

    const markAllReadBtn = document.getElementById('markAllReadBtn');
    if (markAllReadBtn) {
        markAllReadBtn.removeEventListener('click', window.markAllReadHandler);

        window.markAllReadHandler = (e) => {
            e.preventDefault();
            e.stopPropagation();
            markAllNotificationsRead();
        };

        markAllReadBtn.addEventListener('click', window.markAllReadHandler);
    }

    const showAllBtn = document.getElementById('showAllNotificationsBtn');
    if (showAllBtn) {
        showAllBtn.removeEventListener('click', window.showAllHandler);

        window.showAllHandler = (e) => {
            e.preventDefault();
            e.stopPropagation();
            showAllNotifications();
        };

        showAllBtn.addEventListener('click', window.showAllHandler);
    }

    document.removeEventListener('click', window.documentClickHandler);

    window.documentClickHandler = (e) => {
        const menu = document.getElementById('notificationMenu');
        const icon = document.getElementById('notificationIcon');

        if (menu && icon &&
            !menu.contains(e.target) &&
            !icon.contains(e.target)) {
            menu.classList.remove('show');
            icon.classList.remove('active');
            isNotificationMenuOpen = false;
        }
    };

    document.addEventListener('click', window.documentClickHandler);

    const menu = document.getElementById('notificationMenu');
    if (menu) {
        menu.removeEventListener('click', window.menuClickHandler);

        window.menuClickHandler = (e) => {
            e.stopPropagation();
        };

        menu.addEventListener('click', window.menuClickHandler);
    }
}

// ==================== СОЗДАНИЕ ПОЛЬЗОВАТЕЛЯ ====================
function setupAddUserHandler() {
    const btn = document.getElementById('confirmAddUserBtn');

    if (!btn) return;

    btn.addEventListener('click', async () => {
        const username = document.getElementById('addUsername')?.value.trim();
        const password = document.getElementById('addPassword')?.value.trim();
        const fullName = document.getElementById('addFullName')?.value.trim();
        const role = document.getElementById('addUserRole')?.value;
        const select = document.getElementById('addUserGroup');
        const option = select.options[select.selectedIndex];
        const group = option.dataset.name;

        if (!username || !password || !fullName || !role) {
            showToast('Заполните все обязательные поля', 'error');
            return;
        }

        const payload = {
            username,
            password,
            fullName,
            profile: role,
            groupName: group || null
        };

        btn.disabled = true;
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Создание...';

        try {
            await apiFetch('/user/add', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            showToast('Пользователь успешно создан!', 'success');

            // закрыть модалку
            closeAddUserModal();

            // обновить список пользователей
            await loadAdminUsersSection();

        } catch (error) {
            console.error('Ошибка создания пользователя:', error);
            showToast(`Ошибка: ${error.message}`, 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalText;
        }
    });
}

function closeAddUserModal() {
    const modal = document.getElementById('addUserModal');
    if (modal) {
        modal.classList.remove('active');;
    }
}

function closeAddGroupModal() {
    const modal = document.getElementById('addGroupModal');
    if (modal) {
        modal.classList.remove('active');;
    }
}

// ==================== СОЗДАНИЕ ГРУППЫ ====================
function setupAddGroupHandler() {
    const btn = document.getElementById('confirmAddGroupBtn');
    if (!btn) return;

    btn.addEventListener('click', async () => {
        const groupName = document.getElementById('addGroupName')?.value.trim();
        const status = document.getElementById('addGroupStatus')?.value;
        console.log(status)

        if (!groupName) {
            showToast('Введите название группы', 'error');
            return;
        }

        const payload = {
            groupName: groupName,
            status: status
        };

        btn.disabled = true;
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Создание...';

        try {
            await apiFetch('/group/add', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            showToast(`Группа "${groupName}" успешно создана!`, 'success');

            closeAddGroupModal();

            // обновляем список
            await loadAdminGroupsSection();

        } catch (error) {
            console.error('Ошибка создания группы:', error);
            showToast(`Ошибка: ${error.message}`, 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalText;
        }
    });
}

// ==================== ИНИЦИАЛИЗАЦИЯ ПРИЛОЖЕНИЯ ====================
async function initializeApp() {
    console.log('Инициализация приложения администратора...');

    const loadingEl = document.getElementById('initialLoading');
    const appEl = document.getElementById('appContainer');

    try {
        currentUser = await getCurrentUser();

        if (!currentUser) {
            console.log('No user found, redirecting to login');
            window.location.href = '/login';
            return;
        }

        if (currentUser.role !== 'admin' && currentUser.profile !== 'admin') {
            alert('Доступ запрещен. Требуются права администратора.');
            setTimeout(() => {
                window.location.href = currentUser.profile === 'student' ? '/student' : '/teacher';
            }, 2000);
            return;
        }

        const userNameElement = document.getElementById('userNameSidebar');
        if (userNameElement) {
            userNameElement.textContent = currentUser.name || currentUser.fullName || currentUser.username || 'Администратор';
        }

        setupNavigation();
        setupModalListeners();
        setupProfileModalListeners();
        setupNotificationHandlers();
        setupAddUserHandler();
        setupAddGroupHandler();
        initThemeToggle();

        await loadDashboardSection();
        await throttledFetchAndUpdateProjects();

        setTimeout(() => {
            connectWebSocket();
            startNotificationPolling();
        }, 1000);

        if (loadingEl) loadingEl.classList.add('hidden');
        if (appEl) appEl.classList.remove('hidden');

    } catch (error) {
        console.error('Application initialization failed:', error);
        if (loadingEl) loadingEl.classList.add('hidden');
        if (appEl) appEl.classList.remove('hidden');
        alert('Ошибка инициализации приложения');
    }
}

// ==================== ЭКСПОРТ ФУНКЦИЙ ====================
window.applyProjectFilters = applyProjectFilters;
window.filterProjectsByStatus = filterProjectsByStatus;
window.showAddProjectModal = showAddProjectModal;
window.showAddGroupModal = showAddGroupModal;
window.showAddUserModal = showAddUserModal;
window.goToProjectsAndRefresh = goToProjectsAndRefresh;
window.refreshProjectsList = refreshProjectsList;
window.refreshProjectsAndShow = refreshProjectsAndShow;
window.toggleNotificationMenu = toggleNotificationMenu;
window.markNotificationRead = markNotificationRead;
window.markAllNotificationsRead = markAllNotificationsRead;
window.showAllNotifications = showAllNotifications;
window.loadAllNotifications = loadAllNotifications;
window.applyGroupFilters = applyGroupFilters;
window.applyUserFilters = applyUserFilters;
window.showChangePasswordModal = showChangePasswordModal;
window.changePassword = changePassword;

// ==================== ЗАПУСК ПРИЛОЖЕНИЯ ====================
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}

window.addEventListener('beforeunload', () => {
    if (stompClient && stompClient.connected) {
        stompClient.disconnect();
    }
    if (notificationCheckInterval) {
        clearInterval(notificationCheckInterval);
    }
});

// В getUserInfo или в отдельном методе
async function getPasswordExpiryInfo() {
    try {
        const response = await apiFetch('/user/password-expiry');
        const daysRemaining = response.daysRemaining;
        const isExpired = response.isExpired;

        // Обновляем отображение в профиле
        const expiryElement = document.getElementById('passwordExpiryInfo');
        if (expiryElement) {
            if (isExpired) {
                expiryElement.innerHTML = '<span class="text-danger">⚠️ Срок действия пароля истек! Смените пароль.</span>';
            } else if (daysRemaining <= 7) {
                expiryElement.innerHTML = `<span class="text-warning">⚠️ Срок действия пароля истекает через ${daysRemaining} дней</span>`;
            } else {
                expiryElement.innerHTML = `<span class="text-success">✓ Срок действия пароля: ${daysRemaining} дней</span>`;
            }
        }

        return { daysRemaining, isExpired };
    } catch (error) {
        console.error('Ошибка получения информации о сроке пароля:', error);
        return null;
    }
}

async function checkPasswordExpiry() {
    try {
        const user = await getCurrentUser();
        if (user && user.passwordExpired) {
            showNotification('Срок действия вашего пароля истек! Пожалуйста, смените пароль.', 'warning');

            // Автоматически открыть модальное окно смены пароля
            setTimeout(() => {
                showChangePasswordModal();
            }, 1000);
        } else if (user && user.daysUntilExpiry <= 7 && user.daysUntilExpiry > 0) {
            showNotification(
                `Внимание! Срок действия вашего пароля истекает через ${user.daysUntilExpiry} дней. Рекомендуем сменить пароль.`,
                'warning'
            );
        }
    } catch (error) {
        console.error('Error checking password expiry:', error);
    }
}

// Вызывать после загрузки страницы
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(checkPasswordExpiry, 2000);
});