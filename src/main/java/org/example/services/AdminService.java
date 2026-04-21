package org.example.services;

import org.example.models.entities.Admin;
import org.example.models.entities.Users;

public interface AdminService {
    Admin addAdmin (Users user);
    void deleteAdmin(Users user);
}
