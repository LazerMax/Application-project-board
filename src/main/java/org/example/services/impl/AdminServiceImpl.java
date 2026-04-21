package org.example.services.impl;

import lombok.RequiredArgsConstructor;
import org.example.models.entities.Admin;
import org.example.models.entities.Users;
import org.example.repository.AdminRepository;
import org.example.services.AdminService;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AdminServiceImpl implements AdminService {

    private final AdminRepository adminRepository;

    @Override
    public Admin addAdmin(Users user) {
        Admin admin = new Admin();
        admin.setAdminName(user.getFullName());
        admin.setUser(user);
        adminRepository.saveAndFlush(admin);
        return admin;
    }

    @Override
    public void deleteAdmin(Users user){
        Admin admin = adminRepository.findByUser(user);

        if(admin != null) {
            admin.setUser(null); // Важно разорвать связь с user!
            adminRepository.save(admin);
            adminRepository.delete(admin);
        }
    }
}
