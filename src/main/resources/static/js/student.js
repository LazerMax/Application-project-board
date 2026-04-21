// ==================== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ====================
let currentUser = null;
let stompClient = null;
let isWebSocketConnected = false;
let reconnectAttempts = 0;
let notificationCheckInterval = null;
let invitationsCheckInterval = null;
let notificationUpdateInterval = null;
let invitationsUpdateInterval = null;
let isNotificationMenuOpen = false;
let lastNotificationCount = 0;
let lastInvitationsCount = 0;

const NOTIFICATION_UPDATE_INTERVAL = 30000;
const INVITATIONS_UPDATE_INTERVAL = 10000;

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
        const user = await apiFetch('/user/me');
        console.log('getCurrentUser вернул:', user);
        return user;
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

        const passwordExpiryElement = document.getElementById('passwordExpiryInfo');
        if (passwordExpiryElement && user.passwordExpiryDate) {
            const daysRemaining = user.daysUntilExpiry;

            if (user.passwordExpired) {
                passwordExpiryElement.innerHTML = `
                    <div class="alert alert-danger" style="margin: 10px 0; padding: 10px; background: #fce8e6; border-radius: 8px;">
                        <i class="fas fa-exclamation-triangle"></i>
                        <strong>Внимание!</strong> Срок действия пароля истек!
                        <button class="btn btn-warning btn-sm" onclick="showChangePasswordModal()" style="margin-left: 10px;">
                            Сменить пароль
                        </button>
                    </div>
                `;
            } else if (daysRemaining <= 7) {
                passwordExpiryElement.innerHTML = `
                    <div class="alert alert-warning" style="margin: 10px 0; padding: 10px; background: #fff3e0; border-radius: 8px;">
                        <i class="fas fa-clock"></i>
                        <strong>Внимание!</strong> Срок действия пароля истекает через ${daysRemaining} дней.
                        <button class="btn btn-warning btn-sm" onclick="showChangePasswordModal()" style="margin-left: 10px;">
                            Сменить пароль
                        </button>
                    </div>
                `;
            } else {
                passwordExpiryElement.innerHTML = `
                    <div class="alert alert-success" style="margin: 10px 0; padding: 10px; background: #e6f4ea; border-radius: 8px;">
                        <i class="fas fa-check-circle"></i>
                        <strong>Срок действия пароля:</strong> ${daysRemaining} дней
                    </div>
                `;
            }
        }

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
        await apiFetch('/user/change-password', {
            method: 'POST',
            body: JSON.stringify({
                currentPassword: currentPassword,
                newPassword: newPassword
            })
        });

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
    console.log('Настройка обработчиков полей пароля');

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
        'projects': 'Доступные проекты — ИУЦТ',
        'my-projects': 'Мои проекты — ИУЦТ'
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
            await loadDashboardSection();
            break;
        case 'projects':
            await loadProjectsSection();
            break;
        case 'my-projects':
            await loadMyProjectsSection();
            break;
        default:
            console.warn(`Unknown section: ${section}`);
    }
}

