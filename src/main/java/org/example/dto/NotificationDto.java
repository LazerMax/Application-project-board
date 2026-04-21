package org.example.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationDto {
    private String id;           // Уникальный ID уведомления
    private String message;      // Текст уведомления
    private String type;         // Тип уведомления
    private boolean read;        // Прочитано или нет
    private String projectName;  // Название проекта
    private LocalDateTime createdAt; // Дата создания
    private String actionUrl;    // Ссылка для перехода
    private String data;
}