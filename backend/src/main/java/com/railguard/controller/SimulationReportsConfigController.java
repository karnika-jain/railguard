package com.railguard.controller;

import com.railguard.model.*;
import com.railguard.repository.*;
import com.railguard.service.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api")
public class SimulationReportsConfigController {

    private final SystemConfigService configService;
    private final SimulationEngineService simulationEngine;
    private final RailwayAssetRepository assetRepo;
    private final AlertRepository alertRepo;
    private final IncidentRepository incidentRepo;
    private final MaintenanceTaskRepository taskRepo;
    private final AuditService auditService;
    private final MlClientService mlClientService;

    @Value("${railguard.database.mode:H2_PERSISTENT_LOCAL}")
    private String dbMode;

    public SimulationReportsConfigController(
            SystemConfigService configService,
            SimulationEngineService simulationEngine,
            RailwayAssetRepository assetRepo,
            AlertRepository alertRepo,
            IncidentRepository incidentRepo,
            MaintenanceTaskRepository taskRepo,
            AuditService auditService,
            MlClientService mlClientService) {
        this.configService = configService;
        this.simulationEngine = simulationEngine;
        this.assetRepo = assetRepo;
        this.alertRepo = alertRepo;
        this.incidentRepo = incidentRepo;
        this.taskRepo = taskRepo;
        this.auditService = auditService;
        this.mlClientService = mlClientService;
    }

    // --- Module 10: Simulation Control Centre ---
    @GetMapping("/simulation/status")
    public Map<String, Object> getSimulationStatus() {
        SystemConfig cfg = configService.getConfig();
        List<Map<String, String>> scenarios = Arrays.stream(SimulationScenario.values())
                .map(s -> Map.of(
                        "code", s.name(),
                        "label", s.getLabel(),
                        "description", s.getDescription()
                ))
                .toList();

        return Map.of(
                "running", cfg.isSimulationRunning(),
                "intervalMs", cfg.getSimulationIntervalMs(),
                "activeScenario", cfg.getActiveScenario().name(),
                "scenarioLabel", cfg.getActiveScenario().getLabel(),
                "scenarioIntensity", cfg.getScenarioIntensity(),
                "targetSectionId", cfg.getTargetSectionId() != null ? cfg.getTargetSectionId() : "",
                "targetAssetId", cfg.getTargetAssetId() != null ? cfg.getTargetAssetId() : "",
                "lastTickAt", simulationEngine.getLastSimulationTickAt().toString(),
                "totalTicks", simulationEngine.getTotalTicksExecuted(),
                "scenarios", scenarios
        );
    }

    @PostMapping("/simulation/toggle")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER','TECHNICIAN')")
    public SystemConfig toggleSimulation(@RequestBody Map<String, Boolean> body, @AuthenticationPrincipal UserAccount user) {
        boolean running = Boolean.TRUE.equals(body.get("running"));
        return simulationEngine.setSimulationRunning(running, user != null ? user.getFullName() : "Operator");
    }

    @PostMapping("/simulation/scenario")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER')")
    public SystemConfig activateScenario(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserAccount user) {
        SimulationScenario scenario = SimulationScenario.valueOf(String.valueOf(body.getOrDefault("scenario", "NORMAL")));
        double intensity = body.containsKey("intensity") ? ((Number) body.get("intensity")).doubleValue() : 1.0;
        String targetSection = body.get("targetSectionId") != null ? String.valueOf(body.get("targetSectionId")) : null;
        String targetAsset = body.get("targetAssetId") != null ? String.valueOf(body.get("targetAssetId")) : null;
        Integer intervalMs = body.containsKey("intervalMs") && body.get("intervalMs") != null
                ? ((Number) body.get("intervalMs")).intValue() : null;
        return simulationEngine.activateScenario(scenario, intensity, targetSection, targetAsset, intervalMs,
                user != null ? user.getFullName() : "Safety Engineer");
    }

    @PostMapping("/simulation/tick")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER','TECHNICIAN')")
    public Map<String, Object> tickNow() {
        List<SensorReading> readings = simulationEngine.executeManualTick();
        return Map.of("generatedCount", readings.size(), "timestamp", Instant.now().toString());
    }

