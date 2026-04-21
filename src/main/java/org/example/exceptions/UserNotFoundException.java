package org.example.exceptions;

public class UserNotFoundException extends RuntimeException {
    public UserNotFoundException(String identifier) {
        super("Пользователь '" + identifier + "' не найден");
    }

    public UserNotFoundException(Long userId) {
        super("Пользователь с ID '" + userId + "' не найден");
    }
}