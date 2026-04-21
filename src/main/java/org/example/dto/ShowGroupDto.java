package org.example.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.example.models.entities.Student;

import java.util.Set;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ShowGroupDto {
    private String groupName;
    private Long studentsNumber;
    private boolean status;
}