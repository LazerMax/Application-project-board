package org.example.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.persistence.Column;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.example.models.entities.Student;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ShowProjectDto {

    @Schema(description = "Название проекта", example = "Разработка CRM системы")
    private String projectName;

    @Schema(description = "Описание проекта", example = "Этот проект предназначен...")
    private String description;

    @Schema(description = "Кафедра", example = "Разработка")
    private String department;

    @Schema(description = "Статус проекта", example = "Активен")
    private String status;

    @Schema(description = "Имя автора", example = "Иван Иванов")
    private String authorName;

    @Schema(description = "Username автора", example = "i.ivanov")
    private String username;

    @Schema(description = "Профиль автора", example = "i.ivanov")
    private String profile;

    @Schema(description = "Количество студентов в проекте", example = "5")
    private Integer studentCount;

    @Schema(description = "Дата создания проекта")
    private LocalDateTime createdAt;

    @Schema(description = "Участники команды")
    private List<String> teamMembers;

}