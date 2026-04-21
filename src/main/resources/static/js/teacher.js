// ==================== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ====================
let currentUser = null;
let stompClient = null;
let isWebSocketConnected = false;
let reconnectAttempts = 0;
let notificationCheckInterval = null;
const MAX_RECONNECT_ATTEMPTS = 10;
let isNotificationMenuOpen = false;

// ==================== БАЗОВЫЙ API КЛИЕНТ ====================
async function apiFetch(url, options = {}) {
    const defaultOptions = {
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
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
    console.log('Открытие модального окна смены пароля'); // Для отладки

    const profileModal = document.getElementById('profileModal');
    if (profileModal) {
        profileModal.classList.remove('active');
    }

    // Очищаем поля
    const currentPassword = document.getElementById('currentPassword');
    const newPassword = document.getElementById('newPassword');
    const confirmPassword = document.getElementById('confirmPassword');

    if (currentPassword) currentPassword.value = '';
    if (newPassword) newPassword.value = '';
    if (confirmPassword) confirmPassword.value = '';

    // Сбрасываем индикатор сложности пароля
    resetPasswordStrength();

    // Открываем модальное окно смены пароля
    const modal = document.getElementById('changePasswordModal');
    if (modal) {
        modal.classList.add('active');

        // Фокус на поле текущего пароля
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

    // Критерии оценки
    if (password.length >= 8) strength++;
    if (password.length >= 10) strength++;
    if (/\d/.test(password)) strength++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
    if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) strength++;

    // Ограничиваем до 3 уровней
    strength = Math.min(strength, 3);

    // Обновляем отображение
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
    console.log('Функция changePassword вызвана'); // Для отладки

    const currentPassword = document.getElementById('currentPassword')?.value.trim();
    const newPassword = document.getElementById('newPassword')?.value.trim();
    const confirmPassword = document.getElementById('confirmPassword')?.value.trim();

    console.log('Поля:', { currentPassword, newPassword, confirmPassword }); // Для отладки

    // Валидация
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

    // Блокируем кнопку отправки
    const submitBtn = document.getElementById('confirmPasswordChangeBtn');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Изменение...';
    }

    try {
        console.log('Отправка запроса на смену пароля...'); // Для отладки

        const response = await apiFetch('/user/change-password', {
            method: 'POST',
            body: JSON.stringify({
                currentPassword: currentPassword,
                newPassword: newPassword
            })
        });

        console.log('Ответ от сервера:', response); // Для отладки

        showNotification('Пароль успешно изменен!', 'success');

        // Закрываем модальное окно
        const modal = document.getElementById('changePasswordModal');
        if (modal) {
            modal.classList.remove('active');
        }

        // Очищаем поля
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
        // Разблокируем кнопку
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = 'Изменить пароль';
        }
    }
}

function setupPasswordInputListeners() {
    console.log('Настройка обработчиков полей пароля'); // Для отладки

    const newPasswordInput = document.getElementById('newPassword');
    if (newPasswordInput) {
        // Удаляем старый обработчик, если есть
        if (window.passwordStrengthHandler) {
            newPasswordInput.removeEventListener('input', window.passwordStrengthHandler);
        }

        window.passwordStrengthHandler = (e) => {
            checkPasswordStrength(e.target.value);
        };

        newPasswordInput.addEventListener('input', window.passwordStrengthHandler);
        console.log('Обработчик input для нового пароля добавлен'); // Для отладки
    }

    // Обработка нажатия Enter в полях
    const passwordInputs = ['currentPassword', 'newPassword', 'confirmPassword'];
    passwordInputs.forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            // Удаляем старый обработчик, если есть
            if (window.passwordEnterHandler) {
                input.removeEventListener('keydown', window.passwordEnterHandler);
            }

            window.passwordEnterHandler = (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    console.log('Enter нажат в поле', id); // Для отладки
                    changePassword();
                }
            };

            input.addEventListener('keydown', window.passwordEnterHandler);
            console.log(`Обработчик Enter для поля ${id} добавлен`); // Для отладки
        }
    });
}

