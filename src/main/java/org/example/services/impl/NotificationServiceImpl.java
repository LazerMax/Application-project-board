package org.example.services.impl;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.dto.NotificationDto;
import org.example.models.entities.Notification;
import org.example.models.entities.Users;
import org.example.repository.NotificationRepository;
import org.example.repository.UsersRepository;
import org.example.services.NotificationService;
import org.example.services.WebSocketNotificationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
@Slf4j
public class NotificationServiceImpl implements NotificationService {

    private final NotificationRepository notificationRepository;
    private final UsersRepository usersRepository;
    private final ObjectMapper objectMapper;
    private final WebSocketNotificationService webSocketNotificationService;

    @Override
    public void createProjectPendingNotification(String projectName, String authorName) {
        log.info("Создание уведомления о новом проекте на рассмотрении: {}", projectName);

        // Находим всех администраторов
        List<Users> admins = usersRepository.findAll().stream()
                .filter(user -> "admin".equals(user.getProfile()))
                .collect(Collectors.toList());

        if (admins.isEmpty()) {
            log.warn("Не найдено администраторов для отправки уведомления");
            return;
        }

        String message = String.format("Новый проект '%s' от пользователя %s ожидает подтверждения",
                projectName, authorName);

        // ИСПРАВЛЕНИЕ: Создаем отдельное уведомление для каждого администратора с уникальным ID
        for (Users admin : admins) {
            try {
                // Генерируем уникальный ID для каждого уведомления
                String notificationId = UUID.randomUUID().toString();

                // Сохраняем в БД
                Notification notification = new Notification();
                notification.setId(notificationId); // Уникальный ID для каждого
                notification.setMessage(message);
                notification.setType("PROJECT_PENDING");
                notification.setRead(false);
                notification.setUsername(admin.getUsername());
                notification.setProjectName(projectName);
                notification.setCreatedAt(LocalDateTime.now());
                notification.setActionUrl("/admin#projects");

                notificationRepository.save(notification);
                log.info("Уведомление {} сохранено для администратора: {}", notificationId, admin.getUsername());

                // Создаем DTO для WebSocket с тем же уникальным ID
                NotificationDto notificationDto = NotificationDto.builder()
                        .id(notificationId) // Используем тот же ID
                        .message(message)
                        .type("PROJECT_PENDING")
                        .read(false)
                        .projectName(projectName)
                        .createdAt(LocalDateTime.now())
                        .actionUrl("/admin#projects")
                        .build();

                // Отправляем через WebSocket каждому администратору отдельно
                webSocketNotificationService.sendNotificationToUser(admin.getUsername(), notificationDto);

            } catch (Exception e) {
                log.error("Ошибка при создании уведомления для администратора {}: {}",
                        admin.getUsername(), e.getMessage());
            }
        }

        log.info("Уведомления отправлены {} администраторам", admins.size());
    }

    @Override
    public void createProjectApprovedNotification(String projectName, String username) {
        log.info("Создание уведомления о подтверждении проекта: {} для студента: {}", projectName, username);

        String message = String.format("✅ Ваш проект '%s' подтвержден администратором!", projectName);

        String notificationId = UUID.randomUUID().toString();

        Notification notification = new Notification();
        notification.setId(notificationId);
        notification.setMessage(message);
        notification.setType("PROJECT_APPROVED");
        notification.setRead(false);
        notification.setUsername(username);
        notification.setProjectName(projectName);
        notification.setCreatedAt(LocalDateTime.now());
        notification.setActionUrl("/student#my-projects");

        notificationRepository.save(notification);
        log.info("Уведомление {} о подтверждении сохранено для студента: {}", notificationId, username);

        NotificationDto notificationDto = convertToDto(notification);
        webSocketNotificationService.sendNotificationToUser(username, notificationDto);
    }

