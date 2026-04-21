package org.example.repository;


import org.example.models.entities.Student;
import org.example.models.entities.Teacher;
import org.example.models.entities.Users;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public interface TeacherRepository extends JpaRepository<Teacher, Long> {

    @Modifying
    @Transactional
    @Query("DELETE FROM Teacher t WHERE t.user.username = :username")
    void deleteByUsername(@Param("username") String username);

    Teacher findByUser (Users user);
}
