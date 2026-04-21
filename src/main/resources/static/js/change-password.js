// change-password.js
const apiBase = '/api';

// Проверка силы пароля
function checkPasswordStrength(password) {
    const bars = document.querySelectorAll('.strength-bar');
    const strengthText = document.querySelector('.strength-text');

    if (!password) {
        bars.forEach(bar => bar.className = 'strength-bar');
        strengthText.textContent = 'Сложность пароля';
        return;
    }

    let strength = 0;
    if (password.length >= 8) strength++;
    if (password.length >= 10) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) strength++;

    strength = Math.min(Math.floor(strength / 2), 3);

    bars.forEach((bar, index) => {
        bar.className = 'strength-bar';
        if (index < strength) {
            if (strength === 1) bar.classList.add('weak');
            else if (strength === 2) bar.classList.add('medium');
            else if (strength === 3) bar.classList.add('strong');
        }
    });

    const strengthNames = ['', 'Слабый', 'Средний', 'Сильный'];
    strengthText.textContent = strengthNames[strength] || 'Сложность пароля';
}

// Показать ошибку
function showError(elementId, message) {
    const errorEl = document.getElementById(elementId);
    errorEl.textContent = message;
    errorEl.classList.add('show');
}

// Скрыть ошибку
function hideError(elementId) {
    const errorEl = document.getElementById(elementId);
    errorEl.classList.remove('show');
}

// Показать предупреждение
function showWarning(message) {
    const warningAlert = document.getElementById('warningAlert');
    const warningMessage = document.getElementById('warningMessage');
    if (warningAlert && warningMessage) {
        warningMessage.textContent = message;
        warningAlert.style.display = 'flex';
        setTimeout(() => {
            warningAlert.style.display = 'none';
        }, 5000);
    }
}

// Валидация формы
function validateForm(currentPassword, newPassword, confirmPassword) {
    let isValid = true;

    // Очистка ошибок
    hideError('currentPasswordError');
    hideError('newPasswordError');
    hideError('confirmPasswordError');
    hideError('formError');

    if (!currentPassword) {
        showError('currentPasswordError', 'Введите текущий пароль');
        isValid = false;
    }

    if (!newPassword) {
        showError('newPasswordError', 'Введите новый пароль');
        isValid = false;
    } else if (newPassword.length < 8) {
        showError('newPasswordError', 'Пароль должен содержать минимум 8 символов');
        isValid = false;
    } else if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
        showError('newPasswordError', 'Пароль должен содержать буквы и цифры');
        isValid = false;
    }

    if (!confirmPassword) {
        showError('confirmPasswordError', 'Подтвердите новый пароль');
        isValid = false;
    } else if (newPassword !== confirmPassword) {
        showError('confirmPasswordError', 'Пароли не совпадают');
        isValid = false;
    }

    return isValid;
}

// API запрос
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
        const response = await fetch(apiBase + url, finalOptions);

        if (response.status === 401 || response.status === 403) {
            throw new Error('unauthorized');
        }

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `HTTP ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.error('API call failed:', error);
        throw error;
    }
}

// Смена пароля
async function changePassword(currentPassword, newPassword) {
    const submitBtn = document.getElementById('submitBtn');
    const originalText = submitBtn.innerHTML;

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="loading"></span> Изменение...';

    try {
        const response = await apiFetch('/user/change-password', {
            method: 'POST',
            body: JSON.stringify({
                currentPassword: currentPassword,
                newPassword: newPassword
            })
        });

        const successEl = document.getElementById('formSuccess');
        successEl.textContent = '✓ Пароль успешно изменен!';
        successEl.classList.add('show');

        // Показываем кнопку выхода
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.style.display = 'block';
            logoutBtn.onclick = () => {
                window.location.href = '/logout';
            };
        }

        // Очищаем форму
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';

        // Через 3 секунды перенаправляем на главную
        setTimeout(() => {
            window.location.href = '/';
        }, 3000);

    } catch (error) {
        let errorMessage = 'Ошибка при смене пароля';

        if (error.message === 'unauthorized') {
            errorMessage = 'Сессия истекла. Пожалуйста, войдите заново.';
            setTimeout(() => {
                window.location.href = '/login';
            }, 2000);
        } else if (error.message.includes('Неверный текущий пароль')) {
            errorMessage = 'Неверный текущий пароль';
            showError('currentPasswordError', errorMessage);
        } else {
            errorMessage = error.message;
        }

        const errorEl = document.getElementById('formError');
        if (errorEl) {
            errorEl.textContent = errorMessage;
            errorEl.classList.add('show');

            setTimeout(() => {
                errorEl.classList.remove('show');
            }, 5000);
        }
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// Инициализация обработчиков
function initEventListeners() {
    // Обработчик отправки формы
    const form = document.getElementById('changePasswordForm');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const currentPassword = document.getElementById('currentPassword').value;
            const newPassword = document.getElementById('newPassword').value;
            const confirmPassword = document.getElementById('confirmPassword').value;

            if (validateForm(currentPassword, newPassword, confirmPassword)) {
                await changePassword(currentPassword, newPassword);
            }
        });
    }

    // Проверка силы пароля при вводе
    const newPasswordInput = document.getElementById('newPassword');
    if (newPasswordInput) {
        newPasswordInput.addEventListener('input', (e) => {
            checkPasswordStrength(e.target.value);
        });
    }

    // Проверка подтверждения пароля
    const confirmPasswordInput = document.getElementById('confirmPassword');
    if (confirmPasswordInput) {
        confirmPasswordInput.addEventListener('input', () => {
            const newPassword = document.getElementById('newPassword').value;
            const confirmPassword = confirmPasswordInput.value;

            if (confirmPassword && newPassword !== confirmPassword) {
                showError('confirmPasswordError', 'Пароли не совпадают');
            } else {
                hideError('confirmPasswordError');
            }
        });
    }
}

// Инициализация страницы
function initPage() {
    checkPasswordStrength('');
    initEventListeners();

    // Если страница открыта из-за истечения пароля, показываем предупреждение
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('expired') === 'true') {
        showWarning('Срок действия вашего пароля истек. Пожалуйста, установите новый пароль для продолжения работы.');
    }
}

// Запуск после загрузки DOM
document.addEventListener('DOMContentLoaded', initPage);