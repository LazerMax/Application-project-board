package org.example.controllers;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.example.dto.CreateGroupRequest;
import org.example.dto.CreateProjectRequest;
import org.example.dto.ShowGroupDto;
import org.example.dto.ShowProjectDto;
import org.example.models.entities.Group;
import org.example.models.entities.Student;
import org.example.models.entities.Users;
import org.example.services.GroupOperationService;
import org.example.services.GroupService;
import org.example.services.StudentService;
import org.example.services.UsersService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.io.UnsupportedEncodingException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Tag(
        name = "Группы",
        description = "API для управления и получения информации о группах"
)
public class GroupController {

    private final GroupService groupService;
    private final GroupOperationService groupOperationService;
    private final StudentService studentService;
    private final UsersService usersService;

    // Универсальные ответы ошибок (остаются без изменений)
    private static final String ERROR_401_EXAMPLE = """
            {
              "timestamp": "2024-12-12T11:39:51.123456Z",
              "status": 401,
              "error": "Unauthorized",
              "message": "Full authentication is required to access this resource"
            }
            """;

    private static final String ERROR_403_EXAMPLE = """
            {
              "timestamp": "2024-12-12T11:40:15.987654Z",
              "status": 403,
              "error": "Forbidden",
              "message": "Access Denied"
            }
            """;

    private static final String ERROR_404_EXAMPLE = """
            {
              "timestamp": "2024-12-12T14:48:00Z",
              "status": 404,
              "error": "Not Found",
              "message": "Группа не найдена"
            }
            """;

    private static final String ERROR_409_EXAMPLE = """
            {
              "timestamp": "2024-12-12T14:40:00Z",
              "status": 409,
              "error": "Conflict",
              "message": "Группа с таким названием уже существует"
            }
            """;

    // ... другие методы (getAllGroups, createGroup) остаются без изменений

    @GetMapping("/groups")
    @Operation(
            summary = "Получить список всех групп",
            description = "Возвращает полный список групп системы. Требует прав администратора.",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Список групп успешно получен"),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "403", description = "Недостаточно прав",
                    content = @Content(examples = @ExampleObject(value = ERROR_403_EXAMPLE)))
    })
    public ResponseEntity<List<ShowGroupDto>> getAllGroups() {
        List<ShowGroupDto> groups = groupService.getShowGroupStudentDtoList();
        return ResponseEntity.ok(groups);
    }

    @PostMapping(value = "/group/add", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(
            summary = "Создать новую группу",
            description = "Создание новой учебной группы. Требует прав администратора.",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Группа успешно создана"),
            @ApiResponse(responseCode = "400", description = "Неверные данные запроса"),
            @ApiResponse(responseCode = "409", description = "Группа с таким названием уже существует"),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "403", description = "Недостаточно прав",
                    content = @Content(examples = @ExampleObject(value = ERROR_403_EXAMPLE)))
    })
    public ResponseEntity<Map<String, Object>> createGroup(
            @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    description = "Данные для создания группы",
                    content = @Content(
                            examples = @ExampleObject(value = """
                    {
                      "groupName": "УВП-111",
                      "description": "Группа программной инженерии",
                      "status": true
                    }
                    """)
                    )
            )
            @Valid @RequestBody CreateGroupRequest createGroupRequest
    ){
        groupService.createGroup(createGroupRequest);

        Map<String, Object> response = new HashMap<>();
        response.put("message", "Группа '" + createGroupRequest.getGroupName() + "' успешно создана");
        response.put("groupName", createGroupRequest.getGroupName());
        response.put("status", createGroupRequest.isStatus());
        response.put("createdAt", java.time.LocalDateTime.now().toString());

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @DeleteMapping("/group/{groupName}")
    @Operation(
            summary = "Удалить группу",
            description = "Удаление учебной группы по названию. Требует прав администратора. " +
                    "При удалении группы также удаляются все студенты этой группы " +
                    "и их пользовательские учетные записи.",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Группа успешно удалена",
                    content = @Content(schema = @Schema(implementation = Map.class),
                            examples = @ExampleObject(value = """
                    {
                      "success": true,
                      "groupName": "УВП-111",
                      "status": true,
                      "studentsDeleted": 15,
                      "message": "Группа 'УВП-111' успешно удалена. Удалено 15 студентов",
                      "deletedAt": "2024-12-12T14:48:00.123456"
                    }
                    """))),
            @ApiResponse(responseCode = "404", description = "Группа не найдена",
                    content = @Content(examples = @ExampleObject(value = ERROR_404_EXAMPLE))),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "403", description = "Недостаточно прав",
                    content = @Content(examples = @ExampleObject(value = ERROR_403_EXAMPLE)))
    })
    public ResponseEntity<Map<String, Object>> deleteGroup(
            @Parameter(description = "Название группы для удаления", required = true, example = "УВП-111")
            @PathVariable String groupName
    ) {

        Map<String, Object> response = groupOperationService.deleteGroup(groupName);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/group/my-group-students")
    public ResponseEntity<?> getMyGroupStudents(Authentication authentication) {
        // Находим студента
        Student student = studentService.getStudentByUser(usersService.getCurrentUser(authentication));
        if (student == null || student.getGroup() == null) {
            return ResponseEntity.badRequest().body("Студент не привязан к группе");
        }

        Group group = student.getGroup();
        System.out.println("Группа: " + group.getGroupName());

        List<Map<String, Object>> students = group.getStudents().stream()
                .map(s -> {
                    Map<String, Object> studentMap = new HashMap<>();
                    studentMap.put("id", s.getId());
                    studentMap.put("fullName", s.getStudentName());
                    studentMap.put("username", s.getUser() != null ? s.getUser().getUsername() : null);
                    studentMap.put("hasProject", s.getProject() != null);
                    return studentMap;
                })
                .collect(Collectors.toList());

        return ResponseEntity.ok(students);
    }
}