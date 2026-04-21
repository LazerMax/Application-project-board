package org.example.services;

import org.example.dto.ChangeProjectStatusRequest;
import org.example.dto.CreateProjectRequest;
import org.example.dto.ShowProjectDto;
import org.example.models.entities.Project;
import org.example.models.entities.Users;

import java.util.List;

public interface ProjectService {

    ShowProjectDto createProject(CreateProjectRequest request, Users currentUser);

    void deleteProject(String projectName, Users currentUser);

    ShowProjectDto getProjectByName(String projectName);

    List<ShowProjectDto> getAllProjects();

    List<ShowProjectDto> getProjectsByAuthor(String username);

    List<ShowProjectDto> getProjectsByAuthorUsername(String username);

    List<ShowProjectDto> getProjectsByDepartment(String department);

    List<ShowProjectDto> getProjectsByStatus(String status);

    List<ShowProjectDto> getMyProjects(Users currentUser);

    ShowProjectDto addStudentToProject(String projectName, String studentId, Users currentUser);

    ShowProjectDto removeStudentFromProject(String projectName, String studentId, Users currentUser);

    Project getProjectEntity(String projectName);

    boolean existsByProjectName(String projectName);

    public ShowProjectDto changeProjectStatus(String projectName, ChangeProjectStatusRequest request, Users currentUser);
}