async function loadDashboardSection() {
    const container = document.getElementById('dashboard');
    if (!container) return;

    try {
        const [myProjects, allProjects] = await Promise.allSettled([
            apiFetch('/projects/my').catch(() => []),
            apiFetch('/projects').catch(() => [])
        ]);

        const myProjectsCount = myProjects.status === 'fulfilled' ? myProjects.value.length : 0;
        const allProjectsList = allProjects.status === 'fulfilled' ? allProjects.value : [];
        const availableProjectsCount = allProjectsList.filter(p =>
            p.status === 'active' || p.status === 'available'
        ).length;

        const statsContainer = document.getElementById('dashboardStats');
        if (statsContainer) {
            statsContainer.innerHTML = `
                <div class="stat-card">
                    <h4>Мои проекты</h4>
                    <div class="stat-number">${myProjectsCount}</div>
                    <div class="stat-detail">Проектов с вашим участием</div>
                </div>
                <div class="stat-card">
                    <h4>Доступные проекты</h4>
                    <div class="stat-number">${availableProjectsCount}</div>
                    <div class="stat-detail">Можно забронировать</div>
                </div>
                <div class="stat-card">
                    <h4>Учебный год</h4>
                    <div class="stat-number">${new Date().getFullYear()}</div>
                    <div class="stat-detail">Текущий период</div>
                </div>
            `;
        }
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

async function loadProjectsSection() {
    const container = document.getElementById('projects');
    if (!container) return;

    try {
        container.innerHTML = `
            <div class="projects-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 15px;">
                <h2><i class="fas fa-project-diagram"></i> Доступные проекты</h2>
                <button id="suggestProjectBtn" class="btn btn-primary">
                    <i class="fas fa-plus"></i> Предложить проект
                </button>
            </div>
            <div class="filter-section">
                <div class="filter-item">
                    <label for="projectSearch">Поиск</label>
                    <input type="text" id="projectSearch" placeholder="Поиск по названию или описанию...">
                </div>
                <div class="filter-item">
                    <label for="projectStatusFilter">Статус</label>
                    <select id="projectStatusFilter">
                        <option value="all">Все проекты</option>
                        <option value="active">Активные</option>
                        <option value="available">Доступные</option>
                        <option value="pending">На рассмотрении</option>
                    </select>
                </div>
                <div class="filter-item">
                    <label for="projectSort">Сортировка</label>
                    <select id="projectSort">
                        <option value="newest">Сначала новые</option>
                        <option value="oldest">Сначала старые</option>
                        <option value="name">По названию (А-Я)</option>
                    </select>
                </div>
            </div>
            <div class="projects-grid" id="projectsGrid">
                <div class="loading">Загрузка проектов...</div>
            </div>
            <div class="table-footer">
                <span class="table-info" id="projectsInfo"></span>
            </div>
        `;

        const suggestBtn = document.getElementById('suggestProjectBtn');
        if (suggestBtn) {
            suggestBtn.addEventListener('click', showSuggestProjectModal);
        }

        await loadProjectsData();
        setupProjectsFilters();

    } catch (error) {
        console.error('Error loading projects section:', error);
        container.innerHTML = `
            <div class="error-message">
                <i class="fas fa-exclamation-triangle"></i>
                Ошибка загрузки проектов: ${error.message}
            </div>
        `;
    }
}

async function loadProjectsData() {
    try {
        const projects = await apiFetch('/projects');
        console.log('Загружены проекты:', projects);
        const availableProjects = projects.filter(p =>
            p.status === 'active' || p.status === 'available'
        );
        renderProjects(availableProjects);
        updateProjectsInfo(availableProjects.length);
    } catch (error) {
        console.error('Error loading projects:', error);
        const grid = document.getElementById('projectsGrid');
        if (grid) {
            grid.innerHTML = `<div class="error-message">Не удалось загрузить проекты</div>`;
        }
    }
}

function renderProjects(projects) {
    const grid = document.getElementById('projectsGrid');
    if (!grid) return;

    if (!projects || projects.length === 0) {
        grid.innerHTML = `
            <div class="no-projects">
                <i class="fas fa-folder-open"></i>
                <h3>Нет доступных проектов</h3>
                <p>В настоящее время нет проектов для отображения.</p>
                <button class="btn btn-primary" id="suggestFirstProjectBtn">
                    <i class="fas fa-plus"></i> Предложить первый проект
                </button>
            </div>
        `;

        const suggestBtn = document.getElementById('suggestFirstProjectBtn');
        if (suggestBtn) {
            suggestBtn.addEventListener('click', showSuggestProjectModal);
        }
        return;
    }

    grid.innerHTML = projects.map(project => {
        const status = (project.status || 'active').toLowerCase();
        const statusClass = getStatusClass(status);
        const statusText = getStatusText(status);
        const createdDate = formatDate(project.createdAt);

        // Получаем ID проекта - проверяем разные возможные поля
        const projectId = project.id || project.projectId;
        const projectName = project.title || project.name || project.projectName || 'Без названия';

        console.log('Рендер проекта:', { projectId, projectName, project });

        return `
            <div class="project-card" data-project-id="${projectId}" data-project-status="${status}">
                <div class="project-card-header">
                    <div class="project-title-wrapper">
                        <h3 class="project-title">${escapeHtml(projectName)}</h3>
                        <span class="project-status ${statusClass}">${statusText}</span>
                    </div>
                    <div class="project-meta">
                        ${project.department ? `<span class="meta-item"><i class="fas fa-building"></i> ${escapeHtml(project.department)}</span>` : ''}
                        <span class="meta-item"><i class="fas fa-calendar-alt"></i> ${createdDate}</span>
                    </div>
                </div>
                <div class="project-card-body">
                    <div class="project-description">${escapeHtml(project.description || 'Нет описания')}</div>
                    <div class="project-details">
                        ${project.authorName ? `<div class="detail-item"><i class="fas fa-user"></i> Автор: <strong>${escapeHtml(project.authorName)}</strong></div>` : ''}
                    </div>
                </div>
                <div class="project-card-footer">
                    <button class="btn btn-outline-secondary view-details-btn"
                            data-project-title="${escapeHtml(projectName)}"
                            data-project-description="${escapeHtml(project.description || '')}"
                            data-project-author="${escapeHtml(project.authorName || 'Не указан')}"
                            data-project-created="${createdDate}">
                        <i class="fas fa-info-circle"></i> Подробнее
                    </button>
                    ${status === 'active' || status === 'available' ? `
                        <button class="btn btn-primary book-project-btn"
                                data-project-id="${projectId}"
                                data-project-title="${escapeHtml(projectName)}">
                            <i class="fas fa-bookmark"></i> Забронировать
                        </button>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');

    attachProjectCardEventListeners();
}

function getStatusClass(status) {
    switch (status.toLowerCase()) {
        case 'active': case 'available': return 'status-active';
        case 'pending': return 'status-pending';
        case 'booked': return 'status-booked';
        case 'completed': return 'status-completed';
        case 'cancelled': case 'rejected': return 'status-cancelled';
        case 'at work': return 'status-at-work';
        default: return 'status-unknown';
    }
}

function getStatusText(status) {
    switch (status.toLowerCase()) {
        case 'active': case 'available': return 'Доступен';
        case 'pending': return 'На рассмотрении';
        case 'booked': return 'Забронирован';
        case 'completed': return 'Завершен';
        case 'cancelled': return 'Отменен';
        case 'rejected': return 'Отклонен';
        case 'at work': return 'В работе';
        default: return 'Неизвестно';
    }
}

function updateProjectsInfo(count) {
    const infoElement = document.getElementById('projectsInfo');
    if (infoElement) {
        infoElement.textContent = `Найдено проектов: ${count}`;
    }
}

function setupProjectsFilters() {
    const searchInput = document.getElementById('projectSearch');
    const statusFilter = document.getElementById('projectStatusFilter');
    const sortSelect = document.getElementById('projectSort');

    if (searchInput) searchInput.addEventListener('input', filterAndSortProjects);
    if (statusFilter) statusFilter.addEventListener('change', filterAndSortProjects);
    if (sortSelect) sortSelect.addEventListener('change', filterAndSortProjects);
}

function filterAndSortProjects() {
    const searchTerm = document.getElementById('projectSearch')?.value?.toLowerCase() || '';
    const selectedStatus = document.getElementById('projectStatusFilter')?.value || 'all';
    const sortBy = document.getElementById('projectSort')?.value || 'newest';

    const projectCards = document.querySelectorAll('#projectsGrid .project-card');
    const visibleCards = [];

    projectCards.forEach(card => {
        const title = card.querySelector('.project-title')?.textContent?.toLowerCase() || '';
        const description = card.querySelector('.project-description')?.textContent?.toLowerCase() || '';
        const status = card.dataset.projectStatus || '';

        const matchesSearch = title.includes(searchTerm) || description.includes(searchTerm);
        const matchesStatus = selectedStatus === 'all' || status === selectedStatus;

        if (matchesSearch && matchesStatus) {
            card.style.display = '';
            visibleCards.push(card);
        } else {
            card.style.display = 'none';
        }
    });

    updateProjectsInfo(visibleCards.length);
}

function attachProjectCardEventListeners() {
    document.querySelectorAll('.view-details-btn').forEach(btn => {
        btn.removeEventListener('click', handleViewDetails);
        btn.addEventListener('click', handleViewDetails);
    });

    document.querySelectorAll('.book-project-btn').forEach(btn => {
        btn.removeEventListener('click', handleBookProject);
        btn.addEventListener('click', handleBookProject);
    });
}

function handleViewDetails(e) {
    const btn = e.currentTarget;
    showProjectDetails(
        btn.dataset.projectTitle,
        btn.dataset.projectDescription,
        btn.dataset.projectAuthor,
        btn.dataset.projectCreated
    );
}

function handleBookProject(e) {
    const btn = e.currentTarget;
    const projectId = btn.dataset.projectId;
    const projectTitle = btn.dataset.projectTitle;

    console.log('Кнопка бронирования нажата');
    console.log('projectId:', projectId);
    console.log('projectTitle:', projectTitle);

    if (!projectId || !projectTitle) {
        console.error('Ошибка: projectId или projectTitle не найдены');
        showNotification('Ошибка: данные проекта не найдены', 'error');
        return;
    }

    showBookProjectModal(projectId, projectTitle);
}

function showProjectDetails(title, description, author, createdDate) {
    const modal = document.getElementById('projectDetailsModal');
    const titleEl = document.getElementById('projectDetailsTitle');
    const contentEl = document.getElementById('projectDetailsContent');

    if (modal && titleEl && contentEl) {
        titleEl.textContent = title;
        contentEl.innerHTML = `
            <div class="project-details-modal">
                <h3>${escapeHtml(title)}</h3>
                <p><strong>Описание:</strong></p>
                <div class="description-box">${escapeHtml(description)}</div>
                <hr>
                <p><strong>Автор:</strong> ${escapeHtml(author)}</p>
                <p><strong>Дата создания:</strong> ${escapeHtml(createdDate)}</p>
            </div>
        `;
        modal.classList.add('active');
    }
}

// ==================== ПРЕДЛОЖЕНИЕ ПРОЕКТА ====================
function showSuggestProjectModal() {
    console.log('Открытие модального окна предложения проекта');

    const modal = document.getElementById('suggestProjectModal');
    if (!modal) {
        console.error('Модальное окно предложения проекта не найдено');
        return;
    }

    const titleInput = document.getElementById('suggestTitle');
    const descriptionInput = document.getElementById('suggestDescription');
    const departmentInput = document.getElementById('suggestDepartment');
    const teacherSelect = document.getElementById('suggestTeacher');

    if (titleInput) titleInput.value = '';
    if (descriptionInput) descriptionInput.value = '';
    if (departmentInput) departmentInput.value = '';
    if (teacherSelect) teacherSelect.innerHTML = '<option value="">Загрузка...</option>';

    loadTeachersForSuggestion();
    modal.classList.add('active');
}

async function loadTeachersForSuggestion() {
    try {
        const users = await apiFetch('/users');
        const select = document.getElementById('suggestTeacher');

        if (select) {
            select.innerHTML = '<option value="">Выберите преподавателя (необязательно)</option>';

            if (users && users.length > 0) {
                const teachers = users.filter(user => user.profile === 'teacher');

                teachers.sort((a, b) => {
                    const nameA = a.fullName || a.name || '';
                    const nameB = b.fullName || b.name || '';
                    return nameA.localeCompare(nameB);
                });

                teachers.forEach(teacher => {
                    const option = document.createElement('option');
                    option.value = teacher.username || teacher.id;
                    let text = teacher.fullName || teacher.name || 'Неизвестный преподаватель';
                    if (teacher.department) text += ` (${teacher.department})`;
                    option.textContent = text;
                    select.appendChild(option);
                });
            }
        }
    } catch (error) {
        console.error('Error loading teachers:', error);
    }
}

async function suggestProject() {
    const titleInput = document.getElementById('suggestTitle');
    const descriptionInput = document.getElementById('suggestDescription');
    const departmentInput = document.getElementById('suggestDepartment');

    if (!titleInput || !descriptionInput || !departmentInput) {
        showNotification('Ошибка: не найдены поля формы!', 'error');
        return;
    }

    const title = titleInput.value.trim();
    const description = descriptionInput.value.trim();
    const department = departmentInput.value.trim();

    if (!title) {
        showNotification('Пожалуйста, введите тему проекта!', 'warning');
        titleInput.focus();
        return;
    }

    if (!description) {
        showNotification('Пожалуйста, введите описание проекта!', 'warning');
        descriptionInput.focus();
        return;
    }

    if (!department) {
        showNotification('Пожалуйста, введите название кафедры!', 'warning');
        departmentInput.focus();
        return;
    }

    const confirmBtn = document.getElementById('confirmSuggestBtn');
    if (confirmBtn) {
        confirmBtn.disabled = true;
        confirmBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Отправка...';
    }

    try {
        const currentUser = await getCurrentUser();

        const projectData = {
            projectName: title,
            title: title,
            description: description,
            status: 'pending',
            department: department,
            authorName: currentUser?.fullName || currentUser?.username || 'Студент'
        };

        await apiFetch('/projects', {
            method: 'POST',
            body: JSON.stringify(projectData)
        });

        showNotification('✅ Проект успешно предложен! Он будет рассмотрен администратором.', 'success');

        const modal = document.getElementById('suggestProjectModal');
        if (modal) modal.classList.remove('active');

        titleInput.value = '';
        descriptionInput.value = '';
        departmentInput.value = '';

        const activeSection = document.querySelector('.content-section.active');
        if (activeSection && activeSection.id === 'projects') {
            await loadProjectsData();
        }

    } catch (error) {
        console.error('Error suggesting project:', error);
        showNotification(`❌ Ошибка: ${error.message}`, 'error');
    } finally {
        if (confirmBtn) {
            confirmBtn.disabled = false;
            confirmBtn.innerHTML = 'Отправить на рассмотрение';
        }
    }
}

// ==================== БРОНИРОВАНИЕ ПРОЕКТА ====================
async function showBookProjectModal(projectId, projectTitle) {
    console.log('Открытие модального окна бронирования для проекта:', projectId, projectTitle);

    const modal = document.getElementById('bookProjectModal');
    if (!modal) {
        showNotification('Модальное окно бронирования не найдено', 'error');
        return;
    }

    const teacherSelect = document.getElementById('projectTeacher');
    const groupNameDiv = document.getElementById('projectGroup');
    const studentsSelect = document.getElementById('projectStudents');

    if (teacherSelect) {
        teacherSelect.innerHTML = '<option value="">Загрузка...</option>';
        teacherSelect.disabled = true;
    }
    if (groupNameDiv) groupNameDiv.textContent = 'Загрузка...';
    if (studentsSelect) {
        studentsSelect.innerHTML = '<option value="">Загрузка...</option>';
        studentsSelect.disabled = true;
    }

    const titleEl = modal.querySelector('.modal-title');
    if (titleEl) titleEl.textContent = `Бронирование: ${projectTitle}`;

    modal.dataset.projectId = projectId;
    modal.dataset.projectTitle = projectTitle;
    modal.classList.add('active');

    await loadBookingData(projectId);
}

async function loadBookingData(projectId) {
    console.log('Загрузка данных для бронирования проекта:', projectId);

    try {
        const currentUser = await getCurrentUser();
        if (!currentUser) {
            showNotification('Не удалось получить данные пользователя', 'error');
            return;
        }

        const studentGroup = currentUser.groupName;
        console.log('Группа студента:', studentGroup);

        if (!studentGroup) {
            showNotification('У вас не указана группа. Обратитесь к администратору.', 'error');
            return;
        }

        const groupNameDiv = document.getElementById('projectGroup');
        if (groupNameDiv) groupNameDiv.textContent = studentGroup;

        await loadTeachersForBooking();
        await loadGroupStudents(studentGroup);

    } catch (error) {
        console.error('Ошибка загрузки данных для бронирования:', error);
        showNotification('Ошибка загрузки данных: ' + error.message, 'error');
    }
}

async function loadTeachersForBooking() {
    try {
        const users = await apiFetch('/users');
        const select = document.getElementById('projectTeacher');

        if (!select) return;

        select.innerHTML = '<option value="">-- Выберите преподавателя --</option>';

        const teachers = users.filter(user => user.profile === 'teacher');

        if (teachers.length > 0) {
            teachers.sort((a, b) => {
                const nameA = a.fullName || a.name || '';
                const nameB = b.fullName || b.name || '';
                return nameA.localeCompare(nameB);
            });

            teachers.forEach(teacher => {
                const option = document.createElement('option');
                option.value = teacher.username;
                option.textContent = teacher.fullName || teacher.name || 'Преподаватель';
                select.appendChild(option);
            });
            select.disabled = false;
        } else {
            select.innerHTML = '<option value="">Нет доступных преподавателей</option>';
            select.disabled = true;
        }
    } catch (error) {
        console.error('Ошибка загрузки преподавателей:', error);
    }
}

async function loadGroupStudents(groupName) {
    console.log('Загрузка студентов группы:', groupName);

    try {
        const response = await apiFetch(`/group/my-group-students`);
        console.log('Получены студенты группы:', response);

        const select = document.getElementById('projectStudents');
        if (!select) return;

        select.innerHTML = '';

        const currentUser = await getCurrentUser();

        if (response && response.length > 0) {
            const otherStudents = response.filter(s => {
                const isCurrentUser = s.username === currentUser.username;
                const hasProject = s.hasProject === true;
                return !isCurrentUser && !hasProject;
            });

            console.log('Доступные студенты для приглашения:', otherStudents);

            if (otherStudents.length === 0) {
                const option = document.createElement('option');
                option.value = '';
                option.textContent = 'Нет других свободных студентов в группе';
                option.disabled = true;
                select.appendChild(option);
                select.disabled = true;
            } else {
                const instructionOption = document.createElement('option');
                instructionOption.value = '';
                instructionOption.textContent = '-- Выберите студентов (можно несколько) --';
                instructionOption.disabled = true;
                select.appendChild(instructionOption);

                otherStudents.forEach(student => {
                    const option = document.createElement('option');
                    option.value = student.id;
                    option.textContent = student.fullName || 'Студент';
                    select.appendChild(option);
                });

                select.multiple = true;
                select.size = Math.min(5, otherStudents.length);
                select.disabled = false;
            }
        } else {
            select.innerHTML = '<option value="">Нет студентов в группе</option>';
            select.disabled = true;
        }
    } catch (error) {
        console.error('Ошибка загрузки студентов группы:', error);
    }
}

async function bookProject() {
    console.log('=== НАЧАЛО БРОНИРОВАНИЯ ===');

    const modal = document.getElementById('bookProjectModal');
    const projectId = modal.dataset.projectId;
    const projectTitle = modal.dataset.projectTitle;

    console.log('Project ID:', projectId);
    console.log('Project Title:', projectTitle);

    const teacherSelect = document.getElementById('projectTeacher');
    const teacherUsername = teacherSelect ? teacherSelect.value : null;

    const groupNameDiv = document.getElementById('projectGroup');
    const groupName = groupNameDiv ? groupNameDiv.textContent : null;

    const studentSelect = document.getElementById('projectStudents');
    const selectedStudents = Array.from(studentSelect?.selectedOptions || [])
        .map(opt => opt.value)
        .filter(value => value && value !== '');

    console.log('Выбранный преподаватель:', teacherUsername);
    console.log('Группа:', groupName);
    console.log('Выбранные студенты:', selectedStudents);

    if (!teacherUsername) {
        showNotification('Выберите преподавателя!', 'warning');
        return;
    }

    const confirmBtn = document.getElementById('confirmBookingBtn');
    if (confirmBtn) {
        confirmBtn.disabled = true;
        confirmBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Бронирование...';
    }

    try {
        const requestBody = {
            projectId: projectId,
            projectName: projectTitle,
            teacherUsername: teacherUsername,
            groupName: groupName,
            studentIds: selectedStudents
        };

        console.log('Отправка запроса:', requestBody);

        await apiFetch('/book', {
            method: 'POST',
            body: JSON.stringify(requestBody)
        });

        showNotification('Приглашения отправлены!', 'success');
        modal.classList.remove('active');

        const currentSection = document.querySelector('.content-section.active');
        if (currentSection && currentSection.id === 'projects') {
            await loadProjectsData();
        }

    } catch (error) {
        console.error('Ошибка бронирования:', error);
        showNotification(`Ошибка: ${error.message}`, 'error');
    } finally {
        if (confirmBtn) {
            confirmBtn.disabled = false;
            confirmBtn.innerHTML = 'Забронировать';
        }
    }
}

// ==================== МОИ ПРОЕКТЫ ====================
async function loadMyProjectsSection() {
    const container = document.getElementById('my-projects');
    if (!container) return;

    try {
        container.innerHTML = `
            <div class="my-projects-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 15px;">
                <h2><i class="fas fa-folder-open"></i> Мои проекты</h2>
                <button id="suggestProjectBtnMy" class="btn btn-primary">
                    <i class="fas fa-plus"></i> Предложить проект
                </button>
            </div>
            <div class="my-projects-tabs">
                <div class="tabs">
                    <button class="tab-btn active" data-tab="current">Текущие проекты</button>
                    <button class="tab-btn" data-tab="completed">Завершенные</button>
                    <button class="tab-btn" data-tab="all">Все проекты</button>
                </div>
            </div>
            <div class="projects-grid" id="myProjectsGrid">
                <div class="loading">Загрузка ваших проектов...</div>
            </div>
            <div class="table-footer">
                <span class="table-info" id="myProjectsInfo"></span>
            </div>
        `;

        const suggestBtn = document.getElementById('suggestProjectBtnMy');
        if (suggestBtn) {
            suggestBtn.addEventListener('click', showSuggestProjectModal);
        }

        await loadMyProjectsData();
        setupMyProjectsTabs();

    } catch (error) {
        console.error('Error loading my projects section:', error);
    }
}

async function loadMyProjectsData() {
    try {
        const myProjects = await apiFetch('/projects/my');
        renderMyProjects(myProjects);
        updateMyProjectsInfo(myProjects.length);
    } catch (error) {
        console.error('Error loading my projects:', error);
        const grid = document.getElementById('myProjectsGrid');
        if (grid) {
            grid.innerHTML = `<div class="no-projects"><i class="fas fa-user-check"></i><h3>У вас пока нет проектов</h3></div>`;
        }
    }
}

function renderMyProjects(projects) {
    const grid = document.getElementById('myProjectsGrid');
    if (!grid) return;

    if (!projects || projects.length === 0) {
        grid.innerHTML = `<div class="no-projects"><i class="fas fa-user-check"></i><h3>У вас пока нет проектов</h3></div>`;
        return;
    }

    grid.innerHTML = projects.map(project => {
        const status = (project.status || 'active').toLowerCase();
        const statusClass = getStatusClass(status);
        const statusText = getStatusText(status);
        const createdDate = formatDate(project.createdAt);

        return `
            <div class="project-card" data-project-status="${status}">
                <div class="project-card-header">
                    <div class="project-title-wrapper">
                        <h3 class="project-title">${escapeHtml(project.projectName || 'Без названия')}</h3>
                        <span class="project-status ${statusClass}">${statusText}</span>
                    </div>
                    <div class="project-meta">
                        ${project.department ? `<span class="meta-item"><i class="fas fa-building"></i> ${escapeHtml(project.department)}</span>` : ''}
                        <span class="meta-item"><i class="fas fa-calendar-alt"></i> ${createdDate}</span>
                    </div>
                </div>
                <div class="project-card-body">
                    <div class="project-description">${escapeHtml(project.description || 'Нет описания')}</div>
                    ${project.teamMembers && project.teamMembers.length > 0 ? `
                        <div class="project-team">
                            <h4><i class="fas fa-users"></i> Команда:</h4>
                            <div class="team-members">${project.teamMembers.map(m => `<span class="team-member">${escapeHtml(m)}</span>`).join('')}</div>
                        </div>
                    ` : ''}
                </div>
                <div class="project-card-footer">
                    <button class="btn btn-outline-secondary view-project-details-btn"
                            data-project-title="${escapeHtml(project.projectName)}"
                            data-project-description="${escapeHtml(project.description || '')}"
                            data-project-author="${escapeHtml(project.authorName || 'Не указан')}"
                            data-project-created="${createdDate}">
                        <i class="fas fa-info-circle"></i> Подробнее
                    </button>
                </div>
            </div>
        `;
    }).join('');

    document.querySelectorAll('.view-project-details-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const b = e.currentTarget;
            showProjectDetails(b.dataset.projectTitle, b.dataset.projectDescription, b.dataset.projectAuthor, b.dataset.projectCreated);
        });
    });
}

function updateMyProjectsInfo(count) {
    const infoElement = document.getElementById('myProjectsInfo');
    if (infoElement) infoElement.textContent = `Всего проектов: ${count}`;
}

function setupMyProjectsTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            tabButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            filterMyProjectsByTab(button.dataset.tab);
        });
    });
}

