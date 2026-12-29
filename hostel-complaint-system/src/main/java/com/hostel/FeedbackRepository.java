package com.hostel;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FeedbackRepository extends JpaRepository<Feedback, Long> {
    long countByComplaintId(Long complaintId);
    List<Feedback> findAllByOrderByCreatedAtDesc();
}
