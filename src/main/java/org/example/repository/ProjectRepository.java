package org.example.repository;

import org.example.models.entities.Project;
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
public interface ProjectRepository extends JpaRepository<Project, Long> {

    Optional<Project> findByProjectName(String projectName);

    boolean existsByProjectName(String projectName);

    List<Project> findByUser(Users user); // Измените с findByAuthor на findByUser

    List<Project> findByDepartment(String department);

    List<Project> findByStatus(String status);

    @Query("SELECT p FROM Project p WHERE p.user.username = :username")
    List<Project> findByAuthorUsername(@Param("username") String username);

    @Query("SELECT COUNT(s) FROM Project p JOIN p.students s WHERE p.projectName = :projectName")
    Long countStudentsByProjectName(@Param("projectName") String projectName);

    @Query("SELECT p FROM Project p JOIN p.students s WHERE s.studentName = :studentName")
    List<Project> findByStudent(@Param("studentName") String studentName);

    @Query("SELECT p FROM Project p LEFT JOIN FETCH p.user LEFT JOIN FETCH p.students WHERE p.projectName = :projectName") // Измените p.author на p.user
    Optional<Project> findByProjectNameWithDetails(@Param("projectName") String projectName);

    @Query("SELECT p FROM Project p LEFT JOIN FETCH p.user")
    List<Project> findAllWithAuthor();

    @Modifying
    @Transactional
    @Query("DELETE FROM Project s WHERE s.user.username = :username")
    void deleteByUsername(@Param("username") String username);
}