package org.example.repository;

import org.example.models.entities.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, String> {

    /**
     * Найти все уведомления пользователя по username, отсортированные по дате создания (сначала новые)
     */
    List<Notification> findByUsernameOrderByCreatedAtDesc(String username);

    /**
     * Найти все непрочитанные уведомления пользователя по username
     */
    List<Notification> findByUsernameAndReadFalseOrderByCreatedAtDesc(String username);

    /**
     * Отметить все уведомления пользователя как прочитанные
     */
    @Modifying
    @Transactional
    @Query("UPDATE Notification n SET n.read = true WHERE n.username = :username")
    void markAllAsReadByUsername(@Param("username") String username);

    /**
     * Посчитать количество непрочитанных уведомлений пользователя
     */
    @Query("SELECT COUNT(n) FROM Notification n WHERE n.username = :username AND n.read = false")
    long countByUsernameAndReadFalse(@Param("username") String username);
}