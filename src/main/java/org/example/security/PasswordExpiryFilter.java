package org.example.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.models.entities.Users;
import org.example.repository.UsersRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class PasswordExpiryFilter extends OncePerRequestFilter {

    private final UsersRepository usersRepository;

    // Пути, которые не нужно проверять на истечение пароля
    private static final List<String> EXCLUDED_PATHS = Arrays.asList(
            "/change-password",
            "/change-password-success",
            "/api/user/change-password",
            "/api/user/password-expiry",
            "/api/user/me",
            "/logout",
            "/login",
            "/css/",
            "/js/",
            "/static/",
            "/favicon.ico"
    );

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        String requestURI = request.getRequestURI();

        // Логируем для отладки
        log.debug("PasswordExpiryFilter processing: {}", requestURI);

        // Пропускаем запросы к исключенным путям
        if (isExcludedPath(requestURI)) {
            log.debug("Skipping password expiry check for: {}", requestURI);
            filterChain.doFilter(request, response);
            return;
        }

        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        // Проверяем, аутентифицирован ли пользователь
        if (authentication != null && authentication.isAuthenticated()
                && !(authentication.getPrincipal() instanceof String)) {

            String username = authentication.getName();
            Users user = usersRepository.findByUsername(username).orElse(null);

            if (user != null && user.getPasswordExpiryDate() != null) {
                boolean isExpired = LocalDateTime.now().isAfter(user.getPasswordExpiryDate());

                if (isExpired) {
                    log.warn("Password expired for user: {}, redirecting to change password page", username);

                    // Для API запросов возвращаем ошибку
                    if (requestURI.startsWith("/api/")) {
                        response.setStatus(403);
                        response.setContentType("application/json");
                        response.getWriter().write("{\"error\": \"password_expired\", \"message\": \"Срок действия пароля истек. Пожалуйста, смените пароль.\"}");
                        return;
                    }

                    // Для веб-страниц перенаправляем на страницу смены пароля
                    // Проверяем, что мы не на странице смены пароля (хотя это уже исключено)
                    String redirectUrl = "/change-password?expired=true";
                    response.sendRedirect(redirectUrl);
                    return;
                }
            }
        }

        filterChain.doFilter(request, response);
    }

    /**
     * Проверяет, должен ли запрос быть исключен из проверки
     */
    private boolean isExcludedPath(String requestURI) {
        return EXCLUDED_PATHS.stream().anyMatch(requestURI::startsWith);
    }
}