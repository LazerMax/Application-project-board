package org.example.generator;

import org.example.models.entities.*;
import org.example.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Random;

@Component
public class DataGenerator implements CommandLineRunner {

    private final UsersRepository usersRepository;
    private final StudentRepository studentRepository;
    private final TeacherRepository teacherRepository;
    private final GroupRepository groupRepository;
    private final AdminRepository adminRepository;
    private final ProjectRepository projectRepository;
    private final PasswordEncoder passwordEncoder;
    private final Random random = new Random();

    // Константа для срока годности пароля (90 дней)
    private static final int PASSWORD_VALIDITY_DAYS = 90;

    public DataGenerator(UsersRepository usersRepository,
                         StudentRepository studentRepository,
                         TeacherRepository teacherRepository,
                         GroupRepository groupRepository,
                         AdminRepository adminRepository,
                         ProjectRepository projectRepository,
                         PasswordEncoder passwordEncoder) {
        this.usersRepository = usersRepository;
        this.studentRepository = studentRepository;
        this.teacherRepository = teacherRepository;
        this.groupRepository = groupRepository;
        this.adminRepository = adminRepository;
        this.projectRepository = projectRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) throws Exception {
        // Ждем немного для инициализации БД
        Thread.sleep(1000);

        if(projectRepository.findAll().isEmpty()){
            generateGroups(); // Сначала создаем группы
            generateUsers(); // Затем пользователей с группами
            generateAdmins();
            generateTeachers();
            generateStudents();
            generateProjects(); // Генерируем проекты
            // assignStudentsToProjects(); // УБРАНО: больше не назначаем студентов на проекты автоматически

            System.out.println("\n=== Генерация данных завершена ===");
            System.out.println("Всего пользователей: " + usersRepository.count());
            System.out.println("Всего администраторов: " + adminRepository.count());
            System.out.println("Всего преподавателей: " + teacherRepository.count());
            System.out.println("Всего групп: " + groupRepository.count());
            System.out.println("Всего студентов: " + studentRepository.count());
            System.out.println("Всего проектов: " + projectRepository.count());
            System.out.println("\n⚠️ Студенты НЕ назначены на проекты автоматически.");
            System.out.println("Теперь студенты сами выбирают проекты через систему бронирования.");

        }
    }

