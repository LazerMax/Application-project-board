package org.example.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChangeProjectStatusRequest {

    @NotBlank(message = "Статус не может быть пустым")
    @Pattern(regexp = "pending|active|completed|cancelled|rejected",
            message = "Допустимые значения статуса: pending, active, completed, cancelled, rejected")
    private String status;
}