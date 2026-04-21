package org.example.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ShowUserInfoDto {
    private String username;
    private String fullName;
    private String profile;
    private String group;
    private LocalDateTime passwordExpiryDate;
    private boolean passwordExpired;
}