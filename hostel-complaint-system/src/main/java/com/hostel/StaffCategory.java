package com.hostel;

import java.util.Map;

/** Which staff designation handles each complaint category. */
public final class StaffCategory {
    public static final Map<String, String> DESIGNATION = Map.of(
            "Electricity", "Electrician",
            "Water Supply", "Plumber",
            "Food", "Mess Supervisor",
            "Cleanliness", "Housekeeping",
            "Wi-Fi", "Network Technician",
            "Furniture", "Carpenter",
            "Room Maintenance", "Maintenance Technician",
            "Other", "General Maintenance");

    private StaffCategory() {}
}