function setupProfileModalListeners() {
    console.log('Настройка обработчиков модального окна профиля'); // Для отладки

    setupProfileClick();

    const closeProfileBtn = document.getElementById('closeProfileModal');
    if (closeProfileBtn) {
        closeProfileBtn.addEventListener('click', () => {
            document.getElementById('profileModal').classList.remove('active');
        });
    }

    const changePasswordBtn = document.getElementById('changePasswordBtn');
    if (changePasswordBtn) {
        // Удаляем старый обработчик, если есть
        changePasswordBtn.removeEventListener('click', window.changePasswordBtnHandler);

        window.changePasswordBtnHandler = (e) => {
            e.preventDefault();
            console.log('Кнопка смены пароля нажата'); // Для отладки
            showChangePasswordModal();
        };

        changePasswordBtn.addEventListener('click', window.changePasswordBtnHandler);
        console.log('Обработчик для кнопки смены пароля добавлен'); // Для отладки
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

    // Обработчик для кнопки подтверждения смены пароля
    const confirmPasswordBtn = document.getElementById('confirmPasswordChangeBtn');
    if (confirmPasswordBtn) {
        console.log('Кнопка подтверждения найдена'); // Для отладки

        // Удаляем все старые обработчики
        const newBtn = confirmPasswordBtn.cloneNode(true);
        confirmPasswordBtn.parentNode.replaceChild(newBtn, confirmPasswordBtn);

        // Добавляем новый обработчик
        newBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log('Кнопка подтверждения нажата'); // Для отладки
            changePassword();
        });

        console.log('Обработчик для кнопки подтверждения добавлен'); // Для отладки
    } else {
        console.error('Кнопка confirmPasswordChangeBtn не найдена!'); // Для отладки
    }

    setupPasswordInputListeners();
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

    navItems.forEach(item => {
        item.addEventListener('click', async () => {
            const page = item.dataset.page;

            navItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');

            document.querySelectorAll('.content-section').forEach(section => {
                section.classList.remove('active');
            });

            const targetSection = document.getElementById(page);
            if (targetSection) {
                targetSection.classList.add('active');
                await loadSectionContent(page);
            }

            updatePageTitle(page);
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

function updatePageTitle(page) {
    const titles = {
        'dashboard': 'Главная — Проектная деятельность ИУЦТ',
        'projects': 'Темы проектов — ИУЦТ',
        'teacher-groups': 'Мои группы — ИУЦТ'
    };

    const pageTitle = document.querySelector('.page-title');
    if (pageTitle) {
        pageTitle.textContent = titles[page] || 'Проектная деятельность ИУЦТ';
    }
}

// ==================== ЗАГРУЗКА СЕКЦИЙ ====================
async function loadSectionContent(section) {
    console.log(`Loading section: ${section}`);

    switch (section) {
        case 'dashboard':
            // Dashboard уже загружен из HTML
            break;
        case 'projects':
            await loadProjectsSection();
            break;
        case 'teacher-groups':
            await loadTeacherGroupsSection();
            break;
        default:
            console.warn(`Unknown section: ${section}`);
    }
}

async function loadProjectsSection() {
    const container = document.getElementById('projects');
    if (!container) return;

    try {
        container.innerHTML = '<div class="loading">Загрузка проектов...</div>';

        const projects = await apiFetch('/projects').catch(() => []);

        if (!Array.isArray(projects) || projects.length === 0) {
            container.innerHTML = `
                <div class="projects-section">
                    <h2>Проекты</h2>
                    <p>Нет проектов для просмотра.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="projects-section">
                <h2>Все проекты</h2>
                <div class="projects-grid" id="projectsGrid"></div>
            </div>
        `;

        const grid = document.getElementById('projectsGrid');
        grid.innerHTML = projects.map(project => {
            const status = (project.status || 'active').toLowerCase();
            const statusClass = status === 'active' ? 'status-active' :
                              status === 'booked' ? 'status-booked' : 'status-pending';
            const statusText = status === 'active' ? 'Активен' :
                              status === 'booked' ? 'Забронирован' : 'На рассмотрении';

            return `
                <div class="project-card">
                    <div class="project-card-header">
                        <div class="project-title">${escapeHtml(project.title || project.name || 'Без названия')}</div>
                        <div class="project-meta">
                            <span>${escapeHtml(project.department || '')}</span>
                            <span class="project-status ${statusClass}">${statusText}</span>
                        </div>
                    </div>
                    <div class="project-card-body">
                        <div class="project-description">${escapeHtml(project.description || 'Нет описания')}</div>
                        <div class="project-card-footer">
                            <button class="btn btn-secondary details-btn"
                                    data-title="${escapeHtml(project.title || project.name)}"
                                    data-description="${escapeHtml(project.description || '')}">
                                <i class="fas fa-info-circle"></i> Подробнее
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        document.querySelectorAll('.details-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const title = btn.dataset.title;
                const description = btn.dataset.description;

                const modal = document.getElementById('projectDetailsModal');
                const titleEl = document.getElementById('projectDetailsTitle');
                const contentEl = document.getElementById('projectDetailsContent');

                if (modal && titleEl && contentEl) {
                    titleEl.textContent = title;
                    contentEl.innerHTML = `
                        <h3>${escapeHtml(title)}</h3>
                        <p><strong>Описание:</strong> ${escapeHtml(description)}</p>
                    `;
                    modal.classList.add('active');
                }
            });
        });

    } catch (error) {
        console.error('Error loading projects:', error);
        container.innerHTML = `
            <div class="error-message">
                Ошибка загрузки проектов: ${error.message}
            </div>
        `;
    }
}

async function loadTeacherGroupsSection() {
    const container = document.getElementById('teacher-groups');
    if (!container) return;

    try {
        container.innerHTML = '<div class="loading">Загрузка групп...</div>';

        const groups = await apiFetch('/groups/my').catch(() => []);

        if (!Array.isArray(groups) || groups.length === 0) {
            container.innerHTML = `
                <div class="projects-section">
                    <h2>Мои группы</h2>
                    <p>У вас пока нет групп.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="projects-section">
                <h2>Мои группы</h2>
                <div class="projects-grid" id="teacherGroupsGrid"></div>
            </div>
        `;

        const grid = document.getElementById('teacherGroupsGrid');
        grid.innerHTML = groups.map(group => {
            const studentsCount = group.students ? group.students.length : 0;
            const hasProject = !!group.project;

            return `
                <div class="project-card">
                    <div class="project-card-header">
                        <div class="project-title">${escapeHtml(group.name || `Группа ${group.id || ''}`)}</div>
                        <div class="project-meta">
                            <span>Студентов: ${studentsCount}</span>
                            ${hasProject ?
                                `<span class="project-status status-active">С проектом</span>` :
                                `<span class="project-status status-pending">Без проекта</span>`
                            }
                        </div>
                    </div>
                    <div class="project-card-body">
                        <div class="project-description">
                            ${hasProject ?
                                `Проект: ${escapeHtml(group.project.title || group.project.name)}` :
                                'Проект не назначен'
                            }
                        </div>
                        <div class="project-details">
                            <div class="detail-item">
                                <i class="fas fa-users"></i>
                                <span>Количество студентов: ${studentsCount}</span>
                            </div>
                        </div>
                        <div class="project-card-footer">
                            <button class="btn btn-primary chat-btn">
                                <i class="fas fa-comments"></i> Чат группы
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        document.querySelectorAll('.chat-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const modal = document.getElementById('groupChatModal');
                if (modal) {
                    modal.classList.add('active');
                }
            });
        });

    } catch (error) {
        console.error('Error loading groups:', error);
        container.innerHTML = `
            <div class="error-message">
                Ошибка загрузки групп: ${error.message}
            </div>
        `;
    }
}

// ==================== УВЕДОМЛЕНИЯ ====================
function setupNotificationHandlers() {
    const notificationIcon = document.getElementById('notificationIcon');
    if (notificationIcon) {
        notificationIcon.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleNotificationMenu();
        });
    }

    const markAllReadBtn = document.getElementById('markAllReadBtn');
    if (markAllReadBtn) {
        markAllReadBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            markAllNotificationsRead();
        });
    }

    const showAllBtn = document.getElementById('showAllNotificationsBtn');
    if (showAllBtn) {
        showAllBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            showAllNotifications();
        });
    }

    document.addEventListener('click', (e) => {
        const menu = document.getElementById('notificationMenu');
        const icon = document.getElementById('notificationIcon');

        if (menu && icon &&
            !menu.contains(e.target) &&
            !icon.contains(e.target)) {
            menu.classList.remove('show');
            icon.classList.remove('active');
            isNotificationMenuOpen = false;
        }
    });

    const menu = document.getElementById('notificationMenu');
    if (menu) {
        menu.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    }
}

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

