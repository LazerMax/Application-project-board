package org.example.controllers;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.dto.*;
import org.example.models.entities.Users;
import org.example.services.BookingService;
import org.example.services.NotificationService;
import org.example.services.userServices.CurrentUserService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Slf4j
public class BookingController {

    private final BookingService bookingService;
    private final CurrentUserService currentUserService;

    @PostMapping("/book")
    public ResponseEntity<BookingResponse> bookProject(
            @RequestBody BookProjectRequest request) {
        BookingResponse response = bookingService.bookProject(request, currentUserService.getCurrentUser());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/booking/accept/{notificationId}")
    public ResponseEntity<?> acceptBookingInvitation(
            @PathVariable String notificationId) {

        log.info("Пользователь {} принимает приглашение {}", currentUserService.getCurrentUser().getUsername(), notificationId);
        bookingService.acceptBookingInvitation(notificationId, currentUserService.getCurrentUser());
        return ResponseEntity.ok().build();
    }

    @PostMapping("/booking/reject/{notificationId}")
    public ResponseEntity<?> rejectBookingInvitation(
            @PathVariable String notificationId) {

        log.info("Пользователь {} отклоняет приглашение {}", currentUserService.getCurrentUser().getUsername(), notificationId);
        bookingService.rejectBookingInvitation(notificationId, currentUserService.getCurrentUser());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/groups/{groupName}/students")
    public ResponseEntity<GroupStudentsResponse> getGroupStudents(
            @PathVariable String groupName) {

        GroupStudentsResponse response = bookingService.getGroupStudents(groupName, currentUserService.getCurrentUser());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/booking/project/{projectName}/status")
    public ResponseEntity<ProjectBookingStatus> getProjectBookingStatus(
            @PathVariable String projectName) {

        ProjectBookingStatus status = bookingService.getProjectBookingStatus(projectName);
        return ResponseEntity.ok(status);
    }
}