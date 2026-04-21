package org.example.services;

import org.example.dto.CreateGroupRequest;
import org.example.dto.ShowGroupDto;
import org.example.models.entities.Group;
import java.util.List;

public interface GroupService {
    String getGroupNameById (String id);

    void createGroup (CreateGroupRequest createGroupRequest);

    Group getGroupByName (String name);

    boolean existsGroupByName (String name);

    List<ShowGroupDto> getShowGroupStudentDtoList();
}
