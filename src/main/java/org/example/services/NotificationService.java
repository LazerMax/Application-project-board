package org.example.services;

import org.example.dto.NotificationDto;
import org.example.models.entities.Users;

import java.util.List;

public interface NotificationService {

    /**
     * Создать уведомление о новом проекте на рассмотрении
     */
    void createProjectPendingNotification(String projectName, String authorName);

    /**
     * Создать уведомление о подтверждении проекта
     */
    void createProjectApprovedNotification(String projectName, String studentUsername);

    /**
     * Создать уведомление об отклонении проекта
     */
    void createProjectRejectedNotification(String projectName, String studentUsername);

    /**
     * Создать уведомление об изменении статуса проекта
     */
    void createProjectStatusChangedNotification(String projectName, String studentUsername, String newStatus);

    /**
     * Получить все уведомления для текущего пользователя
     */
    List<NotificationDto> getNotificationsForCurrentUser(Users user);

    /**
     * Получить непрочитанные уведомления для пользователя (по объекту Users)
     */
    List<NotificationDto> getUnreadNotifications(Users user);

    /**
     * Получить непрочитанные уведомления для пользователя (по username)
     */
    List<NotificationDto> getUnreadNotifications(String username);

    /**
     * Отметить уведомление как прочитанное
     */
    void markAsRead(String notificationId);

    /**
     * Отметить все уведомления пользователя как прочитанные
     */
    void markAllAsRead(Users user);

    /**
     * Получить количество непрочитанных уведомлений
     */
    long getUnreadCount(Users user);
}