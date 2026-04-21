package org.example.controllers;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

@Controller
public class PasswordController {

    @GetMapping("/change-password")
    public String changePasswordPage(
            @RequestParam(required = false) boolean expired,
            @RequestParam(required = false) boolean force,
            Model model) {

        model.addAttribute("expired", expired);
        model.addAttribute("force", force);

        // Добавляем заголовок для предотвращения кэширования
        model.addAttribute("noCache", true);

        return "change-password";
    }

    @GetMapping("/change-password-success")
    public String changePasswordSuccess() {
        return "change-password-success";
    }
}