package com.hostel;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditRepository extends JpaRepository<AuditLog, Long> {
    List<AuditLog> findByComplaintIdOrderByAtAsc(Long complaintId);
}
