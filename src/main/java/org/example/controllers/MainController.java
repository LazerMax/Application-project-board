package org.example.controllers;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class MainController {

    @GetMapping("/index")
    public String indexPage() {
        return "index";  // это вернет index.html из templates
    }

    @GetMapping("/teacher")
    public String teacherPage() {
        return "teacher";
    }

    @GetMapping("/admin")
    public String adminPage() {
        return "admin";
    }

    @GetMapping("/student")
    public String studentPage() {
        return "student";
    }
}