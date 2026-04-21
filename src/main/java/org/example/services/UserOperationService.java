package org.example.services;

import org.example.dto.ChangePasswordRequest;

import java.util.Map;


    public interface UserOperationService {
        Map<String, Object> deleteUser(String userName);
        Map<String, Object> changePassword(String username, ChangePasswordRequest request);
    }