function filterMyProjectsByTab(tab) {
    const projectCards = document.querySelectorAll('#myProjectsGrid .project-card');
    let visibleCount = 0;

    projectCards.forEach(card => {
        const status = card.dataset.projectStatus || '';
        let shouldShow = false;

        switch (tab) {
            case 'current': shouldShow = status === 'active' || status === 'pending' || status === 'booked'; break;
            case 'completed': shouldShow = status === 'completed'; break;
            case 'all': shouldShow = true; break;
        }

        if (shouldShow) {
            card.style.display = '';
            visibleCount++;
        } else {
            card.style.display = 'none';
        }
    });

    updateMyProjectsInfo(visibleCount);
}

// ==================== УВЕДОМЛЕНИЯ ====================
async function updateNotificationBadge() {
    try {
        const response = await apiFetch('/notifications/count');
        const badge = document.getElementById('notificationBadge');

        console.log('Update notification badge, count:', response.count);

        if (badge) {
            const count = response.count || 0;
            if (count > 0) {
                badge.textContent = count > 99 ? '99+' : count;
                badge.style.display = 'inline-block';
                badge.classList.add('has-notifications');
            } else {
                badge.style.display = 'none';
                badge.classList.remove('has-notifications');
            }
        }
    } catch (error) {
        console.error('Error updating notification badge:', error);
    }
}

