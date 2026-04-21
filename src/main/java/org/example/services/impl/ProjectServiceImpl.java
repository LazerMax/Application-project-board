package org.example.services.impl;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.dto.ChangeProjectStatusRequest;
import org.example.dto.CreateProjectRequest;
import org.example.dto.ShowProjectDto;
import org.example.dto.ShowUserInfoDto;
import org.example.exceptions.ProjectNameAlreadyExistException;
import org.example.exceptions.ProjectNotFoundException;
import org.example.exceptions.UsernameAlreadyExistException;
import org.example.exceptions.ValidationException;
import org.example.models.entities.Project;
import org.example.models.entities.Student;
import org.example.models.entities.Users;
import org.example.models.enums.ProjectStatus;
import org.example.repository.ProjectRepository;
import org.example.repository.StudentRepository;
import org.example.services.NotificationService;
import org.example.services.ProjectService;
import org.hibernate.grammars.hql.HqlParser;
import org.hibernate.type.descriptor.java.LocalDateJavaType;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
@Slf4j
public class ProjectServiceImpl implements ProjectService {

    private final ProjectRepository projectRepository;
    private final StudentRepository studentRepository;
    private final NotificationService notificationService;

    @Override
    @Transactional
    public ShowProjectDto createProject(CreateProjectRequest request, Users currentUser) {
        log.info("=== НАЧАЛО СОЗДАНИЯ ПРОЕКТА ===");
        log.info("Создание нового проекта '{}' пользователем {}", request.getProjectName(), currentUser.getUsername());
        log.info("Профиль пользователя из БД: '{}'", currentUser.getProfile());
        log.info("Проверка: 'admin'.equals('{}') = {}", currentUser.getProfile(), "admin".equals(currentUser.getProfile()));

        // Проверяем уникальность названия проекта
        if (existsByProjectName(request.getProjectName())) {
            throw new ProjectNameAlreadyExistException(request.getProjectName());
        }

        // Создаем проект с текущим пользователем как автором
        Project project = new Project();
        project.setProjectName(request.getProjectName());
        project.setDepartment(request.getDepartment());
        project.setDescription(request.getDescription());
        project.setUser(currentUser);

        String status = "admin".equals(currentUser.getProfile()) ? "active" : "pending";
        log.info("Устанавливаем статус: {}", status);

        project.setStatus(status);

        Project savedProject = projectRepository.save(project);

        if (!"admin".equals(currentUser.getProfile())) {
            notificationService.createProjectPendingNotification(
                    savedProject.getProjectName(),
                    currentUser.getFullName()
            );
            log.info("Уведомление администраторам отправлено для проекта {}", savedProject.getProjectName());
        }

        log.info("=== ПРОЕКТ СОХРАНЕН ===");
        log.info("ID проекта: {}", savedProject.getId());
        log.info("Название: {}", savedProject.getProjectName());
        log.info("Статус в БД: {}", savedProject.getStatus());
        log.info("Автор: {}", savedProject.getUser().getUsername());
        log.info("Профиль автора: {}", savedProject.getUser().getProfile());

        ShowProjectDto dto = convertToDto(savedProject);
        return dto;
    }
    @Override
    @Transactional
    public void deleteProject(String projectName, Users currentUser) {
        log.info("Удаление проекта '{}' пользователем {}", projectName, currentUser.getUsername());

        Project project = projectRepository.findByProjectName(projectName)
                .orElseThrow(() -> new ProjectNotFoundException("Проект '" + projectName + "' не найден"));


        // Удаляем связи со студентами
        if (project.getStudents() != null && !project.getStudents().isEmpty()) {
            project.getStudents().forEach(student -> {
                student.setProject(null);
                studentRepository.save(student);
            });
        }

        projectRepository.delete(project);
        log.info("Проект '{}' удален пользователем {}", projectName, currentUser.getUsername());
    }

