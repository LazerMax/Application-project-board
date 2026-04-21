package org.example;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
public class DebugFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain)
            throws ServletException, IOException {

        String requestURI = request.getRequestURI();

        if (requestURI.equals("/teacher") || requestURI.equals("/login")) {
            System.out.println("=== DEBUG FILTER ===");
            System.out.println("URI: " + requestURI);
            System.out.println("Session ID: " + request.getSession().getId());

            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null) {
                System.out.println("Authentication exists:");
                System.out.println("  Name: " + auth.getName());
                System.out.println("  Authorities: " + auth.getAuthorities());
                System.out.println("  Authenticated: " + auth.isAuthenticated());
            } else {
                System.out.println("Authentication is NULL!");
            }
        }

        filterChain.doFilter(request, response);
    }
}