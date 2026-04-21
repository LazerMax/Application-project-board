package org.example.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Стандартный формат ошибки API")
public class AppErrorResponse {

    @Schema(description = "Временная метка ошибки", example = "2024-12-12T14:40:00Z")
    @Builder.Default
    private LocalDateTime timestamp = LocalDateTime.now();

    @Schema(description = "HTTP статус код", example = "409")
    private int status;

    @Schema(description = "Тип ошибки", example = "Conflict")
    private String error;

    @Schema(description = "Сообщение об ошибке", example = "Username already exists!")
    private String message;

    @Schema(description = "Путь запроса", example = "/api/user/add")
    private String path;
}