package org.example.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class CreateProjectRequest {

    @NotBlank(message = "Название проекта обязательно")
    @Schema(description = "Название проекта", example = "Разработка CRM системы")
    private String projectName;

    @NotBlank(message = "Описание проекта необязательно")
    @Schema(description = "Описание проекта", example = "Разработка CRM системы")
    private String description;

    @NotBlank(message = "Отдел обязателен")
    @Schema(description = "Кафедра", example = "ЦТУТП")
    private String department;

    @NotBlank(message = "Статус обязателен")
    @Schema(description = "Статус проекта", example = "ACTIVE", allowableValues = {"RESERVED", "ACTIVE", "COMPLETED", "CANCELLED"})
    private String status;
}