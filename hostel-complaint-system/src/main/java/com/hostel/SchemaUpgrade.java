package com.hostel;

import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Older databases store status as a MySQL ENUM, which rejects the new values. Data is kept. */
@Component
public class SchemaUpgrade implements CommandLineRunner {
    private final JdbcTemplate db;
    public SchemaUpgrade(JdbcTemplate db) { this.db = db; }
    @Override
    public void run(String... args) { db.execute("ALTER TABLE complaints MODIFY status VARCHAR(20)"); }
}
