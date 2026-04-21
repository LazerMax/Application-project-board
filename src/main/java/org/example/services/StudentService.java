package org.example.services;

import org.example.models.entities.Student;
import org.example.models.entities.Users;

public interface StudentService {
    Student addStudent (Users user);
    void deleteStudent (Users user);
    public Student getStudentByUser(Users user);
}
