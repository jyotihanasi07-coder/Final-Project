package com.hostel;

import java.util.*;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/staff")
public class StaffController {
    private final UserRepository users;
    private final ComplaintRepository complaints;
    private final AuditRepository audit;
    private final PasswordEncoder encoder;

    public StaffController(UserRepository users, ComplaintRepository complaints, AuditRepository audit, PasswordEncoder encoder) {
        this.users = users; this.complaints = complaints; this.audit = audit; this.encoder = encoder;
    }

    @GetMapping
    public List<User> list() { return users.findByRole(User.Role.STAFF); }

    @PostMapping
    public ResponseEntity<?> add(@RequestBody Map<String, String> b, Authentication a) {
        User u = new User();
        u.role = User.Role.STAFF;
        return save(u, b, a, "Added staff ");
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> edit(@PathVariable Long id, @RequestBody Map<String, String> b, Authentication a) {
        User u = find(id);
        return u == null ? bad("Staff not found") : save(u, b, a, "Edited staff ");
    }

    @PutMapping("/{id}/active")
    public ResponseEntity<?> active(@PathVariable Long id, @RequestBody Map<String, Boolean> b, Authentication a) {
        User u = find(id);
        if (u == null) return bad("Staff not found");
        u.active = Boolean.TRUE.equals(b.get("active"));
        users.save(u);
        audit.save(AuditLog.of(null, a.getName(), (u.active ? "Activated " : "Deactivated ") + u.email));
        return ResponseEntity.ok(u);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id, Authentication a) {
        User u = find(id);
        if (u == null) return bad("Staff not found");
        if (!complaints.findByAssignedToOrderByCreatedAtDesc(u).isEmpty())
            return bad("This staff member has complaint history. Deactivate instead.");
        users.delete(u);
        audit.save(AuditLog.of(null, a.getName(), "Deleted staff " + u.email));
        return ResponseEntity.ok(Map.of("message", "Deleted"));
    }

    private User find(Long id) {
        return users.findById(id).filter(u -> u.role == User.Role.STAFF).orElse(null);
    }

    private ResponseEntity<?> bad(String m) { return ResponseEntity.badRequest().body(Map.of("error", m)); }

    private ResponseEntity<?> save(User u, Map<String, String> b, Authentication a, String what) {
        String name = b.getOrDefault("name", "").trim(), email = b.getOrDefault("email", "").trim().toLowerCase();
        String phone = b.getOrDefault("phone", "").trim(), pw = b.getOrDefault("password", "");
        String spec = b.getOrDefault("specialization", "");
        if (name.isEmpty() || !email.contains("@")) return bad("Enter a name and a valid email");
        if (!phone.matches("[0-9]{10}")) return bad("Phone number must be 10 digits");
        if (!StaffCategory.DESIGNATION.containsValue(spec)) return bad("Choose a designation");
        if ((u.id == null || !pw.isEmpty()) && pw.length() < 6) return bad("Password needs at least 6 characters");
        if (users.findByEmail(email).filter(x -> !x.id.equals(u.id)).isPresent()) return bad("Email already registered");
        u.name = name; u.email = email; u.phone = phone; u.specialization = spec;
        if (!pw.isEmpty()) u.password = encoder.encode(pw);
        users.save(u);
        audit.save(AuditLog.of(null, a.getName(), what + email));
        return ResponseEntity.ok(u);
    }
}
