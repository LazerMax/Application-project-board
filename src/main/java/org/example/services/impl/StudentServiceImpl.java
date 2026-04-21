package org.example.services.impl;

import lombok.RequiredArgsConstructor;
import org.example.models.entities.Student;
import org.example.models.entities.Users;
import org.example.repository.StudentRepository;
import org.example.services.GroupService;
import org.example.services.StudentService;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class StudentServiceImpl implements StudentService {

    private final StudentRepository studentRepository;
    private final GroupService groupService;

    @Override
    public Student addStudent(Users user) {
        Student student = new Student();
        student.setStudentName(user.getFullName());
        student.setGroup(groupService.getGroupByName(user.getGroupName()));
        student.setUser(user);
        studentRepository.saveAndFlush(student);
        return student;
    }

    @Override
    public Student getStudentByUser(Users user){
        return studentRepository.findByUser(user);
    }

    @Override
    public void deleteStudent(Users user){
        Student student = studentRepository.findByUser(user);

        if(student != null) {
            // Разрываем все связи
            student.setGroup(null);
            student.setProject(null);
            student.setUser(null); // Важно разорвать связь с user!
            studentRepository.save(student);

            // Теперь удаляем студента
            studentRepository.delete(student);
        }
    }
}
