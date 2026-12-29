package com.hostel;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthenticationManager authManager;
    private final UserRepository users;
    private final PasswordEncoder encoder;

    public AuthController(AuthenticationManager authManager, UserRepository users, PasswordEncoder encoder) {
        this.authManager = authManager;
        this.users = users;
        this.encoder = encoder;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> b) {
        String name = b.getOrDefault("name", "").trim();
        String email = b.getOrDefault("email", "").trim().toLowerCase();
        String pw = b.getOrDefault("password", "");
        if (name.isEmpty() || email.isEmpty() || pw.length() < 6)
            return ResponseEntity.badRequest().body(Map.of("error", "Name, email and a password of at least 6 characters are required"));
        if (users.findByEmail(email).isPresent())
            return ResponseEntity.badRequest().body(Map.of("error", "Email already registered"));
        String requestedRole = b.getOrDefault("role", "STUDENT").trim().toUpperCase();
        final User.Role role;
        try {
            role = User.Role.valueOf(requestedRole);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", "Choose Student, Warden or Maintenance Staff"));
        }
        String usn = b.getOrDefault("usn", "").trim().toUpperCase();
        if (role == User.Role.STUDENT && !usn.matches("2BA2[3-6][A-Z]{2}[0-9]{3}"))
            return ResponseEntity.badRequest().body(Map.of("error", "Enter a valid USN, e.g. 2BA24IS040 (2BA, 23 to 26, two letters, three digits)"));
        User u = new User();
        u.name = name;
        u.email = email;
        u.password = encoder.encode(pw);
        u.role = role;
        if (role == User.Role.STUDENT) {
            u.usn = usn;
            u.roomNo = b.getOrDefault("roomNo", "").trim();
        }
        if (role == User.Role.STAFF) {
            String spec = b.getOrDefault("specialization", "").trim();
            if (!StaffCategory.DESIGNATION.containsValue(spec))
                return ResponseEntity.badRequest().body(Map.of("error", "Choose your designation"));
            u.specialization = spec;
        }
        users.save(u);
        return ResponseEntity.ok(Map.of("message", "Account created successfully. Please login."));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> b, HttpServletRequest req) {
        try {
            String email = b.getOrDefault("email", "").trim().toLowerCase();
            Authentication auth = authManager.authenticate(
                    new UsernamePasswordAuthenticationToken(email, b.getOrDefault("password", "")));
            SecurityContext ctx = SecurityContextHolder.createEmptyContext();
            ctx.setAuthentication(auth);
            SecurityContextHolder.setContext(ctx);
            req.getSession(true).setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, ctx);
            return ResponseEntity.ok(users.findByEmail(email).get());
        } catch (AuthenticationException e) {
            return ResponseEntity.status(401).body(Map.of("error", "Invalid email or password"));
        }
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(Authentication a) {
        if (a == null || a instanceof AnonymousAuthenticationToken) return ResponseEntity.status(401).build();
        User u = users.findByEmail(a.getName()).orElse(null);
        if (u == null) return ResponseEntity.status(401).build();
        return ResponseEntity.ok(u);
    }

    @PostMapping("/logout")
    public Map<String, String> logout(HttpServletRequest req) {
        var s = req.getSession(false);
        if (s != null) s.invalidate();
        SecurityContextHolder.clearContext();
        return Map.of("message", "Logged out");
    }
}
