package org.example.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Schema(description = "Данные нового пользователя")
@NoArgsConstructor
@AllArgsConstructor
public class UserRequest {

    @NotBlank(message = "Имя пользователя обязательно")
    @Size(min = 3, max = 50, message = "Имя пользователя должно быть от 3 до 50 символов")
    @Schema(
            description = "Уникальное имя пользователя (логин)",
            example = "john_doe",
            requiredMode = Schema.RequiredMode.REQUIRED
    )
    private String username;

    @NotBlank(message = "Пароль обязателен")
    @Size(min = 6, message = "Пароль должен содержать минимум 6 символов")
    @Schema(
            description = "Пароль пользователя",
            example = "securePassword123",
            requiredMode = Schema.RequiredMode.REQUIRED
    )
    private String password;

    @NotBlank(message = "Профиль обязателен")
    @Pattern(regexp = "admin|student|teacher", message = "Профиль должен быть одним из: admin, student, teacher")
    @Schema(
            description = "Роль/профиль пользователя",
            example = "admin",
            allowableValues = {"admin", "student", "teacher"},
            requiredMode = Schema.RequiredMode.REQUIRED
    )
    private String profile;

    @NotBlank(message = "Полное имя обязательно")
    @Size(max = 100, message = "Полное имя не должно превышать 100 символов")
    @Schema(
            description = "Полное имя пользователя",
            example = "John Doe",
            requiredMode = Schema.RequiredMode.REQUIRED
    )

    private String fullName;

    @NotBlank(message = "Группа обязательна для студента")
    @Size(max = 100, message = "Группа не должна превышать 100 символов")
    @Schema(
            description = "Группа обязательна для студента",
            example = "УВП-1"
    )

    private String groupName;
}