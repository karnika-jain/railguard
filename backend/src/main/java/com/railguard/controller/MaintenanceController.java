package com.railguard.controller;

import com.railguard.model.*;
import com.railguard.repository.MaintenanceTaskRepository;
import com.railguard.repository.RailwayAssetRepository;
import com.railguard.service.AuditService;
import com.railguard.service.PredictiveMaintenanceService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
public class MaintenanceController {

    private final PredictiveMaintenanceService predictiveService;
    private final MaintenanceTaskRepository taskRepo;
    private final RailwayAssetRepository assetRepo;
    private final AuditService auditService;

    public MaintenanceController(
            PredictiveMaintenanceService predictiveService,
            MaintenanceTaskRepository taskRepo,
            RailwayAssetRepository assetRepo,
            AuditService auditService) {
        this.predictiveService = predictiveService;
        this.taskRepo = taskRepo;
        this.assetRepo = assetRepo;
        this.auditService = auditService;
    }

    // --- Module 8: Predictive Maintenance ---
    @GetMapping("/predictive-maintenance")
    public Map<String, Object> getRecommendations() {
        return Map.of(
                "recommendations", predictiveService.generateRecommendations(),
                "disclaimer", "Demonstration-based maintenance prioritization computed from recent sensor trends, risk scores, and ML anomaly frequency. Does not predict exact equipment failure timestamps."
        );
    }

    @PostMapping("/predictive-maintenance/{assetId}/convert")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER','TECHNICIAN')")
    public MaintenanceTask convertRecommendation(
            @PathVariable String assetId,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal UserAccount user) {
        String tech = body != null ? body.get("assignedTechnician") : null;
        return predictiveService.convertToTask(assetId, tech, user != null ? user.getFullName() : "Safety Engineer");
    }

    // --- Module 9: Maintenance Management ---
    @GetMapping("/maintenance")
    public List<MaintenanceTask> listTasks(
            @RequestParam(required = false) MaintenanceStatus status,
            @RequestParam(required = false) MaintenancePriority priority,
            @RequestParam(required = false) String search) {
        return taskRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(t -> status == null || t.getStatus() == status)
                .filter(t -> priority == null || t.getPriority() == priority)
                .filter(t -> search == null || search.isBlank()
                        || t.getTitle().toLowerCase().contains(search.toLowerCase())
                        || t.getAssetName().toLowerCase().contains(search.toLowerCase())
                        || (t.getAssignedTechnician() != null && t.getAssignedTechnician().toLowerCase().contains(search.toLowerCase())))
                .toList();
    }

    @PostMapping("/maintenance")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER','TECHNICIAN')")
    public MaintenanceTask createTask(@RequestBody Map<String, Object> body) {
        String assetId = String.valueOf(body.get("assetId"));
        RailwayAsset asset = assetRepo.findById(assetId)
                .orElseThrow(() -> new NoSuchElementException("Asset not found: " + assetId));

        MaintenanceTask task = new MaintenanceTask();
        task.setId("MNT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        task.setTitle(String.valueOf(body.getOrDefault("title", "Scheduled Inspection: " + asset.getName())));
        task.setDescription(String.valueOf(body.getOrDefault("description", "")));
        task.setAssetId(asset.getId());
        task.setAssetName(asset.getName());
        task.setSectionId(asset.getSectionId());
        task.setCategory(String.valueOf(body.getOrDefault("category", "PREVENTIVE_INSPECTION")));
        task.setPriority(MaintenancePriority.valueOf(String.valueOf(body.getOrDefault("priority", "MEDIUM"))));
        String tech = body.get("assignedTechnician") != null ? String.valueOf(body.get("assignedTechnician")) : "";
        task.setAssignedTechnician(tech);
        task.setStatus(body.containsKey("status")
                ? MaintenanceStatus.valueOf(String.valueOf(body.get("status")))
                : (tech.isBlank() ? MaintenanceStatus.PENDING : MaintenanceStatus.ASSIGNED));
        task.setDueDate(body.containsKey("dueDate") && body.get("dueDate") != null && !String.valueOf(body.get("dueDate")).isBlank()
                ? LocalDate.parse(String.valueOf(body.get("dueDate")))
                : LocalDate.now().plusDays(5));
        task.setChecklistJson(String.valueOf(body.getOrDefault("checklistJson",
                "[{\"item\":\"Verify corridor lockout\",\"done\":false},{\"item\":\"Inspect asset condition\",\"done\":false},{\"item\":\"Record calibration & closeout\",\"done\":false}]")));
        task.setMaintenanceNotes(String.valueOf(body.getOrDefault("maintenanceNotes", "")));
        task.setCreatedAt(Instant.now());
        task.setUpdatedAt(Instant.now());

        MaintenanceTask saved = taskRepo.save(task);
        auditService.log("MAINTENANCE_CREATED", "MAINTENANCE", "Created task " + saved.getId() + " for " + asset.getName());
        return saved;
    }

    @PutMapping("/maintenance/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER','TECHNICIAN')")
    public MaintenanceTask updateTask(@PathVariable String id, @RequestBody Map<String, Object> body) {
        MaintenanceTask task = taskRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Task not found: " + id));
        if (body.containsKey("title")) task.setTitle(String.valueOf(body.get("title")));
        if (body.containsKey("description")) task.setDescription(String.valueOf(body.get("description")));
        if (body.containsKey("category")) task.setCategory(String.valueOf(body.get("category")));
        if (body.containsKey("priority")) task.setPriority(MaintenancePriority.valueOf(String.valueOf(body.get("priority"))));
        if (body.containsKey("assignedTechnician")) task.setAssignedTechnician(String.valueOf(body.get("assignedTechnician")));
        if (body.containsKey("dueDate") && body.get("dueDate") != null && !String.valueOf(body.get("dueDate")).isBlank()) {
            task.setDueDate(LocalDate.parse(String.valueOf(body.get("dueDate"))));
        }
        if (body.containsKey("checklistJson")) task.setChecklistJson(String.valueOf(body.get("checklistJson")));
        if (body.containsKey("maintenanceNotes")) task.setMaintenanceNotes(String.valueOf(body.get("maintenanceNotes")));
        if (body.containsKey("completionRecord")) task.setCompletionRecord(String.valueOf(body.get("completionRecord")));
        if (body.containsKey("status")) {
            MaintenanceStatus st = MaintenanceStatus.valueOf(String.valueOf(body.get("status")));
            task.setStatus(st);
            if (st == MaintenanceStatus.COMPLETED && task.getCompletedAt() == null) {
                task.setCompletedAt(Instant.now());
            } else if (st != MaintenanceStatus.COMPLETED) {
                task.setCompletedAt(null);
            }
        }
        task.setUpdatedAt(Instant.now());
        MaintenanceTask saved = taskRepo.save(task);
        auditService.log("MAINTENANCE_UPDATED", "MAINTENANCE", "Updated task " + id + " (" + saved.getStatus() + ")");
        return saved;
    }

    @DeleteMapping("/maintenance/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER')")
    public Map<String, String> deleteTask(@PathVariable String id) {
        if (!taskRepo.existsById(id)) throw new NoSuchElementException("Task not found: " + id);
        taskRepo.deleteById(id);
        auditService.log("MAINTENANCE_DELETED", "MAINTENANCE", "Deleted task " + id);
        return Map.of("deleted", id);
    }
}
