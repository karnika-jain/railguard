package com.railguard.controller;

import com.railguard.model.Role;
import com.railguard.model.UserAccount;
import com.railguard.repository.UserAccountRepository;
import com.railguard.security.JwtService;
import com.railguard.service.AuditService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api")
public class AuthController {

    private final UserAccountRepository userRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditService auditService;

    public AuthController(UserAccountRepository userRepo, PasswordEncoder passwordEncoder,
                          JwtService jwtService, AuditService auditService) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.auditService = auditService;
    }

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}
    public record RegisterRequest(@NotBlank @Email String email, @NotBlank String fullName,
                                  @NotBlank String password, String department) {}
    public record RoleUpdateRequest(Role role, Boolean active) {}

    @PostMapping("/auth/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest req) {
        UserAccount user = userRepo.findByEmailIgnoreCase(req.email())
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));
        if (!user.isActive() || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password");
        }
        String token = jwtService.generateToken(user.getEmail(), user.getRole().name(), user.getFullName());
        auditService.logAs(user.getEmail(), "USER_LOGIN", "AUTH", "Authenticated with role " + user.getRole());
        return ResponseEntity.ok(Map.of(
                "token", token,
                "user", toUserDto(user)
        ));
    }

    @PostMapping("/auth/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest req) {
        if (userRepo.existsByEmailIgnoreCase(req.email())) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }
        UserAccount user = new UserAccount(
                req.email().trim().toLowerCase(),
                req.fullName().trim(),
                passwordEncoder.encode(req.password()),
                Role.VIEWER,
                req.department() != null && !req.department().isBlank() ? req.department() : "Operations"
        );
        userRepo.save(user);
        String token = jwtService.generateToken(user.getEmail(), user.getRole().name(), user.getFullName());
        auditService.logAs(user.getEmail(), "USER_REGISTERED", "AUTH", "New viewer account registered");
        return ResponseEntity.ok(Map.of("token", token, "user", toUserDto(user)));
    }

    @GetMapping("/auth/me")
    public ResponseEntity<?> me(@AuthenticationPrincipal UserAccount user) {
        if (user == null) return ResponseEntity.status(401).body(Map.of("error", "Not authenticated"));
        return ResponseEntity.ok(toUserDto(user));
    }

    @GetMapping("/auth/demo-accounts")
    public List<Map<String, String>> demoAccounts() {
        return List.of(
                Map.of("role", "ADMIN", "email", "admin@railguard.io", "password", "Admin@123", "name", "Aarav Mehta"),
                Map.of("role", "SAFETY_ENGINEER", "email", "engineer@railguard.io", "password", "Engineer@123", "name", "Priya Nair"),
                Map.of("role", "TECHNICIAN", "email", "tech@railguard.io", "password", "Tech@123", "name", "Rohan Sharma"),
                Map.of("role", "VIEWER", "email", "viewer@railguard.io", "password", "Viewer@123", "name", "Kavya Iyer")
        );
    }

    @GetMapping("/users")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Map<String, Object>> listUsers() {
        return userRepo.findAll().stream().map(this::toUserDto).toList();
    }

    @PatchMapping("/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> updateUser(@PathVariable Long id, @RequestBody RoleUpdateRequest req) {
        UserAccount user = userRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("User not found: " + id));
        if (req.role() != null) user.setRole(req.role());
        if (req.active() != null) user.setActive(req.active());
        userRepo.save(user);
        auditService.log("USER_UPDATED", "ADMIN", "Updated role/status for " + user.getEmail());
        return toUserDto(user);
    }

    private Map<String, Object> toUserDto(UserAccount u) {
        return Map.of(
                "id", u.getId(),
                "email", u.getEmail(),
                "fullName", u.getFullName(),
                "role", u.getRole().name(),
                "department", u.getDepartment() != null ? u.getDepartment() : "",
                "active", u.isActive(),
                "createdAt", u.getCreatedAt().toString()
        );
    }
}
