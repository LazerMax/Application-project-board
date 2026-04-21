package org.example.models.entities;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;

import java.sql.Types;
import java.time.LocalDateTime;

@Entity
@Table(name = "notifications")
public class Notification extends BaseEntity {

    @Lob
    private String message;

    @Column(nullable = false, length = 50)
    private String type;

    @Column(nullable = false)
    private boolean read = false;

    @Column(name = "username", nullable = false, length = 100)
    private String username;

    @Lob
    @Column(name = "project_name")
    private String projectName;

    @Column(name = "project_id")
    private String projectId;

    @Column(name = "student_id")
    private String studentId;

    @Lob
    @Column(name = "student_name", columnDefinition = "TEXT")
    private String studentName;

    @Lob
    @Column(name = "group_name", columnDefinition = "TEXT")
    private String groupName;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Lob
    @Column(name = "action_url", columnDefinition = "TEXT")
    private String actionUrl;

    @Column(name = "additional_data")
    @JdbcTypeCode(Types.LONGVARCHAR) // Это скажет Hibernate использовать TEXT/CLOB максимально надежно
    private String additionalData;

    @Column(name = "status")
    private String status;

    // Конструкторы
    public Notification() {
    }

    public Notification(String message, String type, String username, String projectName) {
        this.message = message;
        this.type = type;
        this.username = username;
        this.projectName = projectName;
        this.createdAt = LocalDateTime.now();
        this.read = false;
        this.status = "pending";
    }

    // Геттеры и сеттеры
    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public boolean isRead() {
        return read;
    }

    public void setRead(boolean read) {
        this.read = read;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getProjectName() {
        return projectName;
    }

    public void setProjectName(String projectName) {
        this.projectName = projectName;
    }

    public String getProjectId() {
        return projectId;
    }

    public void setProjectId(String projectId) {
        this.projectId = projectId;
    }

    public String getStudentId() {
        return studentId;
    }

    public void setStudentId(String studentId) {
        this.studentId = studentId;
    }

    public String getStudentName() {
        return studentName;
    }

    public void setStudentName(String studentName) {
        this.studentName = studentName;
    }

    public String getGroupName() {
        return groupName;
    }

    public void setGroupName(String groupName) {
        this.groupName = groupName;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public String getActionUrl() {
        return actionUrl;
    }

    public void setActionUrl(String actionUrl) {
        this.actionUrl = actionUrl;
    }

    public String getAdditionalData() {
        return additionalData;
    }

    public void setAdditionalData(String additionalData) {
        this.additionalData = additionalData;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    @Override
    public String toString() {
        return "Notification{" +
                "id='" + getId() + '\'' +
                ", message='" + message + '\'' +
                ", type='" + type + '\'' +
                ", read=" + read +
                ", username='" + username + '\'' +
                ", projectName='" + projectName + '\'' +
                ", createdAt=" + createdAt +
                ", status='" + status + '\'' +
                '}';
    }
}