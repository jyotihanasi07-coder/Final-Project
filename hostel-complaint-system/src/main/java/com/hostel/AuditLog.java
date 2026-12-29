package com.hostel;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
public class AuditLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public Long complaintId;
    public String actor;
    @Column(length = 1000)
    public String action;
    public LocalDateTime at = LocalDateTime.now();

    public static AuditLog of(Long complaintId, String actor, String action) {
        AuditLog l = new AuditLog();
        l.complaintId = complaintId; l.actor = actor; l.action = action;
        return l;
    }
}
