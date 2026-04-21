package org.example.services;

import org.example.dto.ShowUserInfoDto;

import java.util.List;

public interface UserInfoService {
    public List<ShowUserInfoDto> getAllUsersInfo();
}
