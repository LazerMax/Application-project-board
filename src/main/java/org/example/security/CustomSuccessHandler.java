package org.example.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.Collection;

@Component
public class CustomSuccessHandler implements AuthenticationSuccessHandler {

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
                                        HttpServletResponse response,
                                        Authentication authentication) throws IOException {

        System.out.println("=== Authentication Successful ===");
        System.out.println("User: " + authentication.getName());
        System.out.println("Authorities: " + authentication.getAuthorities());

        Collection<? extends GrantedAuthority> authorities = authentication.getAuthorities();
        String redirectUrl = "/login?error=true";

        for (GrantedAuthority authority : authorities) {
            String authorityName = authority.getAuthority();
            System.out.println("Checking authority: " + authorityName);

            if (authorityName.equals("ROLE_ADMIN")) {
                redirectUrl = "/admin";
                break;
            } else if (authorityName.equals("ROLE_TEACHER")) {
                redirectUrl = "/teacher";
                break;
            } else if (authorityName.equals("ROLE_STUDENT")) {
                redirectUrl = "/student";
                break;
            }
        }

        System.out.println("Redirecting to: " + redirectUrl);
        response.sendRedirect(redirectUrl);
    }
}