    // --- Module 11: Reports, Analytics & Audit Logs ---
    @GetMapping("/reports/summary")
    public Map<String, Object> getReportSummary() {
        List<RailwayAsset> assets = assetRepo.findAll();
        List<Alert> alerts = alertRepo.findAllByOrderByCreatedAtDesc();
        List<Incident> incidents = incidentRepo.findAllByOrderByCreatedAtDesc();
        List<MaintenanceTask> tasks = taskRepo.findAllByOrderByCreatedAtDesc();

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("generatedAt", Instant.now().toString());
        report.put("assetCount", assets.size());
        report.put("avgHealthScore", Math.round(assets.stream().mapToDouble(RailwayAsset::getHealthScore).average().orElse(100.0) * 10.0) / 10.0);
        report.put("avgRiskScore", Math.round(assets.stream().mapToDouble(RailwayAsset::getRiskScore).average().orElse(0.0) * 10.0) / 10.0);
        report.put("totalAlerts", alerts.size());
        report.put("activeAlerts", alerts.stream().filter(a -> a.getStatus() != AlertStatus.RESOLVED).count());
        report.put("totalIncidents", incidents.size());
        report.put("resolvedIncidents", incidents.stream().filter(i -> i.getStatus() == IncidentStatus.RESOLVED).count());
        report.put("totalMaintenanceTasks", tasks.size());
        report.put("completedMaintenanceTasks", tasks.stream().filter(t -> t.getStatus() == MaintenanceStatus.COMPLETED).count());
        report.put("assets", assets);
        report.put("recentIncidents", incidents.stream().limit(15).toList());
        report.put("recentTasks", tasks.stream().limit(15).toList());
        return report;
    }

    @GetMapping(value = "/reports/export/assets.csv", produces = "text/csv")
    public ResponseEntity<String> exportAssetsCsv() {
        StringBuilder sb = new StringBuilder();
        sb.append("AssetID,Name,Category,Section,Location,HealthScore,HealthCategory,RiskScore,RiskLevel,OperationalStatus,LastInspection\n");
        for (RailwayAsset a : assetRepo.findAllByOrderByRiskScoreDesc()) {
            sb.append(csv(a.getId())).append(",")
              .append(csv(a.getName())).append(",")
              .append(csv(a.getCategory().name())).append(",")
              .append(csv(a.getSectionName())).append(",")
              .append(csv(a.getLocation())).append(",")
              .append(a.getHealthScore()).append(",")
              .append(a.getHealthCategory()).append(",")
              .append(a.getRiskScore()).append(",")
              .append(a.getRiskLevel()).append(",")
              .append(a.getOperationalStatus()).append(",")
              .append(a.getLastInspectionDate() != null ? a.getLastInspectionDate() : "").append("\n");
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=railguard-assets-report.csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(sb.toString());
    }

    @GetMapping("/audit-logs")
    public List<AuditLog> getAuditLogs(@RequestParam(defaultValue = "80") int limit) {
        return auditService.getRecent(limit);
    }

    // --- Module 12: System Configuration ---
    @GetMapping("/config")
    public Map<String, Object> getConfig() {
        return Map.of(
                "config", configService.getConfig(),
                "databaseMode", dbMode,
                "mlService", mlClientService.checkHealth()
        );
    }

    @PutMapping("/config")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER')")
    public SystemConfig updateConfig(@RequestBody Map<String, Object> body) {
        SystemConfig cfg = configService.getConfig();
        if (body.containsKey("simulationIntervalMs")) {
            cfg.setSimulationIntervalMs(Math.max(3000, Math.min(5000, ((Number) body.get("simulationIntervalMs")).intValue())));
        }
        if (body.containsKey("mlIntegrationEnabled")) {
            cfg.setMlIntegrationEnabled(Boolean.TRUE.equals(body.get("mlIntegrationEnabled")));
        }
        SystemConfig saved = configService.save(cfg);
        auditService.log("CONFIG_UPDATED", "SETTINGS", "Updated system simulation/ML configuration");
        return saved;
    }

    private String csv(String s) {
        if (s == null) return "\"\"";
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}
