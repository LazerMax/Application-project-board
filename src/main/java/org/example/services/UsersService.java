package org.example.services;

import org.example.dto.UserRequest;
import org.example.models.entities.Users;
import org.springframework.security.core.Authentication;

import java.util.List;
import java.util.Map;

public interface UsersService {
    Map<String, Object> addUser(Users user);
    Users convertToEntity(UserRequest userRequest);
    Users findByUsername(String username);
   Users getCurrentUser(Authentication authentication);
}