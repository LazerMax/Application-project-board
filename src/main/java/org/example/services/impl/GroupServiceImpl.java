package org.example.services.impl;

import lombok.RequiredArgsConstructor;
import org.example.dto.CreateGroupRequest;
import org.example.dto.ShowGroupDto;
import org.example.models.entities.Group;
import org.example.repository.GroupRepository;
import org.example.services.GroupService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import java.util.stream.Collectors;


@Service
@RequiredArgsConstructor
public class GroupServiceImpl implements GroupService {

    private final GroupRepository groupRepository;

    @Override
    public String getGroupNameById (String id) {
        return groupRepository.findById(id).get().getGroupName();
    }

    @Override
    public void createGroup (CreateGroupRequest createGroupRequest){

        if (existsGroupByName(createGroupRequest.getGroupName())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Группа с названием '" + createGroupRequest.getGroupName() + "' уже существует");
        }

        Group group = new Group();
        group.setGroupName(createGroupRequest.getGroupName());
        group.setStatus(createGroupRequest.isStatus());
        groupRepository.saveAndFlush(group);
    }

    @Override
    public Group getGroupByName (String name){
        return groupRepository.findByGroupName(name).orElseThrow(() -> new UsernameNotFoundException("Группа с таким именем не найдена"));
    }

    @Override
    public boolean existsGroupByName (String name){
        return groupRepository.existsByGroupName(name);
    }

    public ShowGroupDto convertToShowGroupDto(Group group) {
        if (group == null) {
            return null;
        }

        ShowGroupDto dto = new ShowGroupDto();
        dto.setGroupName(group.getGroupName());
        dto.setStudentsNumber(group.getStudents().stream().count());
        dto.setStatus(group.isStatus());
        return dto;
    }

    @Override
    public List<ShowGroupDto> getShowGroupStudentDtoList() {
        List<Group> groups = groupRepository.findAll();

        if (groups == null) {
            return null;
        }
        return groups.stream()
                .map(this::convertToShowGroupDto)
                .collect(Collectors.toList());
    }
}
