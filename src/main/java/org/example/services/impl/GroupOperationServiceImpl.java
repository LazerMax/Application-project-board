package org.example.services.impl;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.exceptions.GroupNotFoundException;
import org.example.models.entities.Group;
import org.example.models.entities.Student;
import org.example.models.entities.Users;
import org.example.repository.GroupRepository;
import org.example.repository.StudentRepository;
import org.example.services.GroupOperationService;
import org.example.services.UserOperationService;
import org.example.services.UsersService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Map;

@Service
@Transactional
@RequiredArgsConstructor
@Slf4j
public class GroupOperationServiceImpl implements GroupOperationService {

    private final GroupRepository groupRepository;
    private final StudentRepository studentRepository;
    private final UserOperationService userOperationService;

    @Override
    public Map<String, Object> deleteGroup(String groupName) {
        log.info("Начало удаления группы: {}", groupName);

        // 1. Находим группу
        Group group = groupRepository.findByGroupName(groupName)
                .orElseThrow(() -> new GroupNotFoundException(groupName));

        log.info("Найдена группа: {}, статус: {}", group.getGroupName(), group.isStatus());

        // 2. Находим всех студентов этой группы
        List<Student> students = studentRepository.findByGroup(group);
        log.info("Найдено {} студентов в группе {}", students.size(), groupName);

        // 3. Удаляем пользователей студентов
        students.forEach(student -> {
            Users user = student.getUser();
            if (user != null) {
                log.debug("Удаление пользователя: {}", user.getUsername());
                userOperationService.deleteUser(user.getUsername());
            } else {
                log.warn("У студента {} не найден пользователь", student.getStudentName());
            }
        });

        // 4. Удаляем саму группу
        log.info("Удаление группы из базы данных: {}", groupName);
        groupRepository.delete(group);

        log.info("Группа {} успешно удалена", groupName);

        // 5. Формируем ответ
        return Map.of(
                "success", true,
                "groupName", group.getGroupName(),
                "status", group.isStatus(),
                "studentsDeleted", students.size(),
                "message", String.format("Группа '%s' успешно удалена. Удалено %d студентов",
                        group.getGroupName(), students.size()),
                "deletedAt", java.time.LocalDateTime.now().toString()
        );
    }
}