package org.example.models.enums;

public enum ProjectStatus {
    PENDING("pending"),      // Ожидает подтверждения
    ACTIVE("active"),        // Активный
    COMPLETED("completed"),  // Завершенный
    CANCELLED("cancelled"),  // Отмененный
    REJECTED("rejected");    // Отклоненный

    private final String value;

    ProjectStatus(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    public static ProjectStatus fromString(String value) {
        if (value == null) return null;

        for (ProjectStatus status : ProjectStatus.values()) {
            if (status.value.equalsIgnoreCase(value)) {
                return status;
            }
        }

        throw new IllegalArgumentException(
                String.format("Неверный статус проекта: '%s'. Допустимые значения: %s",
                        value,
                        String.join(", ",
                                PENDING.getValue(),
                                ACTIVE.getValue(),
                                COMPLETED.getValue(),
                                CANCELLED.getValue(),
                                REJECTED.getValue())
                )
        );
    }

    public static boolean isValidStatus(String status) {
        if (status == null) return false;
        for (ProjectStatus s : ProjectStatus.values()) {
            if (s.getValue().equalsIgnoreCase(status)) {
                return true;
            }
        }
        return false;
    }
}