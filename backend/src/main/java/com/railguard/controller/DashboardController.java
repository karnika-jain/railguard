package com.railguard.controller;

import com.railguard.model.*;
import com.railguard.repository.*;
import com.railguard.service.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final RailwayAssetRepository assetRepo;
    private final RailwaySectionRepository sectionRepo;
    private final AlertRepository alertRepo;
    private final IncidentRepository incidentRepo;
    private final MaintenanceTaskRepository taskRepo;
    private final SensorReadingRepository readingRepo;
    private final SystemConfigService configService;
    private final MlClientService mlClientService;
    private final SimulationEngineService simulationEngine;
    private final AuditService auditService;

    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm:ss").withZone(ZoneId.systemDefault());

    public DashboardController(
            RailwayAssetRepository assetRepo,
            RailwaySectionRepository sectionRepo,
            AlertRepository alertRepo,
            IncidentRepository incidentRepo,
            MaintenanceTaskRepository taskRepo,
            SensorReadingRepository readingRepo,
            SystemConfigService configService,
            MlClientService mlClientService,
            SimulationEngineService simulationEngine,
            AuditService auditService) {
        this.assetRepo = assetRepo;
        this.sectionRepo = sectionRepo;
        this.alertRepo = alertRepo;
        this.incidentRepo = incidentRepo;
        this.taskRepo = taskRepo;
        this.readingRepo = readingRepo;
        this.configService = configService;
        this.mlClientService = mlClientService;
        this.simulationEngine = simulationEngine;
        this.auditService = auditService;
    }

    @GetMapping("/summary")
    public Map<String, Object> getSummary() {
        List<RailwayAsset> assets = assetRepo.findAllByOrderByRiskScoreDesc();
        List<RailwaySection> sections = sectionRepo.findAll();
        SystemConfig cfg = configService.getConfig();
        Map<String, Object> mlHealth = mlClientService.checkHealth();

        double overallHealth = assets.isEmpty() ? 100.0 :
                Math.round(assets.stream().mapToDouble(RailwayAsset::getHealthScore).average().orElse(100.0) * 10.0) / 10.0;
        double overallRisk = assets.isEmpty() ? 0.0 :
                Math.round(assets.stream().mapToDouble(RailwayAsset::getRiskScore).average().orElse(0.0) * 10.0) / 10.0;

        long criticalZones = assets.stream()
                .filter(a -> a.getRiskLevel() == RiskLevel.CRITICAL || a.getRiskLevel() == RiskLevel.HIGH)
                .count();
        long activeAlerts = alertRepo.countByStatusNot(AlertStatus.RESOLVED);
        long openIncidents = incidentRepo.countByStatusNot(IncidentStatus.RESOLVED);
        long resolvedIncidents = incidentRepo.countByStatus(IncidentStatus.RESOLVED);
        long pendingMaintenance = taskRepo.countByStatusNot(MaintenanceStatus.COMPLETED);

        // Risk distribution for donut chart
        Map<RiskLevel, Long> riskCounts = assets.stream()
                .collect(Collectors.groupingBy(RailwayAsset::getRiskLevel, Collectors.counting()));
        List<Map<String, Object>> riskDistribution = List.of(
                Map.of("name", "Low", "value", riskCounts.getOrDefault(RiskLevel.LOW, 0L), "color", "#22C55E"),
                Map.of("name", "Medium", "value", riskCounts.getOrDefault(RiskLevel.MEDIUM, 0L), "color", "#F59E0B"),
                Map.of("name", "High", "value", riskCounts.getOrDefault(RiskLevel.HIGH, 0L), "color", "#F97316"),
                Map.of("name", "Critical", "value", riskCounts.getOrDefault(RiskLevel.CRITICAL, 0L), "color", "#EF4444")
        );

        // Infrastructure health by category
        Map<AssetCategory, Double> healthByCat = assets.stream()
                .collect(Collectors.groupingBy(RailwayAsset::getCategory,
                        Collectors.averagingDouble(RailwayAsset::getHealthScore)));
        List<Map<String, Object>> categoryHealth = Arrays.stream(AssetCategory.values())
                .map(cat -> Map.<String, Object>of(
                        "category", cat.name().replace("_", " "),
                        "avgHealth", Math.round(healthByCat.getOrDefault(cat, 0.0) * 10.0) / 10.0,
                        "count", assets.stream().filter(a -> a.getCategory() == cat).count()
                ))
                .toList();

        // Alert severity distribution
        List<Alert> allAlerts = alertRepo.findAllByOrderByCreatedAtDesc();
        Map<AlertSeverity, Long> alertCounts = allAlerts.stream()
                .filter(a -> a.getStatus() != AlertStatus.RESOLVED)
                .collect(Collectors.groupingBy(Alert::getSeverity, Collectors.counting()));
        List<Map<String, Object>> alertSeverityChart = List.of(
                Map.of("severity", "Informational", "count", alertCounts.getOrDefault(AlertSeverity.INFORMATIONAL, 0L), "color", "#38BDF8"),
                Map.of("severity", "Warning", "count", alertCounts.getOrDefault(AlertSeverity.WARNING, 0L), "color", "#F59E0B"),
                Map.of("severity", "High", "count", alertCounts.getOrDefault(AlertSeverity.HIGH, 0L), "color", "#F97316"),
                Map.of("severity", "Critical", "count", alertCounts.getOrDefault(AlertSeverity.CRITICAL, 0L), "color", "#EF4444")
        );

        // Live sensor trends (aggregate last 30 readings chronologically)
        List<SensorReading> recentReadings = new ArrayList<>(
                readingRepo.findByOrderByRecordedAtDesc(PageRequest.of(0, 30))
        );
        Collections.reverse(recentReadings);
        List<Map<String, Object>> sensorTrends = recentReadings.stream()
                .map(r -> Map.<String, Object>of(
                        "time", TIME_FMT.format(r.getRecordedAt()),
                        "asset", r.getAssetName(),
                        "temperature", r.getTrackTemperature(),
                        "vibration", r.getVibration(),
                        "stress", r.getInfrastructureStress(),
                        "riskScore", r.getRiskScore(),
                        "healthScore", r.getHealthScore()
                ))
                .toList();

        // Recent activity timeline (alerts + audit events)
        List<Map<String, Object>> timeline = auditService.getRecent(10).stream()
                .map(log -> Map.<String, Object>of(
                        "id", log.getId(),
                        "timestamp", log.getCreatedAt().toString(),
                        "actor", log.getActor(),
                        "action", log.getActionType(),
                        "module", log.getModule(),
                        "details", log.getDetails()
                ))
                .toList();

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("totalAssets", assets.size());
        kpis.put("monitoredSections", sections.size());
        kpis.put("overallHealthPercent", overallHealth);
        kpis.put("overallRiskScore", overallRisk);
        kpis.put("activeAlerts", activeAlerts);
        kpis.put("criticalRiskZones", criticalZones);
        kpis.put("openIncidents", openIncidents);
        kpis.put("pendingMaintenanceTasks", pendingMaintenance);
        kpis.put("resolvedIncidents", resolvedIncidents);

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("kpis", kpis);
        summary.put("mlStatus", mlHealth);
        summary.put("simulationStatus", Map.of(
                "running", cfg.isSimulationRunning(),
                "intervalMs", cfg.getSimulationIntervalMs(),
                "activeScenario", cfg.getActiveScenario().name(),
                "scenarioLabel", cfg.getActiveScenario().getLabel(),
                "lastTickAt", simulationEngine.getLastSimulationTickAt().toString(),
                "totalTicks", simulationEngine.getTotalTicksExecuted()
        ));
        summary.put("riskDistribution", riskDistribution);
        summary.put("categoryHealth", categoryHealth);
        summary.put("alertSeverityChart", alertSeverityChart);
        summary.put("sensorTrends", sensorTrends);
        summary.put("recentTimeline", timeline);
        summary.put("criticalAssets", assets.stream().limit(8).toList());
        summary.put("sections", sections);
        summary.put("networkAssets", assets);
        return summary;
    }
}