    public void generateUsers() {
        System.out.println("=== Начинаем генерацию пользователей ===");

        // Получаем все группы для распределения
        List<Group> allGroups = groupRepository.findAll();
        Optional<Group> noGroup = groupRepository.findByGroupName("Без группы");
        String noGroupName = noGroup.map(Group::getGroupName).orElse("Без группы");

        // Получаем учебные группы (исключая "Без группы")
        List<Group> studyGroups = allGroups.stream()
                .filter(group -> !"Без группы".equals(group.getGroupName()))
                .toList();

        // Если еще нет учебных групп, создадим временную группу для студентов
        if (studyGroups.isEmpty()) {
            System.out.println("⚠ Нет учебных групп. Студенты будут созданы в группе 'Без группы'");
        }

        List<Users> allUsers = List.of(
                // Администраторы (10 пользователей) - добавляем группу "Без группы"
                createUserWithGroup("admin1", "admin123", "admin", "Иван Петров", true, noGroupName),
                createUserWithGroup("admin2", "admin123", "admin", "Мария Сидорова", true, noGroupName),
                createUserWithGroup("admin3", "admin123", "admin", "Алексей Иванов", true, noGroupName),
                createUserWithGroup("admin4", "admin123", "admin", "Елена Кузнецова", true, noGroupName),
                createUserWithGroup("admin5", "admin123", "admin", "Дмитрий Смирнов", true, noGroupName),
                createUserWithGroup("admin6", "admin123", "admin", "Ольга Попова", true, noGroupName),
                createUserWithGroup("admin7", "admin123", "admin", "Сергей Васильев", true, noGroupName),
                createUserWithGroup("admin8", "admin123", "admin", "Анна Новикова", true, noGroupName),
                createUserWithGroup("admin9", "admin123", "admin", "Павел Федоров", true, noGroupName),
                createUserWithGroup("admin10", "admin123", "admin", "Татьяна Морозова", true, noGroupName),

                // Преподаватели (10 пользователей) - добавляем группу "Без группы"
                createUserWithGroup("teacher1", "teacher123", "teacher", "Артем Зайцев", true, noGroupName),
                createUserWithGroup("teacher2", "teacher123", "teacher", "Дарья Орлова", true, noGroupName),
                createUserWithGroup("teacher3", "teacher123", "teacher", "Никита Комаров", true, noGroupName),
                createUserWithGroup("teacher4", "teacher123", "teacher", "Марина Егорова", true, noGroupName),
                createUserWithGroup("teacher5", "teacher123", "teacher", "Владислав Антонов", true, noGroupName),
                createUserWithGroup("teacher6", "teacher123", "teacher", "Алиса Тихонова", true, noGroupName),
                createUserWithGroup("teacher7", "teacher123", "teacher", "Георгий Назаров", true, noGroupName),
                createUserWithGroup("teacher8", "teacher123", "teacher", "Людмила Савельева", true, noGroupName),
                createUserWithGroup("teacher9", "teacher123", "teacher", "Станислав Романов", true, noGroupName),
                createUserWithGroup("teacher10", "teacher123", "teacher", "Валерия Мельникова", true, noGroupName),

                // Студенты (10 пользователей) - временно добавляем в первую доступную группу
                createUserWithGroup("student1", "student123", "student", "Александр Козлов", true,
                        !studyGroups.isEmpty() ? studyGroups.get(0).getGroupName() : noGroupName),
                createUserWithGroup("student2", "student123", "student", "Екатерина Лебедева", true,
                        !studyGroups.isEmpty() ? studyGroups.get(1 % studyGroups.size()).getGroupName() : noGroupName),
                createUserWithGroup("student3", "student123", "student", "Михаил Соколов", true,
                        !studyGroups.isEmpty() ? studyGroups.get(2 % studyGroups.size()).getGroupName() : noGroupName),
                createUserWithGroup("student4", "student123", "student", "Наталья Андреева", true,
                        !studyGroups.isEmpty() ? studyGroups.get(3 % studyGroups.size()).getGroupName() : noGroupName),
                createUserWithGroup("student5", "student123", "student", "Андрей Павлов", true,
                        !studyGroups.isEmpty() ? studyGroups.get(4 % studyGroups.size()).getGroupName() : noGroupName),
                createUserWithGroup("student6", "student123", "student", "Юлия Семенова", true,
                        !studyGroups.isEmpty() ? studyGroups.get(5 % studyGroups.size()).getGroupName() : noGroupName),
                createUserWithGroup("student7", "student123", "student", "Игорь Голубев", true,
                        !studyGroups.isEmpty() ? studyGroups.get(6 % studyGroups.size()).getGroupName() : noGroupName),
                createUserWithGroup("student8", "student123", "student", "Светлана Виноградова", true,
                        !studyGroups.isEmpty() ? studyGroups.get(7 % studyGroups.size()).getGroupName() : noGroupName),
                createUserWithGroup("student9", "student123", "student", "Роман Богданов", true,
                        !studyGroups.isEmpty() ? studyGroups.get(8 % studyGroups.size()).getGroupName() : noGroupName),
                createUserWithGroup("student10", "student123", "student", "Виктория Воробьева", true,
                        !studyGroups.isEmpty() ? studyGroups.get(9 % studyGroups.size()).getGroupName() : noGroupName)
        );

        int createdCount = 0;
        for (Users user : allUsers) {
            if (!usersRepository.existsByUsername(user.getUsername())) {
                usersRepository.save(user);
                System.out.println("✓ Создан пользователь: " + user.getUsername() +
                        " (" + user.getFullName() + ", профиль: " + user.getProfile() +
                        ", группа: " + user.getGroupName() +
                        ", срок пароля до: " + user.getPasswordExpiryDate().toLocalDate() + ")");
                createdCount++;
            }
        }

        if (createdCount == 0) {
            System.out.println("Все пользователи уже существуют в базе.");
        } else {
            System.out.println("Создано новых пользователей: " + createdCount);
        }
        System.out.println("Всего пользователей в базе: " + usersRepository.count());
    }