async function updateInvitationsBadge() {
    try {
        const count = await apiFetch('/notifications/count').count || 0;
        console.log(count + " здесь чудо")
        const badge = document.getElementById('invitationsBadge');
        if (badge) {
            if (count > 0) {
                badge.textContent = pendingInvitations.length;
                badge.style.display = 'inline-block';
            } else {
                badge.style.display = 'none';
            }
        }
    } catch (error) {
        console.error('Ошибка обновления бейджа приглашений:', error);
    }
}

async function loadNotifications() {
    const listElement = document.getElementById('notificationList');
    if (!listElement) return;

    try {
        listElement.innerHTML = '<div class="loading">Загрузка...</div>';
        const notifications = await apiFetch('/notifications');

        if (!notifications || notifications.length === 0) {
            listElement.innerHTML = '<div class="empty-notifications">✨ Новых уведомлений нет</div>';
            return;
        }

        listElement.innerHTML = notifications.map(notification => `
            <div class="notification-item ${notification.read ? '' : 'unread'}" data-id="${notification.id}">
                <div class="notification-content">
                    <div class="notification-message">${escapeHtml(notification.message)}</div>
                    <div class="notification-time">${getTimeAgo(new Date(notification.createdAt))}</div>
                </div>
                ${!notification.read ? '<div class="unread-dot"></div>' : ''}
            </div>
        `).join('');

        document.querySelectorAll('.notification-item').forEach(item => {
            item.addEventListener('click', () => markNotificationAsRead(item.dataset.id));
        });

    } catch (error) {
        console.error('Error loading notifications:', error);
        listElement.innerHTML = '<div class="error-message">Ошибка загрузки уведомлений</div>';
    }
}

