package com.railguard.service;

import com.railguard.model.*;
import com.railguard.repository.MaintenanceTaskRepository;
import com.railguard.repository.RailwayAssetRepository;
import com.railguard.repository.SensorReadingRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
public class PredictiveMaintenanceService {

    private final RailwayAssetRepository assetRepo;
    private final SensorReadingRepository readingRepo;
    private final MaintenanceTaskRepository taskRepo;
    private final AuditService auditService;

    public PredictiveMaintenanceService(
            RailwayAssetRepository assetRepo,
            SensorReadingRepository readingRepo,
            MaintenanceTaskRepository taskRepo,
            AuditService auditService) {
        this.assetRepo = assetRepo;
        this.readingRepo = readingRepo;
        this.taskRepo = taskRepo;
        this.auditService = auditService;
    }

    public record MaintenanceRecommendation(
            String recommendationId,
            String assetId,
            String assetName,
            String sectionId,
            String sectionName,
            AssetCategory assetCategory,
            double priorityScore,
            MaintenancePriority suggestedPriority,
            double currentHealthScore,
            double currentRiskScore,
            double healthDeteriorationDelta,
            long anomalyCountRecent,
            String reason,
            String suggestedCategory,
            String suggestedTimeframe,
            boolean alreadyScheduled
    ) {}

    public List<MaintenanceRecommendation> generateRecommendations() {
        List<RailwayAsset> assets = assetRepo.findAll();
        List<MaintenanceTask> openTasks = taskRepo.findAll().stream()
                .filter(t -> t.getStatus() != MaintenanceStatus.COMPLETED)
                .toList();
        Set<String> assetsWithActiveTask = new HashSet<>();
        openTasks.forEach(t -> assetsWithActiveTask.add(t.getAssetId()));

        List<MaintenanceRecommendation> recommendations = new ArrayList<>();

        for (RailwayAsset asset : assets) {
            List<SensorReading> recent = readingRepo.findByAssetIdOrderByRecordedAtDesc(asset.getId(), PageRequest.of(0, 12));
            double healthDelta = 0.0;
            long anomalyCount = 0;
            String dominantCategory = "PREVENTIVE_INSPECTION";

            if (recent.size() >= 2) {
                double newest = recent.get(0).getHealthScore();
                double oldest = recent.get(recent.size() - 1).getHealthScore();
                healthDelta = Math.round((oldest - newest) * 100.0) / 100.0; // positive = deteriorated
                anomalyCount = recent.stream().filter(SensorReading::isMlAnomalous).count();
                if (recent.get(0).getMlInspectionCategory() != null && !"ROUTINE_MONITORING".equals(recent.get(0).getMlInspectionCategory())) {
                    dominantCategory = recent.get(0).getMlInspectionCategory();
                }
            }

            // Priority score combines current risk (50%), health deficit (30%), deterioration trend (10%), ML anomaly frequency (10%)
            double healthDeficit = Math.max(0.0, 100.0 - asset.getHealthScore());
            double trendComponent = Math.max(0.0, healthDelta) * 2.5;
            double mlComponent = Math.min(100.0, anomalyCount * 14.0);
            double priorityScore = Math.min(100.0, Math.round((
                    asset.getRiskScore() * 0.50
                            + healthDeficit * 0.30
                            + Math.min(100.0, trendComponent) * 0.10
                            + mlComponent * 0.10
            ) * 100.0) / 100.0);

            if (priorityScore < 28.0 && asset.getHealthScore() > 78.0 && anomalyCount == 0) {
                continue;
            }

            MaintenancePriority priority;
            String timeframe;
            if (priorityScore >= 75.0) {
                priority = MaintenancePriority.CRITICAL;
                timeframe = "Immediate (Within 4–12 hours)";
            } else if (priorityScore >= 55.0) {
                priority = MaintenancePriority.HIGH;
                timeframe = "Urgent (Within 24–48 hours)";
            } else if (priorityScore >= 38.0) {
                priority = MaintenancePriority.MEDIUM;
                timeframe = "Scheduled (Within 5–7 days)";
            } else {
                priority = MaintenancePriority.LOW;
                timeframe = "Routine Cycle (Within 14–30 days)";
            }

            List<String> reasons = new ArrayList<>();
            if (asset.getRiskScore() >= 55.0) reasons.add(String.format("Elevated risk score (%.1f/100)", asset.getRiskScore()));
            if (asset.getHealthScore() < 75.0) reasons.add(String.format("Health index reduced to %.1f%%", asset.getHealthScore()));
            if (healthDelta > 2.0) reasons.add(String.format("Recent deterioration of %.1f pts", healthDelta));
            if (anomalyCount > 0) reasons.add(anomalyCount + " ML anomaly detections in recent window");
            if (reasons.isEmpty()) reasons.add("Preventive threshold advisory based on asset condition");

            recommendations.add(new MaintenanceRecommendation(
                    "REC-" + asset.getId(),
                    asset.getId(),
                    asset.getName(),
                    asset.getSectionId(),
                    asset.getSectionName(),
                    asset.getCategory(),
                    priorityScore,
                    priority,
                    asset.getHealthScore(),
                    asset.getRiskScore(),
                    healthDelta,
                    anomalyCount,
                    String.join("; ", reasons),
                    dominantCategory,
                    timeframe,
                    assetsWithActiveTask.contains(asset.getId())
            ));
        }

        recommendations.sort(Comparator.comparingDouble(MaintenanceRecommendation::priorityScore).reversed());
        return recommendations;
    }

