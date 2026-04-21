package org.example.repository;

import org.example.models.entities.Group;
import org.example.models.entities.Student;
import org.example.models.entities.Users;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Repository
public interface StudentRepository extends JpaRepository<Student, String> {

    @Modifying
    @Transactional
    @Query("DELETE FROM Student s WHERE s.user.username = :username")
    void deleteByUsername(@Param("username") String username);

    List<Student> findByGroup (Group group);

    Student findByUser (Users user);
}