    @Override
    public void createProjectRejectedNotification(String projectName, String username) {
        log.info("Создание уведомления об отклонении проекта: {} для студента: {}", projectName, username);

        String message = String.format("❌ Ваш проект '%s' отклонен администратором", projectName);

        String notificationId = UUID.randomUUID().toString();

        Notification notification = new Notification();
        notification.setId(notificationId);
        notification.setMessage(message);
        notification.setType("PROJECT_REJECTED");
        notification.setRead(false);
        notification.setUsername(username);
        notification.setProjectName(projectName);
        notification.setCreatedAt(LocalDateTime.now());
        notification.setActionUrl("/student#my-projects");

        notificationRepository.save(notification);
        log.info("Уведомление {} об отклонении сохранено для студента: {}", notificationId, username);

        NotificationDto notificationDto = convertToDto(notification);
        webSocketNotificationService.sendNotificationToUser(username, notificationDto);
    }

    @Override
    public void createProjectStatusChangedNotification(String projectName, String username, String newStatus) {
        log.info("Создание уведомления об изменении статуса проекта: {} для студента: {}", projectName, username);

        String statusText;
        switch (newStatus.toLowerCase()) {
            case "completed":
                statusText = "завершен";
                break;
            case "cancelled":
                statusText = "отменен";
                break;
            default:
                statusText = newStatus;
        }

        String message = String.format("🔄 Статус вашего проекта '%s' изменен на '%s'",
                projectName, statusText);

        String notificationId = UUID.randomUUID().toString();

        Notification notification = new Notification();
        notification.setId(notificationId);
        notification.setMessage(message);
        notification.setType("PROJECT_STATUS_CHANGED");
        notification.setRead(false);
        notification.setUsername(username);
        notification.setProjectName(projectName);
        notification.setCreatedAt(LocalDateTime.now());
        notification.setActionUrl("/student#my-projects");

        notificationRepository.save(notification);
        log.info("Уведомление {} об изменении статуса сохранено для студента: {}", notificationId, username);

        NotificationDto notificationDto = convertToDto(notification);
        webSocketNotificationService.sendNotificationToUser(username, notificationDto);
    }

    @Override
    public List<NotificationDto> getNotificationsForCurrentUser(Users user) {
        log.info("Получение всех уведомлений для пользователя: {}", user.getUsername());

        return notificationRepository.findByUsernameOrderByCreatedAtDesc(user.getUsername())
                .stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    @Override
    public List<NotificationDto> getUnreadNotifications(Users user) {
        log.info("Получение непрочитанных уведомлений для пользователя: {}", user.getUsername());

        return notificationRepository.findByUsernameAndReadFalseOrderByCreatedAtDesc(user.getUsername())
                .stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    @Override
    public List<NotificationDto> getUnreadNotifications(String username) {
        log.info("Получение непрочитанных уведомлений для username: {}", username);

        return notificationRepository.findByUsernameAndReadFalseOrderByCreatedAtDesc(username)
                .stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    @Override
    public void markAsRead(String notificationId) {
        log.info("Отметка уведомления {} как прочитанного", notificationId);

        notificationRepository.findById(notificationId).ifPresent(notification -> {
            notification.setRead(true);
            notificationRepository.save(notification);
        });
    }

    @Override
    public void markAllAsRead(Users user) {
        log.info("Отметка всех уведомлений как прочитанных для пользователя: {}", user.getUsername());

        notificationRepository.markAllAsReadByUsername(user.getUsername());
    }

    @Override
    public long getUnreadCount(Users user) {
        long count = notificationRepository.countByUsernameAndReadFalse(user.getUsername());
        log.info("Количество непрочитанных уведомлений для {}: {}", user.getUsername(), count);
        return count;
    }

    /**
     * Конвертация Notification в NotificationDto
     */
    private NotificationDto convertToDto(Notification notification) {
        return NotificationDto.builder()
                .id(notification.getId())
                .message(notification.getMessage())
                .type(notification.getType())
                .read(notification.isRead())
                .projectName(notification.getProjectName())
                .createdAt(notification.getCreatedAt())
                .actionUrl(notification.getActionUrl())
                .build();
    }
}