async function markNotificationAsRead(notificationId) {
    try {
        await apiFetch(`/notifications/${notificationId}/read`, { method: 'PUT' });
        await updateNotificationBadge();
        if (isNotificationMenuOpen) await loadNotifications();
    } catch (error) {
        console.error('Error marking notification as read:', error);
    }
}

async function markAllNotificationsAsRead() {
    try {
        await apiFetch('/notifications/read-all', { method: 'PUT' });
        await updateNotificationBadge();
        if (isNotificationMenuOpen) await loadNotifications();
        showNotification('Все уведомления отмечены как прочитанные', 'success');
    } catch (error) {
        console.error('Error marking all notifications as read:', error);
    }
}

async function toggleNotificationMenu() {
    const menu = document.getElementById('notificationMenu');
    if (!menu) return;

    if (menu.classList.contains('show')) {
        menu.classList.remove('show');
        isNotificationMenuOpen = false;
    } else {
        await loadNotifications();
        menu.classList.add('show');
        isNotificationMenuOpen = true;
    }
}

function closeNotificationMenu() {
    const menu = document.getElementById('notificationMenu');
    if (menu) {
        menu.classList.remove('show');
        isNotificationMenuOpen = false;
    }
}

async function checkForNewNotifications() {
    try {
        const response = await apiFetch('/notifications/count');
        const currentCount = response.count;
        console.log(1)

        if (currentCount > lastNotificationCount) {
            console.log(2)
            await updateNotificationBadge();
            if (isNotificationMenuOpen) await loadNotifications();
        }
        lastNotificationCount = currentCount;
        await updateInvitationsBadge();
    } catch (error) {
        console.error('Ошибка при проверке новых уведомлений:', error);
    }
}

