package com.hostel;

import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
public class ComplaintController {
    private final ComplaintRepository complaints;
    private final UserRepository users;

    private final Path uploadDir;
    @org.springframework.beans.factory.annotation.Autowired private AuditRepository audit;
    private static final long MAX_IMAGE_BYTES = 5L * 1024 * 1024;

    public ComplaintController(ComplaintRepository complaints, UserRepository users,
                               @Value("${app.upload-dir:uploads}") String dir) throws IOException {
        this.complaints = complaints;
        this.users = users;
        this.uploadDir = Paths.get(dir).toAbsolutePath().normalize();
        Files.createDirectories(this.uploadDir);
    }

    /** Detects the real image type from the first bytes (not from the file name the user sent). */
    private static String detectExt(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return "jpg";
        if (b.length >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "png";
        if (b.length >= 6 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8') return "gif";
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "webp";
        return null;
    }

    private static MediaType mediaFor(String file) {
        String f = file.toLowerCase();
        if (f.endsWith(".png")) return MediaType.IMAGE_PNG;
        if (f.endsWith(".gif")) return MediaType.IMAGE_GIF;
        if (f.endsWith(".webp")) return MediaType.parseMediaType("image/webp");
        return MediaType.IMAGE_JPEG;
    }

    private User me(Authentication a) { return users.findByEmail(a.getName()).filter(u -> !Boolean.FALSE.equals(u.active))
            .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.UNAUTHORIZED)); }

    private ResponseEntity<?> error(int code, String msg) {
        return ResponseEntity.status(code).body(Map.of("error", msg));
    }

    @GetMapping("/complaints/{id}/history")
    public ResponseEntity<?> history(@PathVariable Long id, Authentication a) {
        Complaint c = complaints.findById(id).orElse(null);
        User u = me(a);
        if (c == null) return error(404, "Complaint not found");
        if (u.role != User.Role.ADMIN && !(c.student != null && c.student.id.equals(u.id))
                && !(c.assignedTo != null && c.assignedTo.id.equals(u.id))) return error(403, "Not allowed");
        return ResponseEntity.ok(audit.findByComplaintIdOrderByAtAsc(id));
    }

    @org.springframework.beans.factory.annotation.Autowired private FeedbackRepository feedback;

