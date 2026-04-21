package org.example.services.impl;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.dto.NotificationDto;
import org.example.services.WebSocketNotificationService;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class WebSocketNotificationServiceImpl implements WebSocketNotificationService {

    private final SimpMessagingTemplate messagingTemplate;

    @Override
    public void sendNotificationToAdmins(NotificationDto notification) {
        log.info("Отправка уведомления {} всем администраторам", notification.getId());
        messagingTemplate.convertAndSend("/topic/admin-notifications", notification);
    }

    @Override
    public void sendNotificationToUser(String username, NotificationDto notification) {
        log.info("Отправка уведомления {} пользователю {}", notification.getId(), username);
        messagingTemplate.convertAndSendToUser(username, "/queue/notifications", notification);
    }
}