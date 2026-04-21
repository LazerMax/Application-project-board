package org.example.controllers;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.dto.NotificationDto;
import org.example.models.entities.Users;
import org.example.services.NotificationService;
import org.example.services.UsersService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Tag(name = "Уведомления", description = "API для управления уведомлениями")
@SecurityRequirement(name = "bearerAuth")
@Slf4j
public class NotificationController {

    private final NotificationService notificationService;
    private final UsersService usersService;

    private Users getCurrentUser(Authentication authentication) {
        if (authentication != null && authentication.isAuthenticated() &&
                authentication.getPrincipal() instanceof org.springframework.security.core.userdetails.UserDetails) {

            org.springframework.security.core.userdetails.UserDetails userDetails =
                    (org.springframework.security.core.userdetails.UserDetails) authentication.getPrincipal();

            return usersService.findByUsername(userDetails.getUsername());
        }
        return null;
    }

    @GetMapping
    @Operation(summary = "Получить все уведомления текущего пользователя")
    public ResponseEntity<List<NotificationDto>> getNotifications(Authentication authentication) {
        Users currentUser = getCurrentUser(authentication);
        if (currentUser == null) {
            return ResponseEntity.status(401).build();
        }

        List<NotificationDto> notifications = notificationService.getNotificationsForCurrentUser(currentUser);
        return ResponseEntity.ok(notifications);
    }

    @GetMapping("/unread")
    @Operation(summary = "Получить непрочитанные уведомления")
    public ResponseEntity<List<NotificationDto>> getUnreadNotifications(Authentication authentication) {
        Users currentUser = getCurrentUser(authentication);
        if (currentUser == null) {
            return ResponseEntity.status(401).build();
        }

        List<NotificationDto> notifications = notificationService.getUnreadNotifications(currentUser);
        return ResponseEntity.ok(notifications);
    }

    @GetMapping("/count")
    @Operation(summary = "Получить количество непрочитанных уведомлений")
    public ResponseEntity<Map<String, Long>> getUnreadCount(Authentication authentication) {
        Users currentUser = getCurrentUser(authentication);
        if (currentUser == null) {
            return ResponseEntity.status(401).build();
        }

        long count = notificationService.getUnreadCount(currentUser);
        return ResponseEntity.ok(Map.of("count", count));
    }

    @PutMapping("/{notificationId}/read")
    @Operation(summary = "Отметить уведомление как прочитанное")
    public ResponseEntity<Void> markAsRead(@PathVariable String notificationId) {
        notificationService.markAsRead(notificationId);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/read-all")
    @Operation(summary = "Отметить все уведомления как прочитанные")
    public ResponseEntity<Void> markAllAsRead(Authentication authentication) {
        Users currentUser = getCurrentUser(authentication);
        if (currentUser == null) {
            return ResponseEntity.status(401).build();
        }

        notificationService.markAllAsRead(currentUser);
        return ResponseEntity.ok().build();
    }
}