    @Override
    @Transactional(readOnly = true)
    public ShowProjectDto getProjectByName(String projectName) {
        Project project = projectRepository.findByProjectNameWithDetails(projectName)
                .orElseThrow(() -> new ProjectNotFoundException("Проект '" + projectName + "' не найден"));
        return convertToDto(project);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ShowProjectDto> getAllProjects() {
        List<Project> projects = projectRepository.findAllWithAuthor();
        return projects.stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ShowProjectDto> getProjectsByAuthor(String username) {
        return projectRepository.findAll().stream()
                .filter(p -> p.getUser() != null && p.getUser().getUsername().equals(username))
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ShowProjectDto> getProjectsByAuthorUsername(String username) {
        return projectRepository.findByAuthorUsername(username).stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ShowProjectDto> getProjectsByDepartment(String department) {
        return projectRepository.findByDepartment(department).stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ShowProjectDto> getProjectsByStatus(String status) {
        return projectRepository.findByStatus(status).stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ShowProjectDto> getMyProjects(Users currentUser) {
        return projectRepository.findByStudent(currentUser.getStudent().getStudentName()).stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public ShowProjectDto addStudentToProject(String projectName, String studentId, Users currentUser) {
        Project project = projectRepository.findByProjectNameWithDetails(projectName)
                .orElseThrow(() -> new ProjectNotFoundException("Проект '" + projectName + "' не найден"));

        // Проверяем права пользователя на управление проектом
        validateUserCanManageProject(project, currentUser);

        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Студент с ID " + studentId + " не найден"
                ));

        // Проверяем, что студент еще не состоит в другом проекте
        if (student.getProject() != null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Студент уже состоит в проекте '" + student.getProject().getProjectName() + "'"
            );
        }

        student.setProject(project);
        studentRepository.save(student);

        log.info("Студент {} добавлен в проект {} пользователем {}",
                student.getStudentName(), project.getProjectName(), currentUser.getUsername());

        return convertToDto(projectRepository.findByProjectNameWithDetails(projectName).orElse(project));
    }

    @Override
    @Transactional
    public ShowProjectDto removeStudentFromProject(String projectName, String studentId, Users currentUser) {
        Project project = projectRepository.findByProjectNameWithDetails(projectName)
                .orElseThrow(() -> new ProjectNotFoundException("Проект '" + projectName + "' не найден"));

        // Проверяем права пользователя на управление проектом
        validateUserCanManageProject(project, currentUser);

        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Студент с ID " + studentId + " не найден"
                ));

        if (student.getProject() == null || !student.getProject().getId().equals(project.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Студент не состоит в этом проекте"
            );
        }

        student.setProject(null);
        studentRepository.save(student);

        log.info("Студент {} удален из проекта {} пользователем {}",
                student.getStudentName(), project.getProjectName(), currentUser.getUsername());

        return convertToDto(projectRepository.findByProjectNameWithDetails(projectName).orElse(project));
    }

    @Override
    @Transactional(readOnly = true)
    public Project getProjectEntity(String projectName) {
        return projectRepository.findByProjectName(projectName)
                .orElseThrow(() -> new ProjectNotFoundException("Проект '" + projectName + "' не найден"));
    }

    @Override
    public boolean existsByProjectName(String projectName) {
        return projectRepository.existsByProjectName(projectName);
    }


    private void validateUserCanManageProject(Project project, Users user) {
        // Проверяем, что пользователь может управлять проектом
        // (автор, преподаватель в том же отделе, администратор)
        if (!project.getUser().getUsername().equals(user.getUsername()) &&
                !"ADMIN".equals(user.getProfile()) &&
                !("TEACHER".equals(user.getProfile()) && project.getDepartment().equals(user.getGroupName()))) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Недостаточно прав для управления проектом"
            );
        }
    }

    private ShowProjectDto convertToDto(Project project) {
        ShowProjectDto dto = new ShowProjectDto();
        dto.setProjectName(project.getProjectName());
        dto.setDescription(project.getDescription());
        dto.setDepartment(project.getDepartment());
        dto.setStatus(project.getStatus());
        dto.setAuthorName(project.getUser().getFullName());
        dto.setUsername(project.getUser().getUsername());
        dto.setProfile(project.getUser().getProfile());


        dto.setStudentCount(project.getStudents() != null ? project.getStudents().size() : 0);


        if(project.getStudents() != null){
            dto.setTeamMembers(project.getStudents().stream().map(Student::getStudentName).collect(Collectors.toList()));
        }

        LocalDateTime now = LocalDateTime.now();
        dto.setCreatedAt(now);
        return dto;
    }

    public ShowProjectDto changeProjectStatus(String projectName, ChangeProjectStatusRequest request, Users currentUser) {
        Project project = projectRepository.findByProjectName(projectName)
                .orElseThrow(() -> new ProjectNotFoundException("Проект '" + projectName + "' не найден"));

        // Обновление статуса
        project.setStatus(request.getStatus());
        project = projectRepository.save(project);

        return convertToDto(project);
    }
}