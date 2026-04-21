package org.example.repository;

import org.example.dto.ShowUserInfoDto;
import org.example.models.entities.Users;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface UserInfoRepository extends JpaRepository<Users, String> {
    @Query("""
        SELECT new org.example.dto.ShowUserInfoDto(
            u.username,    
            u.fullName,
            u.profile,
            COALESCE(s.group, 'Нет группы'),
            u.passwordExpiryDate,
            CASE WHEN u.passwordExpiryDate IS NOT NULL AND CURRENT_TIMESTAMP > u.passwordExpiryDate THEN true ELSE false END
        )
        FROM Users u
        LEFT JOIN Student s ON s.user.username = u.username
    """)
    List<ShowUserInfoDto> findAllUsersWithGroup();
}