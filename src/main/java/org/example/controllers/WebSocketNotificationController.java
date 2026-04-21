package org.example.controllers;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.dto.NotificationDto;
import org.example.services.NotificationService;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.Map;

@Controller
@RequiredArgsConstructor
@Slf4j
public class WebSocketNotificationController {

    private final SimpMessagingTemplate messagingTemplate;
    private final NotificationService notificationService;

    @MessageMapping("/notifications.subscribe")
    @SendTo("/topic/admin-notifications")
    public void subscribeToNotifications(Principal principal, Map<String, String> payload) {
        log.info("Пользователь {} подписался на уведомления", principal.getName());

        // Отправляем непрочитанные уведомления при подключении
        if (principal != null) {
            notificationService.getUnreadNotifications(principal.getName())
                    .forEach(notification -> {
                        messagingTemplate.convertAndSendToUser(
                                principal.getName(),
                                "/queue/notifications",
                                notification
                        );
                    });
        }
    }

    // Метод для отправки уведомления всем админам
    public void sendNotificationToAdmins(NotificationDto notification) {
        messagingTemplate.convertAndSend("/topic/admin-notifications", notification);
    }

    // Метод для отправки уведомления конкретному пользователю
    public void sendNotificationToUser(String username, NotificationDto notification) {
        messagingTemplate.convertAndSendToUser(
                username,
                "/queue/notifications",
                notification
        );
    }
}