# HostelCare - how to run
1. Install JDK 17+, Maven, MySQL Server, and the VS Code "Extension Pack for Java".
2. Start MySQL. In src/main/resources/application.properties set spring.datasource.password.
3. In VS Code: File > Open Folder > hostel-complaint-system, then Terminal > New Terminal.
4. Run: mvn spring-boot:run
5. Open http://localhost:8080/

Pages: / (homepage), /login.html, /dashboard.html. Internet is needed for Bootstrap, icons and fonts.
If port 8080 is busy, change server.port.

## Feedback workflow
Pending > Assigned > In progress > Awaiting feedback (RESOLVED) > Closed.
If the student is not satisfied: Reopened > Assigned > In progress > Awaiting feedback.
Back up hostel_db before the first run.
