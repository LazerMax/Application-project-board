package org.example.config;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.transaction.Transactional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
@Slf4j
public class DatabaseInitializer implements ApplicationRunner {

    @PersistenceContext
    private EntityManager entityManager;

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        log.info("Проверка и обновление схемы базы данных...");

        try {
            // Изменяем типы полей на TEXT
            String[] alterQueries = {
                    "ALTER TABLE notifications ALTER COLUMN additional_data TYPE TEXT",
                    "ALTER TABLE notifications ALTER COLUMN message TYPE TEXT",
                    "ALTER TABLE notifications ALTER COLUMN project_name TYPE TEXT",
                    "ALTER TABLE notifications ALTER COLUMN student_name TYPE TEXT",
                    "ALTER TABLE notifications ALTER COLUMN group_name TYPE TEXT",
                    "ALTER TABLE notifications ALTER COLUMN action_url TYPE TEXT"
            };

            for (String query : alterQueries) {
                try {
                    entityManager.createNativeQuery(query).executeUpdate();
                    log.info("Выполнено: {}", query);
                } catch (Exception e) {
                    log.warn("Не удалось выполнить: {} - {}", query, e.getMessage());
                }
            }

            log.info("Обновление схемы завершено");
        } catch (Exception e) {
            log.error("Ошибка при инициализации базы данных: {}", e.getMessage());
        }
    }
}