    @Transactional
    public MaintenanceTask convertToTask(String assetId, String assignedTechnician, String actor) {
        RailwayAsset asset = assetRepo.findById(assetId)
                .orElseThrow(() -> new NoSuchElementException("Asset not found: " + assetId));

        MaintenanceRecommendation rec = generateRecommendations().stream()
                .filter(r -> r.assetId().equals(assetId))
                .findFirst()
                .orElse(null);

        MaintenanceTask task = new MaintenanceTask();
        task.setId("MNT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        task.setAssetId(asset.getId());
        task.setAssetName(asset.getName());
        task.setSectionId(asset.getSectionId());
        task.setCategory(rec != null ? rec.suggestedCategory() : "PREVENTIVE_INSPECTION");
        task.setPriority(rec != null ? rec.suggestedPriority() : MaintenancePriority.MEDIUM);
        task.setTitle("Preventive Inspection: " + asset.getName());
        task.setDescription(rec != null
                ? "Converted from Predictive Maintenance prioritization. " + rec.reason()
                : "Preventive inspection scheduled for " + asset.getName());
        task.setSourceRecommendationReason(rec != null ? rec.reason() : asset.getRiskReasons());
        task.setFromPredictiveRecommendation(true);
        task.setAssignedTechnician(assignedTechnician != null && !assignedTechnician.isBlank() ? assignedTechnician : "R. Sharma (Track Lead)");
        task.setStatus(assignedTechnician != null && !assignedTechnician.isBlank() ? MaintenanceStatus.ASSIGNED : MaintenanceStatus.PENDING);

        int daysOut = switch (task.getPriority()) {
            case CRITICAL -> 1;
            case HIGH -> 2;
            case MEDIUM -> 5;
            case LOW -> 14;
        };
        task.setDueDate(LocalDate.now().plusDays(daysOut));
        task.setChecklistJson("[{\"item\":\"Verify physical corridor safety & lockout\",\"done\":false},"
                + "{\"item\":\"Inspect primary structural/sensor integrity\",\"done\":false},"
                + "{\"item\":\"Calibrate telemetry & log measurements\",\"done\":false},"
                + "{\"item\":\"Sign off operational clearance\",\"done\":false}]");
        task.setCreatedAt(Instant.now());
        task.setUpdatedAt(Instant.now());

        MaintenanceTask saved = taskRepo.save(task);
        auditService.logAs(actor, "RECOMMENDATION_CONVERTED", "PREDICTIVE_MAINTENANCE",
                "Converted predictive recommendation for " + asset.getId() + " into task " + saved.getId());
        return saved;
    }
}
