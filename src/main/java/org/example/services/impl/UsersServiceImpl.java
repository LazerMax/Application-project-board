package org.example.services.impl;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.dto.UserRequest;
import org.example.exceptions.GroupNotFoundException;
import org.example.exceptions.UserNotFoundException;
import org.example.exceptions.ValidationException;
import org.example.exceptions.UsernameAlreadyExistException;
import org.example.models.entities.*;
import org.example.repository.UsersRepository;
import org.example.services.GroupService;
import org.example.services.UsersService;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.example.constants.AppConstants;
import java.time.LocalDateTime;
import java.util.Map;

@Service
@Transactional
@RequiredArgsConstructor
@Slf4j
public class UsersServiceImpl implements UsersService {
    private final UsersRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final GroupService groupService;

    @Override
    public Map<String, Object> addUser(Users user) {
        log.info("Регистрирую пользователя: {}", user.getUsername());

        validateUsernameUniqueness(user.getUsername());
        validateUserForProfile(user);

        user.setPassword(passwordEncoder.encode(user.getPassword()));

        user.setPasswordExpiryDate(LocalDateTime.now().plusDays(AppConstants.PASSWORD_VALIDITY_DAYS));

        setupUserRelations(user);
        userRepository.save(user);

        return Map.of(
                "success", true,
                "username", user.getUsername(),
                "message", String.format("Пользователь '%s' успешно создан.", user.getUsername()),
                "deletedAt", java.time.LocalDateTime.now().toString()
        );
    }

    // Добавить метод для проверки срока годности пароля
    public boolean isPasswordExpired(Users user) {
        if (user.getPasswordExpiryDate() == null) {
            return false;
        }
        return LocalDateTime.now().isAfter(user.getPasswordExpiryDate());
    }

    private void validateUsernameUniqueness(String username) {
        boolean res = userRepository.existsByUsername(username);
        if (res) {
            throw new UsernameAlreadyExistException(username);
        }
    }

    private void validateUserForProfile(Users user) {
        switch (user.getProfile()) {
            case "student":
                validateStudent(user);
                break;
            case "admin":
                validateAdmin(user);
                break;
            case "teacher":
                validateTeacher(user);
                break;
            default:
                throw new ValidationException("Неизвестный профиль: " + user.getProfile());
        }
    }

    private void validateStudent(Users user) {
        // 1. Группа обязательна
        if (user.getGroupName() == null || user.getGroupName().isBlank()) {
            throw new ValidationException("Студент должен быть привязан к группе");
        }

        // 2. Группа должна существовать в БД
        if (!groupService.existsGroupByName(user.getGroupName())) {
            throw new GroupNotFoundException(user.getGroupName());
        }
    }

    @Override
    public Users getCurrentUser(Authentication authentication) {
        if (authentication != null && authentication.isAuthenticated() &&
                authentication.getPrincipal() instanceof org.springframework.security.core.userdetails.UserDetails) {

            org.springframework.security.core.userdetails.UserDetails userDetails =
                    (org.springframework.security.core.userdetails.UserDetails) authentication.getPrincipal();

            return userRepository.findByUsername(userDetails.getUsername())
                    .orElseThrow(() -> new UserNotFoundException(userDetails.getUsername()));
        }
        return null;
    }

    private void validateAdmin(Users user) {
        //Здесь фиксируются исключения для администратора
    }

    private void validateTeacher(Users user) {
        // Здесь фиксируются исключения для преподавателя
    }

    private void setupUserRelations(Users user) {
        switch (user.getProfile()) {
            case "student":
                Student student = new Student();
                student.setUser(user);
                student.setGroup(groupService.getGroupByName(user.getGroupName()));
                user.setStudent(student);
                break;

            case "admin":
                Admin admin = new Admin();
                admin.setUser(user);
                user.setAdmin(admin);
                break;

            case "teacher":
                Teacher teacher = new Teacher();
                teacher.setUser(user);
                user.setTeacher(teacher);
                break;
        }
    }

    public Users convertToEntity(UserRequest userRequest) {
        log.debug("Конвертирую UserRequest в сущность Users");

        Users user = new Users();

        user.setUsername(userRequest.getUsername().trim());
        user.setFullName(userRequest.getFullName().trim());
        user.setPassword(userRequest.getPassword());
        user.setProfile(userRequest.getProfile().toLowerCase());
        user.setGroupName(userRequest.getGroupName());

        log.debug("Создана сущность Users: username={}, profile={}",
                user.getUsername(), user.getProfile());

        return user;
    }
    @Override
    public Users findByUsername(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new UserNotFoundException(username));
    }
}