    public void generateAdmins() {
        System.out.println("\n=== Начинаем генерацию администраторов ===");

        int createdCount = 0;
        // Генерация 10 администраторов (по одному на каждого пользователя-админа)
        for (int i = 1; i <= 10; i++) {
            String username = "admin" + i;
            Optional<Users> user = usersRepository.findByUsername(username);

            if (user.isPresent()) {
                // Проверяем, существует ли уже admin для этого пользователя
                boolean adminExists = adminRepository.findAll().stream()
                        .anyMatch(admin -> admin.getUser() != null && admin.getUser().getUsername().equals(username));

                if (!adminExists) {
                    Admin admin = new Admin();
                    admin.setAdminName(user.get().getFullName());
                    admin.setUser(user.orElse(null));

                    adminRepository.save(admin);
                    System.out.println("✓ Создан администратор: " + admin.getAdminName() +
                            " (username: " + user.get().getUsername() +
                            ", группа: " + user.get().getGroupName() + ")");
                    createdCount++;
                }
            } else {
                System.out.println("⚠ Пользователь " + username + " не найден для создания администратора");
            }
        }

        System.out.println("Создано новых администраторов: " + createdCount);
        System.out.println("Всего администраторов в базе: " + adminRepository.count());
    }

    public void generateTeachers() {
        System.out.println("\n=== Начинаем генерацию преподавателей ===");

        List<String> teacherNames = List.of(
                "Артем Зайцев",
                "Дарья Орлова",
                "Никита Комаров",
                "Марина Егорова",
                "Владислав Антонов",
                "Алиса Тихонова",
                "Георгий Назаров",
                "Людмила Савельева",
                "Станислав Романов",
                "Валерия Мельникова"
        );

        int createdCount = 0;
        // Генерация 10 преподавателей (по одному на каждого пользователя-teacher)
        for (int i = 1; i <= 10; i++) {
            String username = "teacher" + i;
            Optional<Users> user = usersRepository.findByUsername(username);

            if (user.isPresent()) {
                // Проверяем, существует ли уже teacher для этого пользователя
                boolean teacherExists = teacherRepository.findAll().stream()
                        .anyMatch(teacher -> teacher.getUser() != null &&
                                teacher.getUser().getUsername().equals(username));

                if (!teacherExists) {
                    String teacherName = teacherNames.get((i - 1) % teacherNames.size());
                    Teacher teacher = new Teacher();
                    teacher.setTeacherName(teacherName);
                    teacher.setUser(user.orElse(null));

                    teacherRepository.save(teacher);
                    System.out.println("✓ Создан преподаватель: " + teacher.getTeacherName() +
                            " (username: " + user.get().getUsername() +
                            ", группа: " + user.get().getGroupName() + ")");
                    createdCount++;
                }
            } else {
                System.out.println("⚠ Пользователь " + username + " не найден для создания преподавателя");
            }
        }

        System.out.println("Создано новых преподавателей: " + createdCount);
        System.out.println("Всего преподавателей в базе: " + teacherRepository.count());
    }

    public void generateGroups() {
        System.out.println("\n=== Начинаем генерацию групп ===");

        List<String> groupNames = List.of(
                "УВП-1",
                "УВП-2",
                "УВП-3",
                "УВП-4",
                "УВП-5"
        );

        int createdCount = 0;

        // Создаем обычные учебные группы
        for (String groupName : groupNames) {
            if (!groupRepository.existsByGroupName(groupName)) {
                Group group = new Group();
                group.setGroupName(groupName);
                group.setStatus(new Random().nextBoolean());
                groupRepository.save(group);
                System.out.println("✓ Создана группа: " + groupName);
                createdCount++;
            }
        }


        if (createdCount == 0) {
            System.out.println("Все группы уже существуют в базе.");
        } else {
            System.out.println("Создано новых групп: " + createdCount);
        }
        System.out.println("Всего групп в базе: " + groupRepository.count());
    }

