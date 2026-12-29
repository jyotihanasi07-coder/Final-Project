package com.hostel;

import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Creates one maintenance staff account per complaint category, if missing. */
@Component
public class DataSeeder implements CommandLineRunner {
    private final UserRepository users;
    private final PasswordEncoder encoder;

    public DataSeeder(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    @Override
    public void run(String... args) {
        var old = java.util.Map.of("IT Support", "Network Technician", "Technician", "Maintenance Technician", "Support Staff", "General Maintenance");
        for (User u : users.findByRole(User.Role.STAFF))
            if (u.specialization != null && old.containsKey(u.specialization)) { u.specialization = old.get(u.specialization); users.save(u); }
        if (!users.findByRole(User.Role.STAFF).isEmpty()) return;
        seed("Ramesh Kumar", "electrician@hostel.com", "Electrician", "staff123");
        seed("Suresh Patil", "plumber@hostel.com", "Plumber", "staff123");
        seed("Suresh Patil", "mess@hostel.com", "Mess Supervisor", "Food@123");
        seed("Priya Sharma", "housekeeping@hostel.com", "Housekeeping", "Clean@123");
        seed("Rahul Verma", "itsupport@hostel.com", "Network Technician", "Wifi@123");
        seed("Ramesh Kumar", "carpenter@hostel.com", "Carpenter", "Furn@123");
        seed("Amit Kumar", "technician@hostel.com", "Maintenance Technician", "Maint@123");
        seed("Sanjay Rao", "support@hostel.com", "General Maintenance", "Support@123");
    }

    private void seed(String name, String email, String designation, String password) {
        if (users.findByEmail(email).isPresent()) return;
        User u = new User();
        u.name = name;
        u.email = email;
        u.password = encoder.encode(password);
        u.role = User.Role.STAFF;
        u.specialization = designation;
        users.save(u);
    }
}