function startNotificationUpdates() {
    if (notificationUpdateInterval) clearInterval(notificationUpdateInterval);
    notificationUpdateInterval = setInterval(checkForNewNotifications, NOTIFICATION_UPDATE_INTERVAL);
}

function startInvitationsUpdates() {
    if (invitationsUpdateInterval) clearInterval(invitationsUpdateInterval);
    invitationsUpdateInterval = setInterval(updateInvitationsBadge, INVITATIONS_UPDATE_INTERVAL);
}

// ==================== ПРИГЛАШЕНИЯ ====================
async function showInvitationsModal() {
    const modal = document.getElementById('invitationsModal');
    if (!modal) return;
    await loadInvitations();
    modal.classList.add('active');
}

function closeInvitationsModal() {
    const modal = document.getElementById('invitationsModal');
    if (modal) modal.classList.remove('active');
}

async function loadInvitations() {
    const container = document.getElementById('invitationsContainer');
    if (!container) return;

    try {
        console.log('Загрузка приглашений...');
        container.innerHTML = '<div class="loading">Загрузка приглашений...</div>';

        const notifications = await apiFetch('/notifications');
        console.log('Все уведомления:', notifications);

        const invitations = notifications.filter(n => {
            const isInvitation = n.type === 'BOOKING_INVITATION';
            const isUnread = !n.read;
            return isInvitation && isUnread;
        });

        console.log('Найдено приглашений:', invitations.length);

        if (!invitations.length) {
            container.innerHTML = `<div class="no-invitations"><i class="fas fa-envelope-open-text"></i><p>Нет активных приглашений</p></div>`;
            return;
        }

        container.innerHTML = invitations.map(inv => {
            let data = {};
            try {
                data = JSON.parse(inv.data || '{}');
            } catch (e) {}

            return `
                <div class="invitation-card" data-id="${inv.id}">
                    <div class="invitation-header">
                        <h3><i class="fas fa-user-plus"></i> Приглашение в проект</h3>
                        <span class="invitation-date">${getTimeAgo(new Date(inv.createdAt))}</span>
                    </div>
                    <div class="invitation-body">
                        <p><strong>📁 Проект:</strong> ${escapeHtml(inv.projectName || 'Не указан')}</p>
                        <p><strong>👤 От кого:</strong> ${escapeHtml(data.initiatorName || data.bookerName || 'Студент')}</p>
                        <p><strong>💬 Сообщение:</strong> ${escapeHtml(inv.message)}</p>
                    </div>
                    <div class="invitation-actions">
                        <button class="btn btn-success accept-invitation" data-id="${inv.id}">
                            <i class="fas fa-check"></i> Принять
                        </button>
                        <button class="btn btn-danger reject-invitation" data-id="${inv.id}">
                            <i class="fas fa-times"></i> Отклонить
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        document.querySelectorAll('.accept-invitation').forEach(btn => {
            btn.onclick = () => acceptInvitation(btn.dataset.id);
        });
        document.querySelectorAll('.reject-invitation').forEach(btn => {
            btn.onclick = () => rejectInvitation(btn.dataset.id);
        });

    } catch (error) {
        console.error('Ошибка загрузки приглашений:', error);
        container.innerHTML = '<div class="error-message">Ошибка загрузки приглашений</div>';
    }
}

async function acceptInvitation(notificationId) {
    const btn = document.querySelector(`.accept-invitation[data-id="${notificationId}"]`);

    try {
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Принятие...';
        }

        await apiFetch(`/booking/accept/${notificationId}`, { method: 'POST' });
        showNotification('✅ Вы приняли приглашение!', 'success');

        await updateInvitationsBadge();
        await loadInvitations();
        await loadMyProjectsData();

        const remainingInvitations = document.querySelectorAll('.invitation-card').length;
        if (remainingInvitations === 0) {
            closeInvitationsModal();
        }

    } catch (error) {
        console.error('Ошибка при принятии приглашения:', error);
        let errorMessage = 'Ошибка при принятии приглашения';
        if (error.message.includes('409')) {
            errorMessage = 'Это приглашение уже было обработано';
        }
        showNotification(errorMessage, 'error');
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-check"></i> Принять';
        }
    }
}

async function rejectInvitation(notificationId) {
    const btn = document.querySelector(`.reject-invitation[data-id="${notificationId}"]`);

    if (!confirm('Вы уверены, что хотите отказаться от участия в проекте?')) {
        return;
    }

    try {
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Отклонение...';
        }

        await apiFetch(`/booking/reject/${notificationId}`, { method: 'POST' });
        showNotification('❌ Вы отклонили приглашение', 'info');

        await updateInvitationsBadge();
        await loadInvitations();

    } catch (error) {
        console.error('Ошибка при отклонении приглашения:', error);
        showNotification('Ошибка при отклонении приглашения', 'error');
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-times"></i> Отклонить';
        }
    }
}

// ==================== WEBSOCKET ====================
function initWebSocket() {
    console.log('=== ИНИЦИАЛИЗАЦИЯ WEBSOCKET ===');

    if (typeof SockJS === 'undefined') {
        console.error('SockJS не загружен! Загружаем...');
        loadSockJSLibrary();
        return;
    }

    if (typeof Stomp === 'undefined') {
        console.error('Stomp не загружен! Загружаем...');
        loadStompLibrary();
        return;
    }

    try {
        const socket = new SockJS('/ws-notifications');
        stompClient = Stomp.over(socket);
        stompClient.debug = function(str) {
            console.log('STOMP: ' + str);
        };

        stompClient.connect({},
            function(frame) {
                console.log('✅ WebSocket подключен!', frame);
                isWebSocketConnected = true;

                stompClient.subscribe('/user/queue/notifications', function(message) {
                    console.log('📨 Получено WebSocket сообщение:', message);
                    try {
                        const notification = JSON.parse(message.body);
                        console.log('📨 Распарсенное уведомление:', notification);
                        showNotification(notification.message, 'info');
                        updateInvitationsBadge();
                        if (notification.type === 'BOOKING_INVITATION') {
                            loadInvitations();
                        }
                    } catch (e) {
                        console.error('Ошибка парсинга уведомления:', e);
                    }
                });

                showNotification('Подключение к серверу установлено', 'success');
            },
            function(error) {
                console.error('❌ Ошибка WebSocket:', error);
                isWebSocketConnected = false;
                setTimeout(initWebSocket, 5000);
            }
        );
    } catch (error) {
        console.error('❌ Ошибка при создании WebSocket:', error);
        isWebSocketConnected = false;
    }
}

function loadSockJSLibrary() {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/sockjs-client@1/dist/sockjs.min.js';
    script.onload = function() {
        console.log('SockJS загружен');
        loadStompLibrary();
    };
    document.head.appendChild(script);
}

function loadStompLibrary() {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/stompjs@2.3.3/lib/stomp.min.js';
    script.onload = function() {
        console.log('Stomp загружен');
        initWebSocket();
    };
    document.head.appendChild(script);
}

// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================
function showNotification(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:10001';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const bgColor = type === 'success' ? '#34a853' : type === 'error' ? '#ea4335' : type === 'warning' ? '#f9ab00' : '#1a73e8';
    toast.style.cssText = `background:${bgColor};color:white;padding:12px 20px;border-radius:8px;margin-top:10px;animation:slideInRight 0.3s;box-shadow:0 4px 12px rgba(0,0,0,0.15)`;
    toast.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i> ${escapeHtml(message)}`;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

function formatDate(dateString) {
    if (!dateString) return 'Не указана';
    try {
        return new Date(dateString).toLocaleDateString('ru-RU');
    } catch {
        return dateString;
    }
}

function getTimeAgo(date) {
    const diff = Math.floor((new Date() - date) / 1000);
    if (diff < 60) return 'только что';
    if (diff < 3600) return `${Math.floor(diff / 60)} мин назад`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} ч назад`;
    return `${Math.floor(diff / 86400)} д назад`;
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
function setupModalListeners() {
    const closeProjectDetails = document.getElementById('closeProjectDetailsModal');
    if (closeProjectDetails) {
        closeProjectDetails.addEventListener('click', () => {
            document.getElementById('projectDetailsModal').classList.remove('active');
        });
    }

    const closeBookModal = document.getElementById('closeBookModal');
    const cancelBookingBtn = document.getElementById('cancelBookingBtn');
    const confirmBookingBtn = document.getElementById('confirmBookingBtn');

    if (closeBookModal) closeBookModal.addEventListener('click', () => document.getElementById('bookProjectModal').classList.remove('active'));
    if (cancelBookingBtn) cancelBookingBtn.addEventListener('click', () => document.getElementById('bookProjectModal').classList.remove('active'));
    if (confirmBookingBtn) confirmBookingBtn.addEventListener('click', bookProject);

    const closeSuggestModal = document.getElementById('closeSuggestModal');
    const cancelSuggestBtn = document.getElementById('cancelSuggestBtn');
    const confirmSuggestBtn = document.getElementById('confirmSuggestBtn');

    if (closeSuggestModal) closeSuggestModal.addEventListener('click', () => document.getElementById('suggestProjectModal').classList.remove('active'));
    if (cancelSuggestBtn) cancelSuggestBtn.addEventListener('click', () => document.getElementById('suggestProjectModal').classList.remove('active'));
    if (confirmSuggestBtn) confirmSuggestBtn.addEventListener('click', suggestProject);

    const closeInvitationsModalBtn = document.getElementById('closeInvitationsModal');
    const closeInvitationsFooter = document.getElementById('closeInvitationsFooterBtn');
    if (closeInvitationsModalBtn) closeInvitationsModalBtn.addEventListener('click', closeInvitationsModal);
    if (closeInvitationsFooter) closeInvitationsFooter.addEventListener('click', closeInvitationsModal);

    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) e.target.classList.remove('active');
    });
}

function initNotifications() {
    console.log('Инициализация системы уведомлений...');
    updateNotificationBadge();
    updateInvitationsBadge();

    const notificationBtn = document.getElementById('notificationIcon');
    const markAllReadBtn = document.getElementById('markAllReadBtn');

    if (notificationBtn) {
        notificationBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleNotificationMenu();
        });
    }

    if (markAllReadBtn) {
        markAllReadBtn.addEventListener('click', markAllNotificationsAsRead);
    }

    document.addEventListener('click', (e) => {
        if (isNotificationMenuOpen && !e.target.closest('.notification-menu')) {
            closeNotificationMenu();
        }
    });

    startNotificationUpdates();
    startInvitationsUpdates();

    const invitationsNavItem = document.getElementById('invitationsNavItem');
    if (invitationsNavItem) {
        invitationsNavItem.addEventListener('click', showInvitationsModal);
    }
}

async function initializeApp() {
    console.log('Инициализация студенческого приложения...');

    const loadingEl = document.getElementById('initialLoading');
    const appEl = document.getElementById('appContainer');

    try {
        currentUser = await getCurrentUser();
        if (!currentUser) {
            window.location.href = '/login';
            return;
        }

        const userNameElement = document.getElementById('userNameSidebar');
        if (userNameElement) userNameElement.textContent = currentUser.fullName || currentUser.username || 'Студент';

        setupNavigation();
        setupModalListeners();
        setupProfileModalListeners();
        initThemeToggle();
        initWebSocket();
        initNotifications();

        await loadDashboardSection();

        if (loadingEl) loadingEl.classList.add('hidden');
        if (appEl) appEl.classList.remove('hidden');

        console.log('✅ Приложение инициализировано');

    } catch (error) {
        console.error('❌ Ошибка инициализации:', error);
        if (loadingEl) loadingEl.classList.add('hidden');
        if (appEl) appEl.classList.remove('hidden');
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}