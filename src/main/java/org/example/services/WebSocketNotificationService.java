package org.example.services;

import org.example.dto.NotificationDto;

public interface WebSocketNotificationService {
    /**
     * Отправить уведомление всем администраторам
     */
    void sendNotificationToAdmins(NotificationDto notification);

    /**
     * Отправить уведомление конкретному пользователю
     */
    void sendNotificationToUser(String username, NotificationDto notification);
}