    // ---------------- FEEDBACK ----------------
    @PostMapping(value = "/student/complaints/{id}/feedback", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<?> giveFeedback(@PathVariable Long id, @RequestParam boolean satisfied,
            @RequestParam(required = false) Integer rating, @RequestParam(required = false) String category,
            @RequestParam(required = false, defaultValue = "") String comment,
            @RequestParam(required = false) MultipartFile image, Authentication a) throws IOException {
        Complaint c = complaints.findById(id).orElse(null);
        User u = me(a);
        if (c == null) return error(404, "Complaint not found");
        if (c.student == null || !c.student.id.equals(u.id)) return error(403, "Only the owner can give feedback");
        if (c.status != Complaint.Status.RESOLVED) return error(409, "Feedback is not open for this complaint");
        if (satisfied && (rating == null || rating < 1 || rating > 5)) return error(400, "Choose 1 to 5 stars");
        if (!satisfied && (comment.isBlank() || category == null || category.isBlank()))
            return error(400, "Choose a reason and explain the problem");
        if (comment.length() > 1000) return error(400, "Keep the comment under 1000 characters");
        Feedback f = new Feedback();
        if (image != null && !image.isEmpty()) {
            byte[] data = image.getBytes();
            String ext = detectExt(data);
            if (data.length > MAX_IMAGE_BYTES || ext == null) return error(400, "Upload a JPG, PNG, GIF or WebP up to 5 MB");
            f.imagePath = UUID.randomUUID() + "." + ext;
            Files.write(uploadDir.resolve(f.imagePath), data);
        }
        f.complaint = c;
        f.attempt = (int) feedback.countByComplaintId(id) + 1;
        f.satisfied = satisfied;
        f.rating = satisfied ? rating : null;
        f.category = category;
        f.comment = comment.trim();
        feedback.save(f);
        c.status = satisfied ? Complaint.Status.CLOSED : Complaint.Status.REOPENED;
        c.updatedAt = LocalDateTime.now();
        complaints.save(c);
        audit.save(AuditLog.of(id, u.name, satisfied ? "Closed: satisfied, " + rating + "/5" : "Reopened: " + category));
        return ResponseEntity.ok(c);
    }

    @GetMapping("/admin/feedback")
    public Map<String, Object> feedbackStats() {
        List<Feedback> all = feedback.findAllByOrderByCreatedAtDesc();
        long yes = all.stream().filter(f -> f.satisfied).count();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("total", all.size());
        out.put("satisfied", yes);
        out.put("unsatisfied", all.size() - yes);
        out.put("percent", all.isEmpty() ? null : Math.round(yes * 100.0 / all.size()));
        out.put("average", all.stream().filter(f -> f.rating != null).mapToInt(f -> f.rating).average().stream().boxed().findFirst().orElse(null));
        out.put("items", all);
        return out;
    }

    @GetMapping("/admin/feedback/{id}/image")
    public ResponseEntity<?> feedbackImage(@PathVariable Long id) throws IOException {
        Feedback f = feedback.findById(id).orElse(null);
        if (f == null || f.imagePath == null) return error(404, "No image");
        return ResponseEntity.ok().contentType(mediaFor(f.imagePath)).header("X-Content-Type-Options", "nosniff")
                .body(Files.readAllBytes(uploadDir.resolve(f.imagePath)));
    }

    // ---------------- STUDENT ----------------
    @PostMapping(value = "/student/complaints", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> create(@RequestParam("category") String cat,
                                    @RequestParam("description") String desc,
                                    @RequestParam(value = "image", required = false) MultipartFile image,
                                    Authentication a) throws IOException {
        if (cat == null || cat.isBlank() || desc == null || desc.isBlank())
            return error(400, "Category and description are required");
        String stored = null;
        if (image != null && !image.isEmpty()) {
            if (image.getSize() > MAX_IMAGE_BYTES) return error(400, "Image must be 5 MB or smaller");
            byte[] data = image.getBytes();
            String ext = detectExt(data);
            if (ext == null) return error(400, "Only JPG, PNG, GIF or WebP images are allowed");
            stored = UUID.randomUUID() + "." + ext;
            Files.write(uploadDir.resolve(stored), data);
        }
        Complaint c = new Complaint();
        c.category = cat;
        c.description = desc.trim();
        c.student = me(a);
        c.imagePath = stored;
        complaints.save(c);
        audit.save(AuditLog.of(c.id, c.student.name, "Complaint submitted"));
        return ResponseEntity.ok(c);
    }

    /** Shows the photo only to the student who raised it, any warden, or the assigned staff member. */
    @GetMapping("/complaints/{id}/image")
    public ResponseEntity<?> image(@PathVariable Long id, Authentication a) throws IOException {
        Complaint c = complaints.findById(id).orElse(null);
        if (c == null || c.imagePath == null) return error(404, "No image for this complaint");
        User u = me(a);
        boolean ok = u.role == User.Role.ADMIN
                || (c.student != null && c.student.id.equals(u.id))
                || (c.assignedTo != null && c.assignedTo.id.equals(u.id));
        if (!ok) return error(403, "You cannot view this image");
        Path f = uploadDir.resolve(c.imagePath).normalize();
        Path old = Paths.get("uploads").toAbsolutePath().resolve(c.imagePath).normalize();
        if (!Files.exists(f) && Files.exists(old)) Files.copy(old, f);
        if (!f.startsWith(uploadDir) || !Files.exists(f)) return error(404, "Image file is missing");
        return ResponseEntity.ok()
                .contentType(mediaFor(c.imagePath))
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(Files.readAllBytes(f));
    }

    @GetMapping("/student/complaints")
    public List<Complaint> myComplaints(Authentication a) {
        return complaints.findByStudentOrderByCreatedAtDesc(me(a));
    }

    // ---------------- ADMIN / WARDEN ----------------
    @GetMapping("/admin/complaints")
    public List<Complaint> all() { return complaints.findAllByOrderByCreatedAtDesc(); }

    @PutMapping("/admin/complaints/{id}/assign")
    public ResponseEntity<?> assign(@PathVariable Long id, @RequestBody Map<String, String> b, Authentication a) {
        Complaint c = complaints.findById(id).orElse(null);
        if (c == null) return error(404, "Complaint not found");
        if (c.status == Complaint.Status.RESOLVED || c.status == Complaint.Status.CLOSED) return error(409, "Waiting for feedback or already closed");
        String sid = b.get("staffId");
        if (sid == null || sid.isBlank()) return error(400, "Please select a staff member");
        User s = users.findById(Long.parseLong(sid)).orElse(null);
        if (s == null || s.role != User.Role.STAFF || Boolean.FALSE.equals(s.active)) return error(400, "Invalid staff member");
        String needed = StaffCategory.DESIGNATION.getOrDefault(c.category, "Support Staff");
        if (!needed.equals(s.specialization)) return error(400, "Choose a " + needed + " for this complaint");
        String verb = c.assignedTo == null ? "Assigned to " : "Reassigned to ";
        c.assignedTo = s;
        c.priority = Complaint.Priority.valueOf(b.getOrDefault("priority", "MEDIUM"));
        c.status = Complaint.Status.ASSIGNED;
        c.updatedAt = LocalDateTime.now();
        audit.save(AuditLog.of(c.id, me(a).name, verb + s.name));
        return ResponseEntity.ok(complaints.save(c));
    }

    @GetMapping("/admin/stats")
    public Map<String, Object> stats() {
        List<Complaint> all = complaints.findAll();
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (Complaint.Status s : Complaint.Status.values()) byStatus.put(s.name(), 0L);
        all.forEach(c -> byStatus.merge(c.status.name(), 1L, Long::sum));
        Map<String, Long> byCategory = all.stream()
                .collect(Collectors.groupingBy(c -> c.category, TreeMap::new, Collectors.counting()));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("total", all.size());
        out.put("byStatus", byStatus);
        out.put("byCategory", byCategory);
        return out;
    }

    // ---------------- MAINTENANCE STAFF ----------------
    @GetMapping("/staff/complaints")
    public List<Complaint> assigned(Authentication a) {
        return complaints.findByAssignedToOrderByCreatedAtDesc(me(a));
    }

    @PutMapping("/staff/complaints/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> b, Authentication a) {
        Complaint c = complaints.findById(id).orElse(null);
        if (c == null) return error(404, "Complaint not found");
        if (c.assignedTo == null || !c.assignedTo.id.equals(me(a).id)) return error(403, "This complaint is not assigned to you");
        if (c.status != Complaint.Status.ASSIGNED && c.status != Complaint.Status.IN_PROGRESS) return error(409, "This complaint cannot be updated now");
        String st = b.getOrDefault("status", "");
        if (!st.equals("IN_PROGRESS") && !st.equals("RESOLVED")) return error(400, "Status must be IN_PROGRESS or RESOLVED");
        c.status = Complaint.Status.valueOf(st);
        c.remarks = b.getOrDefault("remarks", "");
        c.updatedAt = LocalDateTime.now();
        audit.save(AuditLog.of(c.id, me(a).name, "Status " + st + (c.remarks.isBlank() ? "" : ": " + c.remarks)));
        return ResponseEntity.ok(complaints.save(c));
    }
}
