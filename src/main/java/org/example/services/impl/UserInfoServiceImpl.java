package org.example.services.impl;

import lombok.RequiredArgsConstructor;
import org.example.dto.ShowUserInfoDto;
import org.example.repository.UserInfoRepository;
import org.example.services.GroupService;
import org.example.services.UserInfoService;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UserInfoServiceImpl implements UserInfoService {

    private final UserInfoRepository userInfoRepository;
    private final GroupService groupService;

    @Override
    public List<ShowUserInfoDto> getAllUsersInfo() {
        List<ShowUserInfoDto> users = userInfoRepository.findAllUsersWithGroup();

        // Обработка для студентов (получение названия группы)
        return users.stream()
                .map(user -> {
                    if ("student".equals(user.getProfile()) && user.getGroup() != null) {
                        user.setGroup(groupService.getGroupNameById(user.getGroup()));
                    }
                    return user;
                })
                .collect(Collectors.toList());
    }
}