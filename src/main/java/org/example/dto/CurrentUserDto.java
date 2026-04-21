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
public class CurrentUserDto {
    private String username;
    private String fullName;
    private String profile;
    private String groupName;
    private boolean enabled;
    private LocalDateTime passwordExpiryDate;
    private boolean passwordExpired;
    private long daysUntilExpiry;
}