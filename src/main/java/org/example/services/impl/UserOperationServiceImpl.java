package org.example.services.impl;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.dto.ChangePasswordRequest;
import org.example.exceptions.InvalidPasswordException;
import org.example.exceptions.UserNotFoundException;
import org.example.models.entities.Project;
import org.example.models.entities.Users;
import org.example.repository.ProjectRepository;
import org.example.repository.UsersRepository;
import org.example.services.ProjectService;
import org.example.services.StudentService;
import org.example.services.UserOperationService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.example.constants.AppConstants;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;


@Service
@Transactional
@RequiredArgsConstructor
@Slf4j
public class UserOperationServiceImpl implements UserOperationService {

    private final UsersRepository usersRepository;
    private final PasswordEncoder passwordEncoder;
    private final ProjectService projectService;
    private final ProjectRepository projectRepository;
    private final StudentService studentService;

    @Override
    public Map<String, Object> deleteUser(String username) {
        log.info("Начало удаления пользователя: {}", username);

        Users user = usersRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException(username));

        List<Project> projects = projectRepository.findByUser(user);

        if ("student".equals(user.getProfile())) {
            studentService.deleteStudent(user);
        }

        if (!projects.isEmpty()) {
            projects.forEach(project -> {
                projectService.deleteProject(project.getProjectName(), user);
            });
        }

        usersRepository.delete(user);

        return Map.of(
                "success", true,
                "username", user.getUsername(),
                "projectsDeleted", projects.size(),
                "message", String.format("Пользователь '%s' успешно удален. Удалено %d проектов",
                        user.getUsername(), projects.size()),
                "deletedAt", LocalDateTime.now().toString()
        );
    }

    @Override
    public Map<String, Object> changePassword(String username, ChangePasswordRequest request) {
        log.info("Смена пароля для пользователя: {}", username);

        Users user = usersRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException(username));

        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new InvalidPasswordException("Неверный текущий пароль");
        }

        if (passwordEncoder.matches(request.getNewPassword(), user.getPassword())) {
            throw new InvalidPasswordException("Новый пароль должен отличаться от текущего пароля");
        }

        validatePasswordStrength(request.getNewPassword());

        user.setPassword(passwordEncoder.encode(request.getNewPassword()));

        user.setPasswordExpiryDate(LocalDateTime.now().plusDays(AppConstants.PASSWORD_VALIDITY_DAYS));

        usersRepository.save(user);

        log.info("Пароль успешно изменен для пользователя: {}", username);

        return Map.of(
                "success", true,
                "username", username,
                "message", "Пароль успешно изменен",
                "changedAt", LocalDateTime.now().toString()
        );
    }
    private void validatePasswordStrength(String password) {
        if (password.length() < 8) {
            throw new InvalidPasswordException("Пароль должен содержать минимум 8 символов");
        }

        boolean hasLetter = password.matches(".*[a-zA-Z].*");
        boolean hasDigit = password.matches(".*\\d.*");

        if (!hasLetter || !hasDigit) {
            throw new InvalidPasswordException("Пароль должен содержать буквы и цифры");
        }
    }
}