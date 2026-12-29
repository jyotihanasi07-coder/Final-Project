package com.hostel;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "feedback", uniqueConstraints = @UniqueConstraint(columnNames = {"complaint_id", "attempt"}))
public class Feedback {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne(optional = false) @JoinColumn(name = "complaint_id")
    public Complaint complaint;
    public int attempt;
    public boolean satisfied;
    public Integer rating;
    public String category;
    @Column(length = 1000)
    public String comment;
    @JsonIgnore
    public String imagePath;
    public LocalDateTime createdAt = LocalDateTime.now();
    @JsonProperty("hasImage")
    public boolean hasImage() { return imagePath != null; }
}
