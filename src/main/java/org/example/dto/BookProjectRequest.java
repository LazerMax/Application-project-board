package org.example.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BookProjectRequest {
    private String projectId;
    private String projectName;
    private String teacherUsername;
    private String groupName;
    private List<String> studentIds;
}
