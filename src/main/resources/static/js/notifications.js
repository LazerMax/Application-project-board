// ==================== УВЕДОМЛЕНИЯ С ДИНАМИЧЕСКИМ ОБНОВЛЕНИЕМ ====================

// Конфигурация
const NOTIFICATION_UPDATE_INTERVAL = 30000; // 30 секунд
const INVITATIONS_UPDATE_INTERVAL = 15000; // 15 секунд для приглашений
let notificationUpdateInterval;
let invitationsUpdateInterval;
let isNotificationMenuOpen = false;
let lastNotificationCount = 0;
let lastInvitationsCount = 0;

// ==================== УПРАВЛЕНИЕ ПРИГЛАШЕНИЯМИ ====================

// Инициализация системы приглашений
function initInvitations() {
    console.log('Инициализация системы приглашений...');

    // Настраиваем обработчик клика по пункту меню "Приглашения"
    const invitationsNavItem = document.getElementById('invitationsNavItem');
    if (invitationsNavItem) {
        invitationsNavItem.addEventListener('click', (e) => {
            e.preventDefault();
            showInvitationsModal();
        });
    }

    // Настраиваем кнопки закрытия модального окна приглашений
    const closeInvitationsModalBtn = document.getElementById('closeInvitationsModal');
    const closeInvitationsFooterBtn = document.getElementById('closeInvitationsFooterBtn');

    if (closeInvitationsModalBtn) {
        closeInvitationsModalBtn.addEventListener('click', closeInvitationsModal);
    }

    if (closeInvitationsFooterBtn) {
        closeInvitationsFooterBtn.addEventListener('click', closeInvitationsModal);
    }

    // Запускаем периодическое обновление бейджа приглашений
    startInvitationsUpdates();

    // Первоначальная загрузка
    updateInvitationsBadge();

    console.log('Система приглашений инициализирована');
}

// Запуск периодического обновления приглашений
function startInvitationsUpdates() {
    if (invitationsUpdateInterval) {
        clearInterval(invitationsUpdateInterval);
    }

    invitationsUpdateInterval = setInterval(() => {
        updateInvitationsBadge();
    }, INVITATIONS_UPDATE_INTERVAL);

    console.log(`Запущено периодическое обновление приглашений (интервал: ${INVITATIONS_UPDATE_INTERVAL}мс)`);
}

// Обновление бейджа приглашений
async function updateInvitationsBadge() {
    try {
        const notifications = await apiFetch('/notifications');
        // Фильтруем только непрочитанные приглашения со статусом pending
        const pendingInvitations = notifications.filter(n =>
            n.type === 'BOOKING_INVITATION' &&
            !n.read &&
            n.data &&
            JSON.parse(n.data || '{}').status === 'pending'
        );

        const count = pendingInvitations.length;
        const badge = document.getElementById('invitationsBadge');

        if (badge) {
            if (count > 0) {
                badge.textContent = count > 9 ? '9+' : count;
                badge.style.display = 'inline-block';

                // Анимация при новых приглашениях
                if (count > lastInvitationsCount) {
                    badge.classList.add('has-new');
                    setTimeout(() => badge.classList.remove('has-new'), 500);

                    // Показываем всплывающее уведомление
                    const newCount = count - lastInvitationsCount;
                    showInvitationPopup(`У вас ${newCount} новое приглашение в проект`);
                }
            } else {
                badge.style.display = 'none';
            }

            lastInvitationsCount = count;
        }
    } catch (error) {
        console.error('Ошибка обновления бейджа приглашений:', error);
    }
}

