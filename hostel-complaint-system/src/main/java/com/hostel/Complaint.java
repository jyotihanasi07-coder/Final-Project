package com.hostel;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "complaints")
public class Complaint {
    public enum Status { PENDING, ASSIGNED, IN_PROGRESS, RESOLVED, CLOSED, REOPENED }
    public enum Priority { LOW, MEDIUM, HIGH }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String category;
    @Column(length = 1000)
    public String description;
    @Enumerated(EnumType.STRING)
    public Priority priority = Priority.MEDIUM;
    @Enumerated(EnumType.STRING)
    @Column(length = 20, columnDefinition = "varchar(20)")
    public Status status = Status.PENDING;
    @ManyToOne
    public User student;
    @ManyToOne
    public User assignedTo;
    @Column(length = 500)
    public String remarks;
    // stored file name only (server-generated), never sent to the browser
    @JsonIgnore
    public String imagePath;
    public LocalDateTime createdAt = LocalDateTime.now();
    public LocalDateTime updatedAt = LocalDateTime.now();

    @JsonProperty("hasImage")
    public boolean hasImage() { return imagePath != null; }
}
