package org.example.services.impl;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.dto.*;
import org.example.models.entities.*;
import org.example.repository.*;
import org.example.services.BookingService;
import org.example.services.WebSocketNotificationService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
@Slf4j
public class BookingServiceImpl implements BookingService {

    private final ProjectRepository projectRepository;
    private final StudentRepository studentRepository;
    private final UsersRepository usersRepository;
    private final NotificationRepository notificationRepository;
    private final GroupRepository groupRepository;
    private final ObjectMapper objectMapper;
    private final WebSocketNotificationService webSocketNotificationService;

    @Override
    public BookingResponse bookProject(BookProjectRequest request, Users currentUser) {
        log.info("=== НАЧАЛО БРОНИРОВАНИЯ ===");
        log.info("Проект: {}, Пользователь: {}", request.getProjectName(), currentUser.getUsername());

        // 1. Получаем проект
        Project project = projectRepository.findByProjectName(request.getProjectName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Проект '" + request.getProjectName() + "' не найден"
                ));

        // 2. Проверяем статус проекта (можно бронировать только активные)
        if (!"active".equals(project.getStatus()) && !"available".equals(project.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Проект недоступен для бронирования (текущий статус: " + project.getStatus() + ")"
            );
        }

        // 3. Получаем текущего студента
        Student currentStudent = studentRepository.findByUser(currentUser);
        if (currentStudent == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Информация о студенте не найдена"
            );
        }

        // 4. Проверяем, что студент еще не в проекте
        if (currentStudent.getProject() != null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Вы уже участвуете в проекте '" + currentStudent.getProject().getProjectName() + "'"
            );
        }

        // 5. Добавляем инициатора в проект СРАЗУ
        currentStudent.setProject(project);
        studentRepository.save(currentStudent);
        log.info("✅ Инициатор {} добавлен в проект", currentStudent.getStudentName());

        // 6. Меняем статус проекта на "ожидает подтверждения"
        //    ВАЖНО: используем статус 'pending' (как во всей системе), а не 'pending_booking'
        project.setStatus("pending");
        projectRepository.save(project);
        log.info("🔄 Статус проекта изменен на 'pending'");

        // 7. Отправляем приглашения выбранным студентам
        List<String> invitedStudents = sendInvitationsToStudents(request.getStudentIds(), project, currentStudent, currentUser);

        // 8. Формируем ответ
        return BookingResponse.builder()
                .success(true)
                .message("Вы добавлены в проект. Приглашения отправлены остальным студентам.")
                .projectName(project.getProjectName())
                .invitedStudents(invitedStudents)
                .bookedBy(currentUser.getFullName())
                .build();
    }

    private List<String> sendInvitationsToStudents(List<String> studentIds, Project project, Student initiator, Users booker) {
        if (studentIds == null || studentIds.isEmpty()) {
            log.info("Нет студентов для приглашения");
            return List.of();
        }

        List<String> invited = new ArrayList<>();

        for (String studentId : studentIds) {
            Student student = studentRepository.findById(studentId).orElse(null);
            // Приглашаем только свободных студентов
            if (student != null && student.getProject() == null) {
                sendBookingInvitation(student, project, initiator, booker);
                invited.add(student.getStudentName());
                log.info("📧 Приглашение отправлено студенту: {}", student.getStudentName());
            } else if (student != null && student.getProject() != null) {
                log.warn("⚠️ Студент {} уже участвует в проекте {}, пропускаем", student.getStudentName(), student.getProject().getProjectName());
            }
        }

        return invited;
    }

    private void sendBookingInvitation(Student student, Project project, Student initiator, Users booker) {
        String notificationId = UUID.randomUUID().toString();

        Notification notification = new Notification();
        notification.setId(notificationId);
        notification.setMessage(
                String.format("Студент %s приглашает вас участвовать в проекте '%s'",
                        initiator.getStudentName(), project.getProjectName())
        );
        notification.setType("BOOKING_INVITATION");
        notification.setRead(false);
        notification.setUsername(student.getUser().getUsername());
        notification.setProjectName(project.getProjectName());
        notification.setProjectId(project.getId());
        notification.setStudentId(student.getId());
        notification.setStudentName(student.getStudentName());
        notification.setGroupName(student.getGroup() != null ? student.getGroup().getGroupName() : null);
        notification.setCreatedAt(LocalDateTime.now());
        notification.setActionUrl("/student#invitations");
        notification.setStatus("pending");

        // Сохраняем дополнительные данные
        try {
            Map<String, Object> additionalData = new HashMap<>();
            additionalData.put("projectId", project.getId());
            additionalData.put("projectName", project.getProjectName());
            additionalData.put("studentId", student.getId());
            additionalData.put("studentName", student.getStudentName());
            additionalData.put("initiatorId", initiator.getId());
            additionalData.put("initiatorName", initiator.getStudentName());
            additionalData.put("booker", booker.getUsername());
            additionalData.put("bookerName", booker.getFullName());
            additionalData.put("status", "pending");
            notification.setAdditionalData(objectMapper.writeValueAsString(additionalData));
        } catch (Exception e) {
            log.error("Ошибка при создании additionalData: {}", e.getMessage());
        }

        notificationRepository.save(notification);
        log.info("✅ Приглашение сохранено в БД с ID: {}", notificationId);

        // Отправляем WebSocket уведомление
        try {
            NotificationDto dto = convertToDto(notification);
            webSocketNotificationService.sendNotificationToUser(student.getUser().getUsername(), dto);
            log.info("📨 WebSocket уведомление отправлено пользователю: {}", student.getUser().getUsername());
        } catch (Exception e) {
            log.error("❌ Ошибка отправки WebSocket: {}", e.getMessage());
        }
    }

    @Override
    public void acceptBookingInvitation(String notificationId, Users currentUser) {
        log.info("✅ Студент {} принимает приглашение {}", currentUser.getUsername(), notificationId);

        // 1. Находим уведомление
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Уведомление не найдено"));

        // 2. Проверяем, что приглашение предназначено этому пользователю
        if (!notification.getUsername().equals(currentUser.getUsername())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Это приглашение не для вас");
        }

        // 3. Проверяем, что приглашение еще не обработано
        if (!"pending".equals(notification.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Это приглашение уже обработано");
        }

        // 4. Отмечаем как прочитанное и обработанное
        notification.setRead(true);
        notification.setStatus("accepted");
        notificationRepository.save(notification);

        try {
            // 5. Получаем данные из additionalData
            Map<String, Object> data = objectMapper.readValue(
                    notification.getAdditionalData(),
                    new TypeReference<Map<String, Object>>() {}
            );

            String studentId = (String) data.get("studentId");
            String projectName = (String) data.get("projectName");

            // 6. Находим проект и студента
            Project project = projectRepository.findByProjectName(projectName)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Проект не найден"));

            Student student = studentRepository.findById(studentId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Студент не найден"));

            // 7. Проверяем, не состоит ли студент уже в проекте
            if (student.getProject() != null) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Вы уже участвуете в проекте '" + student.getProject().getProjectName() + "'");
            }

            // 8. Добавляем студента в проект
            student.setProject(project);
            studentRepository.save(student);
            log.info("👥 Студент {} подтвердил участие в проекте {}", student.getStudentName(), project.getProjectName());

            // 9. Отправляем уведомление инициатору
            String bookerUsername = (String) data.get("booker");
            sendConfirmationToBooker(project, student, bookerUsername);

            // 10. Проверяем, все ли приглашенные подтвердили участие
            checkAllStudentsConfirmed(project);

        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            log.error("Ошибка при обработке подтверждения: {}", e.getMessage(), e);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Ошибка при подтверждении");
        }
    }

    @Override
    public void rejectBookingInvitation(String notificationId, Users currentUser) {
        log.info("❌ Студент {} отклоняет приглашение {}", currentUser.getUsername(), notificationId);

        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Уведомление не найдено"));

        if (!notification.getUsername().equals(currentUser.getUsername())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Это приглашение не для вас");
        }

        if (!"pending".equals(notification.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Это приглашение уже обработано");
        }

        notification.setRead(true);
        notification.setStatus("rejected");
        notificationRepository.save(notification);

        try {
            Map<String, Object> data = objectMapper.readValue(
                    notification.getAdditionalData(),
                    new TypeReference<Map<String, Object>>() {}
            );

            String bookerUsername = (String) data.get("booker");
            String projectName = notification.getProjectName();
            String studentName = notification.getStudentName();

            // Отправляем уведомление об отказе инициатору
            sendRejectionToBooker(projectName, studentName, bookerUsername);

            // ВАЖНО: Проверяем статус проекта после отказа
            Project project = projectRepository.findByProjectName(projectName)
                    .orElse(null);

            if (project != null) {
                // Если проект в статусе 'pending' и был отказ, переводим его в 'available'
                if ("pending".equals(project.getStatus())) {
                    project.setStatus("available");
                    Set <Student> students = project.getStudents();
                    students.forEach(student -> {
                        student.setProject(null);
                        studentRepository.save(student);
                    });
                    projectRepository.save(project);
                    log.info("🚫 Проект {} переведен в статус 'cancelled' из-за отказа студента", projectName);

                    // Уведомляем инициатора об отмене проекта
                    sendProjectCancelledNotification(project, studentName);
                }
            }

        } catch (Exception e) {
            log.error("Ошибка при обработке отказа: {}", e.getMessage());
        }
    }

    /**
     * Проверяет, все ли приглашенные студенты подтвердили участие.
     * Если да - переводит проект в статус 'active'.
     */
    private void checkAllStudentsConfirmed(Project project) {
        log.info("🔍 Проверка статуса подтверждения для проекта: {}", project.getProjectName());

        // Получаем всех студентов, уже в проекте
        Set<Student> confirmedStudents = project.getStudents();

        // Получаем ВСЕ приглашения для этого проекта со статусом 'pending'
        List<Notification> pendingInvitations = notificationRepository.findAll().stream()
                .filter(n -> "BOOKING_INVITATION".equals(n.getType())
                        && project.getProjectName().equals(n.getProjectName())
                        && "pending".equals(n.getStatus()))
                .collect(Collectors.toList());

        log.info("📊 Проект {}: подтвердили {} студентов, ожидают {} приглашений",
                project.getProjectName(), confirmedStudents.size(), pendingInvitations.size());

        // Если нет ожидающих приглашений И есть хотя бы один студент в проекте
        if (pendingInvitations.isEmpty() && !confirmedStudents.isEmpty()) {
            // Все приглашенные подтвердили участие!
            project.setStatus("At work");
            projectRepository.save(project);

            log.info("🎉 Проект {} активирован! Все участники подтвердили участие.", project.getProjectName());

            // Отправляем уведомления всем участникам
            sendProjectActivatedNotifications(project);
        } else if (!pendingInvitations.isEmpty()) {
            log.info("⏳ Проект {} ожидает подтверждения от {} студентов",
                    project.getProjectName(), pendingInvitations.size());
        } else {
            log.warn("⚠️ Странная ситуация: нет приглашений и нет студентов в проекте {}", project.getProjectName());
        }
    }

    /**
     * Отправляет уведомление об активации проекта всем участникам.
     */
    private void sendProjectActivatedNotifications(Project project) {
        String message = String.format("🎉 Проект '%s' активирован! Все участники подтвердили участие.",
                project.getProjectName());

        // Уведомление автору проекта
        if (project.getUser() != null) {
            sendNotificationToUser(project.getUser().getUsername(), message, "PROJECT_ACTIVATED", project.getProjectName());
        }

        // Уведомления всем участникам
        if (project.getStudents() != null) {
            for (Student student : project.getStudents()) {
                if (student.getUser() != null) {
                    sendNotificationToUser(student.getUser().getUsername(), message, "PROJECT_ACTIVATED", project.getProjectName());
                }
            }
        }
    }

    /**
     * Отправляет уведомление об отмене проекта из-за отказа.
     */
    private void sendProjectCancelledNotification(Project project, String rejectedStudentName) {
        String message = String.format("❌ Проект '%s' отменен, так как студент %s отказался от участия.",
                project.getProjectName(), rejectedStudentName);

        if (project.getUser() != null) {
            sendNotificationToUser(project.getUser().getUsername(), message, "PROJECT_CANCELLED", project.getProjectName());
            project.getStudents().forEach(student -> student.setProject(null));
            project.setStudents(null);
        }
    }

    private void sendConfirmationToBooker(Project project, Student student, String bookerUsername) {
        String message = String.format("✅ Студент %s подтвердил участие в проекте '%s'",
                student.getStudentName(), project.getProjectName());
        sendNotificationToUser(bookerUsername, message, "BOOKING_CONFIRMED", project.getProjectName());
    }

    private void sendRejectionToBooker(String projectName, String studentName, String bookerUsername) {
        String message = String.format("❌ Студент %s отказался от участия в проекте '%s'",
                studentName, projectName);
        sendNotificationToUser(bookerUsername, message, "BOOKING_REJECTED", projectName);
    }

    private void sendNotificationToUser(String username, String message, String type, String projectName) {
        String notificationId = UUID.randomUUID().toString();

        Notification notification = new Notification();
        notification.setId(notificationId);
        notification.setMessage(message);
        notification.setType(type);
        notification.setRead(false);
        notification.setUsername(username);
        notification.setProjectName(projectName);
        notification.setCreatedAt(LocalDateTime.now());
        notification.setActionUrl("/student#my-projects");

        notificationRepository.save(notification);
        log.info("📨 Уведомление {} сохранено для пользователя: {}", type, username);

        try {
            NotificationDto dto = convertToDto(notification);
            webSocketNotificationService.sendNotificationToUser(username, dto);
        } catch (Exception e) {
            log.error("Ошибка отправки WebSocket: {}", e.getMessage());
        }
    }

    @Override
    public GroupStudentsResponse getGroupStudents(String groupName, Users currentUser) {
        Group group = groupRepository.findByGroupName(groupName)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Группа не найдена"));

        List<StudentInfo> studentInfos = group.getStudents().stream()
                .map(s -> StudentInfo.builder()
                        .id(s.getId())
                        .fullName(s.getStudentName())
                        .username(s.getUser() != null ? s.getUser().getUsername() : null)
                        .hasProject(s.getProject() != null)
                        .build())
                .collect(Collectors.toList());

        return GroupStudentsResponse.builder()
                .groupName(groupName)
                .students(studentInfos)
                .build();
    }

    @Override
    public ProjectBookingStatus getProjectBookingStatus(String projectName) {
        Project project = projectRepository.findByProjectName(projectName)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Проект не найден"));

        Set<Student> confirmedStudents = project.getStudents();

        List<Notification> pendingInvitations = notificationRepository.findAll().stream()
                .filter(n -> "BOOKING_INVITATION".equals(n.getType())
                        && projectName.equals(n.getProjectName())
                        && "pending".equals(n.getStatus()))
                .collect(Collectors.toList());

        return ProjectBookingStatus.builder()
                .projectName(projectName)
                .status(project.getStatus())
                .confirmedStudents(confirmedStudents.stream().map(Student::getStudentName).collect(Collectors.toList()))
                .pendingStudents(pendingInvitations.stream().map(Notification::getStudentName).collect(Collectors.toList()))
                .allConfirmed(pendingInvitations.isEmpty())
                .build();
    }

    private NotificationDto convertToDto(Notification notification) {
        return NotificationDto.builder()
                .id(notification.getId())
                .message(notification.getMessage())
                .type(notification.getType())
                .read(notification.isRead())
                .projectName(notification.getProjectName())
                .createdAt(notification.getCreatedAt())
                .actionUrl(notification.getActionUrl())
                .data(notification.getAdditionalData())
                .build();
    }
}