    public void generateStudents() {
        System.out.println("\n=== Начинаем генерацию студентов ===");

        List<String> studentNames = List.of(
                "Александр Козлов",
                "Екатерина Лебедева",
                "Михаил Соколов",
                "Наталья Андреева",
                "Андрей Павлов",
                "Юлия Семенова",
                "Игорь Голубев",
                "Светлана Виноградова",
                "Роман Богданов",
                "Виктория Воробьева"
        );

        // Получаем все группы, исключая "Без группы"
        List<Group> studyGroups = groupRepository.findAll().stream()
                .filter(group -> !"Без группы".equals(group.getGroupName()))
                .toList();

        if (studyGroups.isEmpty()) {
            System.out.println("⚠ Нет учебных групп для добавления студентов в таблицу students.");
            System.out.println("Студенты уже созданы в таблице users с группой 'Без группы'.");
            return;
        }

        int createdCount = 0;
        // Генерация 10 студентов (по одному на каждого пользователя-студента)
        for (int i = 1; i <= 10; i++) {
            String username = "student" + i;
            Optional<Users> user = usersRepository.findByUsername(username);

            if (user.isPresent()) {
                // Проверяем, существует ли уже student для этого пользователя
                boolean studentExists = studentRepository.findAll().stream()
                        .anyMatch(student -> student.getUser() != null &&
                                student.getUser().getUsername().equals(username));

                if (!studentExists) {
                    String studentName = studentNames.get((i - 1) % studentNames.size());
                    Student student = new Student();
                    student.setStudentName(studentName);

                    // Распределяем студентов по учебным группам (по кругу)
                    Group group = studyGroups.get((i - 1) % studyGroups.size());
                    student.setGroup(group);
                    student.setUser(user.orElse(null));

                    // НЕ назначаем проект автоматически
                    // student.setProject(null); // по умолчанию и так null

                    studentRepository.save(student);
                    System.out.println("✓ Создан студент: " + student.getStudentName() +
                            " в таблице students, группа: " + group.getGroupName() +
                            " (username: " + user.get().getUsername() +
                            ", группа в users: " + user.get().getGroupName() +
                            ", проект: не назначен)");
                    createdCount++;
                }
            } else {
                System.out.println("⚠ Пользователь " + username + " не найден для создания студента");
            }
        }

        System.out.println("Создано новых студентов: " + createdCount);
        System.out.println("Всего студентов в базе: " + studentRepository.count());
    }