async function loadNotifications() {
    const list = document.getElementById('notificationList');
    if (!list) return;

    try {
        list.innerHTML = '<div class="loading">Загрузка уведомлений...</div>';

        const notifications = await apiFetch('/notifications');
        renderNotifications(notifications);

        const unreadCount = notifications.filter(n => !n.read).length;
        await updateNotificationBadge(unreadCount);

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

function getNotificationStyle(type) {
    switch (type) {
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
        case 'PROJECT_PENDING':
            return {
                icon: 'fa-clock',
                bgColor: '#f9ab00',
                title: '⏳ Проект на рассмотрении'
            };
        case 'PROJECT_STATUS_CHANGED':
            return {
                icon: 'fa-sync-alt',
                bgColor: '#1a73e8',
                title: '🔄 Статус проекта изменен'
            };
        default:
            return {
                icon: 'fa-bell',
                bgColor: '#1a73e8',
                title: 'Новое уведомление'
            };
    }
}

async function updateNotificationBadge(forcedCount = null) {
    try {
        let count;
        if (forcedCount !== null) {
            count = forcedCount;
        } else {
            const unread = await apiFetch('/notifications/unread');
            count = unread.length;
        }

        const icon = document.getElementById('notificationIcon');
        if (!icon) return;

        const oldBadge = icon.querySelector('.notification-badge');
        if (oldBadge) oldBadge.remove();

        if (count > 0) {
            const badge = document.createElement('span');
            badge.className = 'notification-badge';
            badge.textContent = count > 9 ? '9+' : count;
            icon.appendChild(badge);
            icon.classList.add('has-notifications');
        } else {
            icon.classList.remove('has-notifications');
        }

    } catch (error) {
        console.error('Ошибка обновления бейджа уведомлений:', error);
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

        await updateNotificationBadge();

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

        await updateNotificationBadge(0);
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

    showToast('Страница всех уведомлений в разработке', 'info');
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

    const closeProjectDetailsBtn = document.getElementById('closeProjectDetailsModal');
    if (closeProjectDetailsBtn) {
        closeProjectDetailsBtn.addEventListener('click', () => {
            document.getElementById('projectDetailsModal').classList.remove('active');
        });
    }

    const closeGroupChatBtn = document.getElementById('closeGroupChatModal');
    if (closeGroupChatBtn) {
        closeGroupChatBtn.addEventListener('click', () => {
            document.getElementById('groupChatModal').classList.remove('active');
        });
    }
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
        changePasswordBtn.addEventListener('click', showChangePasswordModal);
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
        confirmPasswordBtn.removeEventListener('click', window.confirmPasswordHandler);

        window.confirmPasswordHandler = changePassword;
        confirmPasswordBtn.addEventListener('click', window.confirmPasswordHandler);
    }

    setupPasswordInputListeners();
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

function startNotificationPolling() {
    if (notificationCheckInterval) {
        clearInterval(notificationCheckInterval);
    }

    notificationCheckInterval = setInterval(() => {
        checkUnreadNotifications();
    }, 30000);

    setTimeout(() => {
        checkUnreadNotifications();
    }, 2000);
}

async function checkUnreadNotifications() {
    try {
        const unreadNotifications = await apiFetch('/notifications/unread');
        await updateNotificationBadge(unreadNotifications.length);

        const menu = document.getElementById('notificationMenu');
        if (menu && menu.classList.contains('show')) {
            await loadNotifications();
        }

    } catch (error) {
        console.error('Ошибка при проверке уведомлений:', error);
    }
}

function handleWebSocketNotification(notification) {
    console.log('🔄 Обработка уведомления преподавателя:', notification);

    if (!notification) {
        console.error('Уведомление пустое');
        return;
    }

    showNotificationPopup(notification);
    updateNotificationBadge();

    const menu = document.getElementById('notificationMenu');
    if (menu && menu.classList.contains('show')) {
        addNotificationToMenu(notification);
    }
}

function showNotificationPopup(notification) {
    const popup = document.createElement('div');
    popup.className = 'notification-popup';

    const { icon, bgColor, title } = getNotificationStyle(notification.type);

    popup.innerHTML = `
        <div class="notification-popup-content" style="border-left-color: ${bgColor}">
            <div class="notification-popup-icon" style="background: ${bgColor}20; color: ${bgColor}">
                <i class="fas ${icon}"></i>
            </div>
            <div class="notification-popup-body">
                <div class="notification-popup-title">${title}</div>
                <div class="notification-popup-message">${escapeHtml(notification.message)}</div>
                <div class="notification-popup-time">${new Date().toLocaleTimeString()}</div>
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

function addNotificationToMenu(notification) {
    const list = document.getElementById('notificationList');
    if (!list) return;

    if (list.children.length === 1 && list.children[0].classList.contains('empty-notifications')) {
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

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
async function initializeApp() {
    console.log('Инициализация приложения преподавателя...');

    const loadingEl = document.getElementById('initialLoading');
    const appEl = document.getElementById('appContainer');

    try {
        const user = await getCurrentUser();

        if (!user) {
            window.location.href = '/login';
            return;
        }

        if (user.role !== 'teacher' && user.profile !== 'teacher') {
            alert('Доступ запрещен. Требуются права преподавателя.');
            setTimeout(() => {
                window.location.href = '/login';
            }, 2000);
            return;
        }

        currentUser = user;

        const userNameElement = document.getElementById('userNameSidebar');
        if (userNameElement) {
            userNameElement.textContent = user.name || user.fullName || user.username || 'Преподаватель';
        }

        setupNavigation();
        setupModalListeners();
        setupProfileModalListeners();
        setupNotificationHandlers();
        initThemeToggle();

        setTimeout(() => connectWebSocket(), 1000);
        startNotificationPolling();

        if (loadingEl) loadingEl.classList.add('hidden');
        if (appEl) appEl.classList.remove('hidden');

        console.log('✅ Приложение преподавателя успешно инициализировано');

    } catch (error) {
        console.error('Application initialization failed:', error);
        if (loadingEl) loadingEl.classList.add('hidden');
        if (appEl) appEl.classList.remove('hidden');
        alert('Ошибка инициализации приложения');
    }
}

// ==================== ЭКСПОРТ ФУНКЦИЙ ====================
window.toggleNotificationMenu = toggleNotificationMenu;
window.markNotificationRead = markNotificationRead;
window.markAllNotificationsRead = markAllNotificationsRead;
window.showAllNotifications = showAllNotifications;
window.showChangePasswordModal = showChangePasswordModal;
window.changePassword = changePassword;

// ==================== ЗАПУСК ====================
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