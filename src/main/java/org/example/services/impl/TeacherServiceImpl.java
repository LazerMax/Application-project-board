package org.example.services.impl;

import lombok.RequiredArgsConstructor;
import org.example.models.entities.Teacher;
import org.example.models.entities.Users;
import org.example.repository.TeacherRepository;
import org.example.services.TeacherService;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class TeacherServiceImpl implements TeacherService {

    private final TeacherRepository teacherRepository;

    @Override
    public Teacher addTeacher(Users user) {
        Teacher teacher = new Teacher();
        teacher.setTeacherName(user.getFullName());
        teacher.setUser(user);
        teacherRepository.saveAndFlush(teacher);
        return teacher;
    }

    @Override
    public void deleteTeacher(Users user){
        Teacher teacher = teacherRepository.findByUser(user);

        if(teacher != null) {
            teacher.setUser(null); // Важно разорвать связь с user!
            teacherRepository.save(teacher);
            teacherRepository.delete(teacher);
        }
    }
}