    public void generateProjects() {
        System.out.println("\n=== Начинаем генерацию проектов ===");

        // Получаем всех преподавателей и админов для назначения авторами проектов
        List<Users> potentialAuthors = usersRepository.findAll().stream()
                .filter(user -> "teacher".equals(user.getProfile()) || "admin".equals(user.getProfile()))
                .toList();

        if (potentialAuthors.isEmpty()) {
            System.out.println("⚠ Нет преподавателей или администраторов для создания проектов");
            return;
        }

        // Список возможных проектов с описаниями
        List<ProjectData> projectsData = List.of(
                new ProjectData("Разработка CRM системы", "Разработка", "ACTIVE",
                        "Система управления взаимоотношениями с клиентами для образовательного учреждения. " +
                                "Включает модули учета студентов, планирования занятий и анализа успеваемости."),
                new ProjectData("Мобильное приложение для университета", "Мобильная разработка", "ACTIVE",
                        "Кроссплатформенное приложение для студентов и преподавателей с расписанием, " +
                                "уведомлениями и доступом к учебным материалам."),
                new ProjectData("Веб-сайт факультета", "Веб-разработка", "ACTIVE",
                        "Современный адаптивный веб-сайт с системой управления контентом, " +
                                "новостной лентой и личными кабинетами пользователей."),
                new ProjectData("Система анализа успеваемости", "Аналитика данных", "PLANNED",
                        "Аналитическая платформа для обработки данных об успеваемости студентов " +
                                "с визуализацией результатов и прогнозированием."),
                new ProjectData("Исследование ИИ в образовании", "Искусственный интеллект", "ACTIVE",
                        "Исследовательский проект по применению машинного обучения для " +
                                "персонализации образовательных траекторий студентов."),
                new ProjectData("Библиотека алгоритмов", "Алгоритмы и структуры данных", "COMPLETED",
                        "Разработка интерактивной библиотеки с визуализацией работы алгоритмов " +
                                "и структур данных для учебных целей."),
                new ProjectData("Система тестирования знаний", "Тестирование", "ACTIVE",
                        "Платформа для создания и проведения онлайн-тестов с автоматической " +
                                "проверкой и аналитикой результатов."),
                new ProjectData("Платформа для онлайн-курсов", "Образовательные технологии", "PLANNED",
                        "Полнофункциональная LMS система с поддержкой видео-лекций, " +
                                "интерактивных заданий и форумов."),
                new ProjectData("Игра для изучения программирования", "Геймификация", "ACTIVE",
                        "Образовательная игра с элементами RPG для изучения основ программирования " +
                                "в игровой форме."),
                new ProjectData("Анализ больших данных в науке", "Большие данные", "ACTIVE",
                        "Исследование методов обработки и анализа больших объемов научных данных " +
                                "с использованием распределенных вычислений."),
                new ProjectData("Разработка компилятора", "Системное программирование", "CANCELLED",
                        "Создание учебного компилятора для языка программирования с поддержкой " +
                                "оптимизации и отладки."),
                new ProjectData("Чат-бот для студентов", "ChatBot разработка", "ACTIVE",
                        "Интеллектуальный чат-бот для ответов на часто задаваемые вопросы студентов " +
                                "и помощи в навигации по университетским сервисам."),
                new ProjectData("Система управления проектами", "Управление проектами", "COMPLETED",
                        "Инструмент для планирования и отслеживания студенческих проектов " +
                                "с Kanban-досками и трекингом времени."),
                new ProjectData("Биометрическая система доступа", "Безопасность", "PLANNED",
                        "Система контроля доступа в учебные корпуса с использованием " +
                                "биометрической аутентификации по лицу."),
                new ProjectData("Рекомендательная система", "Машинное обучение", "ACTIVE",
                        "Система рекомендаций учебных материалов и курсов на основе " +
                                "анализа успеваемости и интересов студентов.")
        );

        int createdCount = 0;
        for (int i = 0; i < projectsData.size(); i++) {
            ProjectData data = projectsData.get(i);

            // Проверяем, существует ли уже проект с таким названием
            if (projectRepository.existsByProjectName(data.name())) {
                continue;
            }

            // Выбираем случайного автора из преподавателей/админов
            Users author = potentialAuthors.get(i % potentialAuthors.size());

            // Создаем проект
            Project project = new Project();
            project.setProjectName(data.name());
            project.setDepartment(data.department());
            project.setStatus("admin".equals(author.getProfile()) ? "active" : "pending");
            project.setUser(author);
            project.setDescription(data.description()); // Устанавливаем описание

            projectRepository.save(project);
            System.out.println("✓ Создан проект: " + project.getProjectName() +
                    " (отдел: " + project.getDepartment() +
                    ", статус: " + project.getStatus() +
                    ", автор: " + author.getFullName() +
                    ", описание: " + (data.description().length() > 50 ?
                    data.description().substring(0, 50) + "..." : data.description()) + ")");
            createdCount++;
        }

        if (createdCount == 0) {
            System.out.println("Все проекты уже существуют в базе.");
        } else {
            System.out.println("Создано новых проектов: " + createdCount);
        }
        System.out.println("Всего проектов в базе: " + projectRepository.count());
    }

    // МЕТОД assignStudentsToProjects ПОЛНОСТЬЮ УДАЛЕН

    private Users createUser(String username, String rawPassword,
                             String profile, String fullName, boolean enabled) {
        Users user = new Users();
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setProfile(profile);
        user.setFullName(fullName);
        user.setEnabled(enabled);

        // Устанавливаем срок годности пароля (90 дней от текущей даты)
        user.setPasswordExpiryDate(LocalDateTime.now().plusDays(PASSWORD_VALIDITY_DAYS));

        return user;
    }

    private Users createUserWithGroup(String username, String rawPassword,
                                      String profile, String fullName, boolean enabled, String groupName) {
        Users user = createUser(username, rawPassword, profile, fullName, enabled);
        user.setGroupName(groupName); // Устанавливаем группу
        return user;
    }

    // Вспомогательный класс для хранения данных проектов
    private record ProjectData(String name, String department, String status, String description) {
        // Для обратной совместимости (если где-то используется без описания)
        ProjectData(String name, String department, String status) {
            this(name, department, status, "Описание проекта " + name);
        }
    }
}