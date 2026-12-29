package com.hostel;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComplaintRepository extends JpaRepository<Complaint, Long> {
    List<Complaint> findByStudentOrderByCreatedAtDesc(User student);
    List<Complaint> findByAssignedToOrderByCreatedAtDesc(User staff);
    List<Complaint> findAllByOrderByCreatedAtDesc();
}
