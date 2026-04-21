package org.example.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateGroupRequest {

    @NotBlank(message = "Название группы не может быть пустым")
    @Size(min = 2, max = 50, message = "Название группы должно быть от 2 до 50 символов")
    private String groupName;

    @Size(max = 255, message = "Описание группы не должно превышать 255 символов")
    private String description;

    private boolean status = true;
}