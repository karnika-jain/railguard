package com.railguard.controller;

import com.railguard.model.*;
import com.railguard.repository.AlertRepository;
import com.railguard.repository.IncidentRepository;
import com.railguard.repository.RailwayAssetRepository;
import com.railguard.service.AlertAndIncidentService;
import com.railguard.service.AuditService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api")
public class AlertIncidentController {

    private final AlertRepository alertRepo;
    private final IncidentRepository incidentRepo;
    private final RailwayAssetRepository assetRepo;
    private final AlertAndIncidentService alertService;
    private final AuditService auditService;

    public AlertIncidentController(
            AlertRepository alertRepo,
            IncidentRepository incidentRepo,
            RailwayAssetRepository assetRepo,
            AlertAndIncidentService alertService,
            AuditService auditService) {
        this.alertRepo = alertRepo;
        this.incidentRepo = incidentRepo;
        this.assetRepo = assetRepo;
        this.alertService = alertService;
        this.auditService = auditService;
    }

    @GetMapping("/alerts")
    public List<Alert> listAlerts(
            @RequestParam(required = false) AlertStatus status,
            @RequestParam(required = false) AlertSeverity severity,
            @RequestParam(required = false) String search) {
        return alertRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(a -> status == null || a.getStatus() == status)
                .filter(a -> severity == null || a.getSeverity() == severity)
                .filter(a -> search == null || search.isBlank()
                        || a.getAssetName().toLowerCase().contains(search.toLowerCase())
                        || a.getId().toLowerCase().contains(search.toLowerCase())
                        || a.getTriggeringSensor().toLowerCase().contains(search.toLowerCase()))
                .toList();
    }

    @PostMapping("/alerts/{id}/acknowledge")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER','TECHNICIAN')")
    public Alert acknowledgeAlert(@PathVariable String id, @AuthenticationPrincipal UserAccount user) {
        return alertService.acknowledgeAlert(id, user != null ? user.getFullName() : "Operator");
    }

    @PostMapping("/alerts/{id}/resolve")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER','TECHNICIAN')")
    public Alert resolveAlert(@PathVariable String id, @AuthenticationPrincipal UserAccount user) {
        return alertService.resolveAlert(id, user != null ? user.getFullName() : "Operator");
    }

    @PostMapping("/alerts/{id}/escalate")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER')")
    public Incident escalateToIncident(@PathVariable String id, @AuthenticationPrincipal UserAccount user) {
        return alertService.createIncidentFromAlert(id, user != null ? user.getFullName() : "Safety Engineer");
    }

    @GetMapping("/incidents")
    public List<Incident> listIncidents(
            @RequestParam(required = false) IncidentStatus status,
            @RequestParam(required = false) AlertSeverity severity,
            @RequestParam(required = false) String search) {
        return incidentRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(i -> status == null || i.getStatus() == status)
                .filter(i -> severity == null || i.getSeverity() == severity)
                .filter(i -> search == null || search.isBlank()
                        || i.getTitle().toLowerCase().contains(search.toLowerCase())
                        || i.getAssetName().toLowerCase().contains(search.toLowerCase())
                        || i.getId().toLowerCase().contains(search.toLowerCase()))
                .toList();
    }

    @PostMapping("/incidents")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER')")
    public Incident createIncident(@RequestBody Map<String, Object> body) {
        String assetId = String.valueOf(body.get("assetId"));
        RailwayAsset asset = assetRepo.findById(assetId)
                .orElseThrow(() -> new NoSuchElementException("Asset not found: " + assetId));
        Incident inc = new Incident();
        inc.setId("INC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        inc.setTitle(String.valueOf(body.getOrDefault("title", "Manual Safety Incident: " + asset.getName())));
        inc.setDescription(String.valueOf(body.getOrDefault("description", "")));
        inc.setAssetId(asset.getId());
        inc.setAssetName(asset.getName());
        inc.setSectionId(asset.getSectionId());
        inc.setSeverity(AlertSeverity.valueOf(String.valueOf(body.getOrDefault("severity", "HIGH"))));
        inc.setStatus(IncidentStatus.OPEN);
        inc.setAssignedInvestigator(String.valueOf(body.getOrDefault("assignedInvestigator", "Priya Nair")));
        inc.setInvestigationNotes(String.valueOf(body.getOrDefault("investigationNotes", "Initial incident report opened.")));
        inc.setCreatedAt(Instant.now());
        inc.setUpdatedAt(Instant.now());
        Incident saved = incidentRepo.save(inc);
        auditService.log("INCIDENT_CREATED", "INCIDENTS", "Created incident " + saved.getId());
        return saved;
    }

    @PatchMapping("/incidents/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER','TECHNICIAN')")
    public Incident updateIncident(@PathVariable String id, @RequestBody Map<String, Object> body) {
        Incident inc = incidentRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Incident not found: " + id));
        if (body.containsKey("status")) {
            IncidentStatus st = IncidentStatus.valueOf(String.valueOf(body.get("status")));
            inc.setStatus(st);
            if (st == IncidentStatus.RESOLVED && inc.getResolvedAt() == null) {
                inc.setResolvedAt(Instant.now());
            }
        }
        if (body.containsKey("assignedInvestigator")) {
            inc.setAssignedInvestigator(String.valueOf(body.get("assignedInvestigator")));
        }
        if (body.containsKey("investigationNotes")) {
            inc.setInvestigationNotes(String.valueOf(body.get("investigationNotes")));
        }
        if (body.containsKey("resolutionNotes")) {
            inc.setResolutionNotes(String.valueOf(body.get("resolutionNotes")));
        }
        inc.setUpdatedAt(Instant.now());
        Incident saved = incidentRepo.save(inc);
        auditService.log("INCIDENT_UPDATED", "INCIDENTS", "Updated incident " + id + " -> " + saved.getStatus());
        return saved;
    }
}
