package org.example.services;

import org.example.dto.*;
import org.example.models.entities.Users;

public interface BookingService {
    BookingResponse bookProject(BookProjectRequest request, Users currentUser);
    void acceptBookingInvitation(String notificationId, Users currentUser);
    GroupStudentsResponse getGroupStudents(String groupName, Users currentUser);
    void rejectBookingInvitation(String notificationId, Users currentUser);
    ProjectBookingStatus getProjectBookingStatus(String projectName);
}