// Показать всплывающее уведомление о приглашении
function showInvitationPopup(message) {
    let container = document.getElementById('notification-popup-container');

    if (!container) {
        container = document.createElement('div');
        container.id = 'notification-popup-container';
        container.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 10000;
            max-width: 350px;
        `;
        document.body.appendChild(container);
    }

    const popup = document.createElement('div');
    popup.style.cssText = `
        background: linear-gradient(135deg, #34a853 0%, #0d652d 100%);
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 5px 15px rgba(0,0,0,0.2);
        margin-bottom: 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        animation: slideInRight 0.3s ease-out;
        cursor: pointer;
        transition: transform 0.2s;
    `;

    popup.onmouseenter = () => {
        popup.style.transform = 'translateX(-5px)';
    };

    popup.onmouseleave = () => {
        popup.style.transform = 'translateX(0)';
    };

    popup.onclick = () => {
        showInvitationsModal();
        popup.remove();
    };

    popup.innerHTML = `
        <div style="display: flex; align-items: center;">
            <i class="fas fa-envelope" style="margin-right: 10px; font-size: 18px;"></i>
            <div>
                <strong style="display: block; margin-bottom: 3px;">Новое приглашение!</strong>
                <span style="font-size: 13px; opacity: 0.9;">${message}</span>
            </div>
        </div>
        <button style="background: none; border: none; color: white; opacity: 0.7; cursor: pointer; margin-left: 10px; font-size: 16px;"
                onclick="event.stopPropagation(); this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;

    container.appendChild(popup);

    setTimeout(() => {
        if (popup.parentElement) {
            popup.style.animation = 'slideOutRight 0.3s ease-out';
            setTimeout(() => popup.remove(), 300);
        }
    }, 5000);
}

// Показать модальное окно с приглашениями
async function showInvitationsModal() {
    const modal = document.getElementById('invitationsModal');
    if (!modal) return;

    // Загружаем приглашения
    await loadInvitations();

    modal.classList.add('active');
}

// Закрыть модальное окно приглашений
function closeInvitationsModal() {
    const modal = document.getElementById('invitationsModal');
    if (modal) {
        modal.classList.remove('active');
    }
}

// Загрузка приглашений
async function loadInvitations() {
    const container = document.getElementById('invitationsContainer');
    if (!container) return;

    try {
        container.innerHTML = '<div class="loading">Загрузка приглашений...</div>';

        const notifications = await apiFetch('/notifications');
        const invitations = notifications.filter(n =>
            n.type === 'BOOKING_INVITATION' &&
            n.data &&
            JSON.parse(n.data || '{}').status === 'pending'
        );

        renderInvitations(invitations);

    } catch (error) {
        console.error('Ошибка загрузки приглашений:', error);
        container.innerHTML = '<div class="error-message">Ошибка загрузки приглашений</div>';
    }
}

// Отображение приглашений
function renderInvitations(invitations) {
    const container = document.getElementById('invitationsContainer');
    if (!container) return;

    if (!invitations || invitations.length === 0) {
        container.innerHTML = `
            <div class="no-invitations">
                <i class="fas fa-envelope-open-text"></i>
                <p>Нет активных приглашений</p>
            </div>
        `;
        return;
    }

    container.innerHTML = invitations.map(invitation => {
        const data = JSON.parse(invitation.data || '{}');
        const timeAgo = getTimeAgo(new Date(invitation.createdAt));

        return `
            <div class="invitation-card" data-id="${invitation.id}">
                <div class="invitation-header">
                    <h3><i class="fas fa-user-plus"></i> Приглашение в проект</h3>
                    <span class="invitation-date"><i class="far fa-clock"></i> ${timeAgo}</span>
                </div>
                <div class="invitation-body">
                    <p><strong><i class="fas fa-project-diagram"></i> Проект:</strong> ${escapeHtml(invitation.projectName)}</p>
                    <p><strong><i class="fas fa-user"></i> От кого:</strong> ${escapeHtml(data.initiatorName || data.bookerName || 'Студент')}</p>
                    <p><strong><i class="fas fa-comment"></i> Сообщение:</strong> ${escapeHtml(invitation.message)}</p>
                </div>
                <div class="invitation-actions">
                    <button class="btn btn-success accept-invitation" data-id="${invitation.id}">
                        <i class="fas fa-check"></i> Принять
                    </button>
                    <button class="btn btn-danger reject-invitation" data-id="${invitation.id}">
                        <i class="fas fa-times"></i> Отклонить
                    </button>
                </div>
            </div>
        `;
    }).join('');

    // Добавляем обработчики
    document.querySelectorAll('.accept-invitation').forEach(btn => {
        btn.removeEventListener('click', handleAcceptInvitation);
        btn.addEventListener('click', handleAcceptInvitation);
    });

    document.querySelectorAll('.reject-invitation').forEach(btn => {
        btn.removeEventListener('click', handleRejectInvitation);
        btn.addEventListener('click', handleRejectInvitation);
    });
}

// Обработчик принятия приглашения
async function handleAcceptInvitation(event) {
    const btn = event.currentTarget;
    const notificationId = btn.dataset.id;

    // Блокируем кнопку
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Принятие...';

    try {
        await apiFetch(`/booking/accept/${notificationId}`, {
            method: 'POST'
        });

        showToast('✅ Вы приняли приглашение в проект!', 'success');

        // Обновляем данные
        await updateInvitationsBadge();
        await loadInvitations();
        await loadMyProjectsData();

        // Закрываем модальное окно, если приглашений больше нет
        const remainingInvitations = document.querySelectorAll('.invitation-card').length;
        if (remainingInvitations === 1) { // текущее удалится
            setTimeout(() => closeInvitationsModal(), 1000);
        }

    } catch (error) {
        console.error('Ошибка при принятии приглашения:', error);
        showToast('Ошибка при принятии приглашения', 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-check"></i> Принять';
    }
}

// Обработчик отклонения приглашения
async function handleRejectInvitation(event) {
    const btn = event.currentTarget;
    const notificationId = btn.dataset.id;

    if (!confirm('Вы уверены, что хотите отказаться от участия в проекте?')) {
        return;
    }

    // Блокируем кнопку
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Отклонение...';

    try {
        await apiFetch(`/booking/reject/${notificationId}`, {
            method: 'POST'
        });

        showToast('❌ Вы отказались от участия в проекте', 'info');

        // Обновляем данные
        await updateInvitationsBadge();
        await loadInvitations();

    } catch (error) {
        console.error('Ошибка при отклонении приглашения:', error);
        showToast('Ошибка при отклонении приглашения', 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-times"></i> Отклонить';
    }
}

// ==================== ИНИЦИАЛИЗАЦИЯ УВЕДОМЛЕНИЙ (ОБНОВЛЕННАЯ) ====================

// Инициализация уведомлений
function initNotifications() {
    console.log('Инициализация системы уведомлений...');

    // Загружаем количество непрочитанных
    updateNotificationBadge();

    // Инициализируем систему приглашений
    initInvitations();

    // Настраиваем обработчики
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

    // Закрытие меню при клике вне его
    document.addEventListener('click', (e) => {
        if (isNotificationMenuOpen && !e.target.closest('.notification-menu')) {
            closeNotificationMenu();
        }
    });

    // Запускаем периодическое обновление
    startNotificationUpdates();

    console.log('Система уведомлений инициализирована');
}

// Запуск периодического обновления
function startNotificationUpdates() {
    if (notificationUpdateInterval) {
        clearInterval(notificationUpdateInterval);
    }

    notificationUpdateInterval = setInterval(() => {
        checkForNewNotifications();
    }, NOTIFICATION_UPDATE_INTERVAL);

    console.log(`Запущено периодическое обновление уведомлений (интервал: ${NOTIFICATION_UPDATE_INTERVAL}мс)`);
}

// Проверка новых уведомлений
async function checkForNewNotifications() {
    try {
        const response = await apiFetch('/notifications/count');
        const currentCount = response.count;

        if (currentCount > lastNotificationCount) {
            const newCount = currentCount - lastNotificationCount;
            showPopupNotification(`У вас ${newCount} новое уведомление`);
            await updateNotificationBadge();

            if (isNotificationMenuOpen) {
                await loadNotifications();
            }
        }

        lastNotificationCount = currentCount;

        // Также обновляем бейдж приглашений
        await updateInvitationsBadge();

    } catch (error) {
        console.error('Ошибка при проверке новых уведомлений:', error);
    }
}

// ==================== ОБНОВЛЕННАЯ ОБРАБОТКА WEBSOCKET ====================

// Обработка нового уведомления через WebSocket
function handleNewNotification(notification) {
    console.log('Получено новое уведомление через WebSocket:', notification);

    // Обновляем бейджи
    updateNotificationBadge();
    updateInvitationsBadge();

    // Показываем всплывающее уведомление
    showPopupNotification(notification.message);

    // Если меню открыто, обновляем список
    if (isNotificationMenuOpen) {
        loadNotifications();
    }

    // Обработка различных типов уведомлений
    switch (notification.type) {
        case 'BOOKING_INVITATION':
            // Новое приглашение в проект
            showInvitationPopup('Вас пригласили участвовать в проекте!');
            // Если модальное окно приглашений открыто, обновляем его
            const invitationsModal = document.getElementById('invitationsModal');
            if (invitationsModal && invitationsModal.classList.contains('active')) {
                loadInvitations();
            }
            break;

        case 'BOOKING_CONFIRMED':
            // Кто-то подтвердил участие
            showToast(`✅ ${notification.message}`, 'success');
            // Обновляем список моих проектов
            loadMyProjectsData();
            break;

        case 'BOOKING_REJECTED':
            // Кто-то отказался от участия
            showToast(`❌ ${notification.message}`, 'info');
            break;

        case 'PROJECT_ACTIVATED':
            // Проект активирован
            showToast(`🎉 ${notification.message}`, 'success');
            loadMyProjectsData();
            break;

        case 'PROJECT_PENDING':
            showPopupNotification(notification.message);
            break;

        default:
            console.log('Неизвестный тип уведомления:', notification.type);
    }
}

// Показать всплывающее уведомление
function showPopupNotification(message) {
    let container = document.getElementById('notification-popup-container');

    if (!container) {
        container = document.createElement('div');
        container.id = 'notification-popup-container';
        document.body.appendChild(container);
    }

    const popup = document.createElement('div');
    popup.style.cssText = `
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 5px 15px rgba(0,0,0,0.2);
        margin-bottom: 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        animation: slideInRight 0.3s ease-out;
        cursor: pointer;
        transition: transform 0.2s;
    `;

    popup.onmouseenter = () => {
        popup.style.transform = 'translateX(-5px)';
    };

    popup.onmouseleave = () => {
        popup.style.transform = 'translateX(0)';
    };

    popup.onclick = () => {
        toggleNotificationMenu();
        popup.remove();
    };

    popup.innerHTML = `
        <div style="display: flex; align-items: center;">
            <i class="fas fa-bell" style="margin-right: 10px; font-size: 18px;"></i>
            <div>
                <strong style="display: block; margin-bottom: 3px;">Новое уведомление!</strong>
                <span style="font-size: 13px; opacity: 0.9;">${escapeHtml(message)}</span>
            </div>
        </div>
        <button style="background: none; border: none; color: white; opacity: 0.7; cursor: pointer; margin-left: 10px; font-size: 16px;"
                onclick="event.stopPropagation(); this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;

    container.appendChild(popup);

    setTimeout(() => {
        if (popup.parentElement) {
            popup.style.animation = 'slideOutRight 0.3s ease-out';
            setTimeout(() => popup.remove(), 300);
        }
    }, 5000);
}

// Функция для показа toast-уведомлений
function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            z-index: 10001;
        `;
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const bgColor = type === 'success' ? '#34a853' : type === 'error' ? '#ea4335' : '#1a73e8';
    toast.style.cssText = `
        background: ${bgColor};
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        margin-top: 10px;
        display: flex;
        align-items: center;
        gap: 10px;
        animation: slideInRight 0.3s ease-out;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        font-size: 14px;
    `;

    const icon = type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle';
    toast.innerHTML = `
        <i class="fas ${icon}"></i>
        <span>${escapeHtml(message)}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Очистка интервалов при уходе со страницы
window.addEventListener('beforeunload', () => {
    if (notificationUpdateInterval) {
        clearInterval(notificationUpdateInterval);
    }
    if (invitationsUpdateInterval) {
        clearInterval(invitationsUpdateInterval);
    }
    disconnectWebSocket();
});

// Экспортируем функции для глобального использования
window.initNotifications = initNotifications;
window.showAllNotifications = showAllNotifications;
window.markAllNotificationsAsRead = markAllNotificationsAsRead;
window.toggleNotificationMenu = toggleNotificationMenu;
window.showInvitationsModal = showInvitationsModal;
window.closeInvitationsModal = closeInvitationsModal;