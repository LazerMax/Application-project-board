package org.example.services;

import org.example.models.entities.Teacher;
import org.example.models.entities.Users;

public interface TeacherService {
    Teacher addTeacher (Users user);
    void deleteTeacher(Users user);
}
