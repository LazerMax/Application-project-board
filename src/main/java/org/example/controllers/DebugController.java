package org.example.controllers;

import org.example.exceptions.UsernameAlreadyExistException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/debug")
public class DebugController {

    @GetMapping("/test-exception")
    public String testException() {
        System.out.println("=== Вызываю тестовое исключение ===");
        throw new UsernameAlreadyExistException("Тестовое исключение из /api/debug/test-exception");
    }
}