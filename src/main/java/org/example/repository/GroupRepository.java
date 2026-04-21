package org.example.repository;

import org.example.models.entities.Group;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface GroupRepository extends JpaRepository<Group, String> {
    boolean existsByGroupName(String groupName);
    Optional<Group> findByGroupName(String groupName);

}