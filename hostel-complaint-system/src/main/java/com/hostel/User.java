package com.hostel;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "users")
public class User {
    public enum Role { STUDENT, ADMIN, STAFF }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String name;
    @Column(unique = true, nullable = false)
    public String email;
    @JsonIgnore @Column(nullable = false)
    public String password;
    @Enumerated(EnumType.STRING)
    public Role role;
    public String usn;
    public String roomNo;
    public String phone;
    public Boolean active = true;
    public String specialization;   // for maintenance staff
}
