package org.example.controllers;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.example.dto.ChangePasswordRequest;
import org.example.dto.CurrentUserDto;
import org.example.dto.ShowUserInfoDto;
import org.example.dto.UserRequest;
import org.example.models.entities.Users;
import org.example.services.UserInfoService;
import org.example.services.UserOperationService;
import org.example.services.UsersService;
import org.example.services.userServices.CustomUserDetailsService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Tag(
        name = "Пользователи",
        description = "API для управления и получения информации о пользователях"
)
public class UserController {
    private final UserInfoService userInfoService;
    private final UsersService usersService;
    private final UserOperationService userOperationService;

    // Универсальные ответы ошибок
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
              "message": "Пользователь не найден"
            }
            """;

    private static final String ERROR_500_EXAMPLE = """
            {
              "timestamp": "2024-12-12T14:49:00Z",
              "status": 500,
              "error": "Internal Server Error",
              "message": "Произошла внутренняя ошибка сервера"
            }
            """;

    @GetMapping("/users")
    @Operation(
            summary = "Получить список всех пользователей",
            description = "Возвращает полный список пользователей системы. Требует прав администратора.",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Список пользователей успешно получен"),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "403", description = "Недостаточно прав",
                    content = @Content(examples = @ExampleObject(value = ERROR_403_EXAMPLE)))
    })
    public ResponseEntity<List<ShowUserInfoDto>> getAllUsers() {
        List<ShowUserInfoDto> users = userInfoService.getAllUsersInfo();
        return ResponseEntity.ok(users);
    }

    @GetMapping("/user/password-expiry")
    @Operation(
            summary = "Получить информацию о сроке годности пароля",
            description = "Возвращает дату истечения срока действия пароля текущего пользователя"
    )
    public ResponseEntity<Map<String, Object>> getPasswordExpiryInfo(Authentication authentication) {
        Users currentUser = usersService.getCurrentUser(authentication);
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        LocalDateTime expiryDate = currentUser.getPasswordExpiryDate();
        boolean isExpired = expiryDate != null && LocalDateTime.now().isAfter(expiryDate);
        long daysRemaining = 0;

        if (expiryDate != null && !isExpired) {
            daysRemaining = java.time.Duration.between(LocalDateTime.now(), expiryDate).toDays();
        }

        Map<String, Object> response = new HashMap<>();
        response.put("expiryDate", expiryDate);
        response.put("isExpired", isExpired);
        response.put("daysRemaining", daysRemaining);

        return ResponseEntity.ok(response);
    }

    @GetMapping("/user/me")
    @Operation(
            summary = "Получить информацию о текущем пользователе",
            description = "Возвращает данные аутентифицированного пользователя",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    public ResponseEntity<CurrentUserDto> getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        if (authentication != null && authentication.isAuthenticated()
                && authentication.getPrincipal() instanceof CustomUserDetailsService.CustomUserDetails) {

            CustomUserDetailsService.CustomUserDetails userDetails =
                    (CustomUserDetailsService.CustomUserDetails) authentication.getPrincipal();
            Users user = userDetails.getUser();

            // Вычисляем количество дней до истечения
            long daysUntilExpiry = 0;
            boolean passwordExpired = false;

            if (user.getPasswordExpiryDate() != null) {
                LocalDateTime now = LocalDateTime.now();
                passwordExpired = now.isAfter(user.getPasswordExpiryDate());
                if (!passwordExpired) {
                    daysUntilExpiry = java.time.Duration.between(now, user.getPasswordExpiryDate()).toDays();
                }
            }

            CurrentUserDto currentUser = CurrentUserDto.builder()
                    .username(user.getUsername())
                    .fullName(user.getFullName())
                    .profile(user.getProfile())
                    .groupName(user.getGroupName())
                    .enabled(user.isEnabled())
                    .passwordExpiryDate(user.getPasswordExpiryDate())
                    .passwordExpired(passwordExpired)
                    .daysUntilExpiry(daysUntilExpiry)
                    .build();

            return ResponseEntity.ok(currentUser);
        }

        return ResponseEntity.status(401).build();
    }

    @PostMapping(value = "/user/add", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(
            summary = "Добавить нового пользователя",
            description = "Создание нового пользователя в системе. Требует прав администратора.",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Пользователь успешно добавлен"),
            @ApiResponse(responseCode = "400", description = "Неверные данные запроса"),
            @ApiResponse(responseCode = "404", description = "Указанная группа отсутствует"),
            @ApiResponse(responseCode = "409", description = "Пользователь с таким username уже существует"),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "403", description = "Недостаточно прав",
                    content = @Content(examples = @ExampleObject(value = ERROR_403_EXAMPLE))),
            @ApiResponse(responseCode = "500", description = "Внутренняя ошибка сервера",
                    content = @Content(examples = @ExampleObject(value = ERROR_500_EXAMPLE)))
    })
    public ResponseEntity<Map<String, Object>> addUser(
            @Valid @RequestBody UserRequest userRequest
    ) {
        Users user = usersService.convertToEntity(userRequest);
        Map<String, Object> response = usersService.addUser(user);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/user/{username}")
    @Operation(
            summary = "Удалить пользователя",
            description = "Удаление пользователя из системы по username. Требует прав администратора.",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Пользователь успешно удален",
                    content = @Content(examples = @ExampleObject(value = """
                    {
                      "username": "ivanov",
                      "profile": "student",
                      "fullName": "Иван Петров",
                      "message": "Пользователь 'ivanov' успешно удален",
                      "deletedAt": "2024-12-12T14:45:30.123456Z"
                    }
                    """))),
            @ApiResponse(responseCode = "400", description = "Неверный запрос (попытка удалить самого себя)",
                    content = @Content(examples = @ExampleObject(value = """
                    {
                      "timestamp": "2024-12-12T14:45:00Z",
                      "status": 400,
                      "error": "Bad Request",
                      "message": "Нельзя удалить самого себя"
                    }
                    """))),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "403", description = "Недостаточно прав",
                    content = @Content(examples = @ExampleObject(value = ERROR_403_EXAMPLE))),
            @ApiResponse(responseCode = "404", description = "Пользователь не найден",
                    content = @Content(examples = @ExampleObject(value = ERROR_404_EXAMPLE))),
            @ApiResponse(responseCode = "500", description = "Внутренняя ошибка сервера",
                    content = @Content(examples = @ExampleObject(value = ERROR_500_EXAMPLE)))
    })
    public ResponseEntity<Map<String, Object>> deleteUser(
            @Parameter(description = "Username пользователя для удаления", required = true, example = "ivanov")
            @PathVariable String username,
            Authentication authentication
    ) {
        if (authentication != null && authentication.isAuthenticated()) {
            String currentUsername = authentication.getName();
            if (currentUsername.equals(username)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Нельзя удалить самого себя");
            }
        }

        Map<String, Object> response = userOperationService.deleteUser(username);
        return ResponseEntity.ok(response);
    }

    /**
     * НОВЫЙ МЕТОД: Смена пароля пользователя
     */
    @PostMapping("/user/change-password")
    @Operation(
            summary = "Смена пароля пользователя",
            description = "Позволяет аутентифицированному пользователю сменить свой пароль",
            security = @SecurityRequirement(name = "bearerAuth")
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Пароль успешно изменен",
                    content = @Content(examples = @ExampleObject(value = """
                    {
                      "success": true,
                      "username": "ivanov",
                      "message": "Пароль успешно изменен",
                      "changedAt": "2024-12-12T14:45:30.123456Z"
                    }
                    """))),
            @ApiResponse(responseCode = "400", description = "Неверный текущий пароль или данные запроса",
                    content = @Content(examples = @ExampleObject(value = """
                    {
                      "timestamp": "2024-12-12T14:45:00Z",
                      "status": 400,
                      "error": "Bad Request",
                      "message": "Неверный текущий пароль"
                    }
                    """))),
            @ApiResponse(responseCode = "401", description = "Пользователь не авторизован",
                    content = @Content(examples = @ExampleObject(value = ERROR_401_EXAMPLE))),
            @ApiResponse(responseCode = "404", description = "Пользователь не найден",
                    content = @Content(examples = @ExampleObject(value = ERROR_404_EXAMPLE))),
            @ApiResponse(responseCode = "500", description = "Внутренняя ошибка сервера",
                    content = @Content(examples = @ExampleObject(value = ERROR_500_EXAMPLE)))
    })
    public ResponseEntity<Map<String, Object>> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            Authentication authentication
    ) {
        // Получаем username из аутентификации
        String username = authentication.getName();

        // Вызываем сервис для смены пароля
        Map<String, Object> response = userOperationService.changePassword(username, request);

        return ResponseEntity.ok(response);
    }
}