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
import org.example.dto.ChangeProjectStatusRequest;
import org.example.dto.CreateProjectRequest;
import org.example.dto.ShowProjectDto;
import org.example.models.entities.Project;
import org.example.models.entities.Users;
import org.example.services.NotificationService;
import org.example.services.ProjectService;
import org.example.services.UsersService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/projects")
@RequiredArgsConstructor
@Tag(
        name = "Проекты",
        description = "API для управления учебными и исследовательскими проектами"
)
@SecurityRequirement(name = "bearerAuth")
public class ProjectController {

    private final ProjectService projectService;
    private final UsersService usersService;
    private final NotificationService notificationService;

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
              "message": "Проект не найден"
            }
            """;

    private static final String ERROR_409_EXAMPLE = """
            {
              "timestamp": "2024-12-12T14:40:00Z",
              "status": 409,
              "error": "Conflict",
              "message": "Проект с таким названием уже существует"
            }
            """;

    @PostMapping
    @Operation(
            summary = "Создать новый проект",
            description = "Создание нового учебного или исследовательского проекта. " +
                    "Текущий пользователь становится автором проекта."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Проект успешно создан"),
            @ApiResponse(responseCode = "400", description = "Неверные данные запроса"),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "403", description = "Пользователь не имеет прав создавать проекты",
                    content = @Content(examples = @ExampleObject(value = ERROR_403_EXAMPLE))),
            @ApiResponse(responseCode = "409", description = "Проект с таким названием уже существует",
                    content = @Content(examples = @ExampleObject(value = ERROR_409_EXAMPLE)))
    })
    public ResponseEntity<ShowProjectDto> createProject(
            @Valid @RequestBody CreateProjectRequest request,
            Authentication authentication
    ) {
        Users currentUser = usersService.getCurrentUser(authentication);
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        ShowProjectDto createdProject = projectService.createProject(request, currentUser);
        return ResponseEntity.status(HttpStatus.CREATED).body(createdProject);
    }

    @DeleteMapping("/{projectName}")
    @Operation(
            summary = "Удалить проект",
            description = "Удаление проекта. " +
                    "Только автор проекта или администратор может удалять проект."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Проект успешно удален",
                    content = @Content(schema = @Schema(implementation = Map.class),
                            examples = @ExampleObject(value = """
                    {
                      "success": true,
                      "message": "Проект 'Разработка CRM системы' успешно удален",
                      "deletedAt": "2024-12-12T14:48:00.123456"
                    }
                    """))),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "403", description = "Недостаточно прав для удаления проекта",
                    content = @Content(examples = @ExampleObject(value = ERROR_403_EXAMPLE))),
            @ApiResponse(responseCode = "404", description = "Проект не найден",
                    content = @Content(examples = @ExampleObject(value = ERROR_404_EXAMPLE)))
    })
    public ResponseEntity<Map<String, Object>> deleteProject(
            @Parameter(description = "Название проекта", required = true, example = "Разработка CRM системы")
            @PathVariable String projectName,
            Authentication authentication
    ) {
        Users currentUser = usersService.getCurrentUser(authentication);
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        projectService.deleteProject(projectName, currentUser);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Проект '" + projectName + "' успешно удален",
                "deletedAt", java.time.LocalDateTime.now().toString()
        ));
    }

    @PostMapping("/{projectName}/students/{studentId}")
    @Operation(
            summary = "Добавить студента в проект",
            description = "Добавление студента в состав участников проекта. " +
                    "Только автор проекта, преподаватель того же отдела или администратор может добавлять студентов."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Студент успешно добавлен"),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "403", description = "Недостаточно прав для управления проектом",
                    content = @Content(examples = @ExampleObject(value = ERROR_403_EXAMPLE))),
            @ApiResponse(responseCode = "404", description = "Проект или студент не найден",
                    content = @Content(examples = @ExampleObject(value = ERROR_404_EXAMPLE))),
            @ApiResponse(responseCode = "409", description = "Студент уже состоит в проекте",
                    content = @Content(examples = @ExampleObject(value = """
                    {
                      "timestamp": "2024-12-12T14:40:00Z",
                      "status": 409,
                      "error": "Conflict",
                      "message": "Студент уже состоит в этом проекте"
                    }
                    """)))
    })
    public ResponseEntity<ShowProjectDto> addStudentToProject(
            @Parameter(description = "Название проекта", required = true, example = "Разработка CRM системы")
            @PathVariable String projectName,
            @Parameter(description = "ID студента", required = true, example = "456")
            @PathVariable String studentId,
            Authentication authentication
    ) {
        Users currentUser = usersService.getCurrentUser(authentication);
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        ShowProjectDto updatedProject = projectService.addStudentToProject(projectName, studentId, currentUser);
        return ResponseEntity.ok(updatedProject);
    }

    @DeleteMapping("/{projectName}/students/{studentId}")
    @Operation(
            summary = "Удалить студента из проекта",
            description = "Удаление студента из состава участников проекта. " +
                    "Только автор проекта, преподаватель того же отдела или администратор может удалять студентов."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Студент успешно удален"),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "403", description = "Недостаточно прав для управления проектом",
                    content = @Content(examples = @ExampleObject(value = ERROR_403_EXAMPLE))),
            @ApiResponse(responseCode = "404", description = "Проект или студент не найден",
                    content = @Content(examples = @ExampleObject(value = ERROR_404_EXAMPLE))),
            @ApiResponse(responseCode = "409", description = "Студент не состоит в проекте",
                    content = @Content(examples = @ExampleObject(value = """
                    {
                      "timestamp": "2024-12-12T14:40:00Z",
                      "status": 409,
                      "error": "Conflict",
                      "message": "Студент не состоит в этом проекте"
                    }
                    """)))
    })
    public ResponseEntity<ShowProjectDto> removeStudentFromProject(
            @Parameter(description = "Название проекта", required = true, example = "Разработка CRM системы")
            @PathVariable String projectName,
            @Parameter(description = "ID студента", required = true, example = "456")
            @PathVariable String studentId,
            Authentication authentication
    ) {
        Users currentUser = usersService.getCurrentUser(authentication);
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        ShowProjectDto updatedProject = projectService.removeStudentFromProject(projectName, studentId, currentUser);
        return ResponseEntity.ok(updatedProject);
    }

    @GetMapping
    @Operation(
            summary = "Получить все проекты",
            description = "Получение списка всех проектов. " +
                    "Администраторы видят все проекты, преподаватели видят проекты своего отдела, " +
                    "студенты видят только свои проекты."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Список проектов успешно получен"),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE)))
    })
    public ResponseEntity<List<ShowProjectDto>> getAllProjects() {
        List<ShowProjectDto> projects = projectService.getAllProjects();
        return ResponseEntity.ok(projects);
    }

    @GetMapping("/my")
    @Operation(
            summary = "Получить все проекты пользователя",
            description = "Получение списка всех проектов пользователя. " +
                    "Администраторы видят все проекты, преподаватели видят проекты своего отдела, " +
                    "студенты видят только свои проекты."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Список проектов успешно получен"),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE)))
    })
    public ResponseEntity<List<ShowProjectDto>> getMyProjects(Authentication authentication) {
        Users currentUser = usersService.getCurrentUser(authentication);
        List<ShowProjectDto> projects = projectService.getMyProjects(currentUser);
        return ResponseEntity.ok(projects);
    }

    @GetMapping("/{projectName}")
    @Operation(
            summary = "Получить проект по названию",
            description = "Получение проекта по его названию."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Проект успешно получен"),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "404", description = "Проект не найден",
                    content = @Content(examples = @ExampleObject(value = ERROR_404_EXAMPLE)))
    })
    public ResponseEntity<ShowProjectDto> getProjectByName(
            @Parameter(description = "Название проекта", required = true, example = "Разработка CRM системы")
            @PathVariable String projectName
    ) {
        ShowProjectDto project = projectService.getProjectByName(projectName);
        return ResponseEntity.ok(project);
    }

    @PutMapping("/{projectName}/status")
    @Operation(
            summary = "Изменить статус проекта",
            description = "Изменение статуса проекта. " +
                    "Доступные статусы: pending (ожидает подтверждения), active (активный), " +
                    "completed (завершен), cancelled (отменен), rejected (отклонен). " +
                    "Только администратор или преподаватель того же отдела может изменять статус."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Статус проекта успешно изменен"),
            @ApiResponse(responseCode = "400", description = "Неверный статус или данные запроса"),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "403", description = "Недостаточно прав для изменения статуса",
                    content = @Content(examples = @ExampleObject(value = ERROR_403_EXAMPLE))),
            @ApiResponse(responseCode = "404", description = "Проект не найден",
                    content = @Content(examples = @ExampleObject(value = ERROR_404_EXAMPLE)))
    })
    public ResponseEntity<ShowProjectDto> changeProjectStatus(
            @Parameter(description = "Название проекта", required = true, example = "Разработка CRM системы")
            @PathVariable String projectName,
            @io.swagger.v3.oas.annotations.parameters.RequestBody(
                    description = "Данные для изменения статуса",
                    content = @Content(
                            examples = @ExampleObject(value = """
                {
                  "status": "active"
                }
                """)
                    )
            )
            @Valid @RequestBody ChangeProjectStatusRequest request,
            Authentication authentication
    ) {
        Users currentUser = usersService.getCurrentUser(authentication);
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        // Получаем проект до изменения статуса, чтобы узнать автора
        ShowProjectDto projectBeforeChange = projectService.getProjectByName(projectName);
        String authorUsername = projectBeforeChange.getUsername(); // Используем username из DTO

        ShowProjectDto updatedProject = projectService.changeProjectStatus(projectName, request, currentUser);
        switch (request.getStatus().toLowerCase()) {
            case "active":
                // Проект подтвержден
                notificationService.createProjectApprovedNotification(projectName, authorUsername);
                break;

            case "rejected":
                // Проект отклонен
                notificationService.createProjectRejectedNotification(projectName, authorUsername);
                break;

            case "completed":
               // Проект завершен
               notificationService.createProjectStatusChangedNotification(
                       projectName, authorUsername, "completed");
               break;

            case "cancelled":
                // Проект отменен
                notificationService.createProjectStatusChangedNotification(
                        projectName, authorUsername, "cancelled");
                break;
            }


        return ResponseEntity.ok(updatedProject);
    }

    @GetMapping("/available")
    public ResponseEntity<List<ShowProjectDto>> getAvailableProjects() {
        List<ShowProjectDto> availableProjects = projectService.getProjectsByStatus("active");
        availableProjects.addAll(projectService.getProjectsByStatus("available"));
        return ResponseEntity.ok(availableProjects);
    }
}