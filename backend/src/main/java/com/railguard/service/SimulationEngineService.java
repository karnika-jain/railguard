package com.railguard.service;

import com.railguard.model.*;
import com.railguard.repository.RailwayAssetRepository;
import com.railguard.repository.SensorReadingRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

@Service
public class SimulationEngineService {

    private final SystemConfigService configService;
    private final RailwayAssetRepository assetRepo;
    private final SensorReadingRepository readingRepo;
    private final MlClientService mlClientService;
    private final HealthAndRiskEngineService healthAndRiskEngine;
    private final AlertAndIncidentService alertService;
    private final AuditService auditService;

    private volatile long lastTickEpochMs = 0L;
    private final AtomicInteger rotationCursor = new AtomicInteger(0);
    private volatile Instant lastSimulationTickAt = Instant.now();
    private volatile long totalTicksExecuted = 0L;

    public SimulationEngineService(
            SystemConfigService configService,
            RailwayAssetRepository assetRepo,
            SensorReadingRepository readingRepo,
            MlClientService mlClientService,
            HealthAndRiskEngineService healthAndRiskEngine,
            AlertAndIncidentService alertService,
            AuditService auditService) {
        this.configService = configService;
        this.assetRepo = assetRepo;
        this.readingRepo = readingRepo;
        this.mlClientService = mlClientService;
        this.healthAndRiskEngine = healthAndRiskEngine;
        this.alertService = alertService;
        this.auditService = auditService;
    }

    @Scheduled(fixedDelay = 1000)
    public void scheduledLoop() {
        SystemConfig cfg = configService.getConfig();
        if (!cfg.isSimulationRunning()) {
            return;
        }
        long now = System.currentTimeMillis();
        int interval = Math.max(3000, Math.min(5000, cfg.getSimulationIntervalMs()));
        if (now - lastTickEpochMs < interval) {
            return;
        }
        executeTick(cfg, false);
    }

    @Transactional
    public List<SensorReading> executeManualTick() {
        SystemConfig cfg = configService.getConfig();
        return executeTick(cfg, true);
    }

    @Transactional
    public List<SensorReading> executeTick(SystemConfig cfg, boolean allAssets) {
        lastTickEpochMs = System.currentTimeMillis();
        lastSimulationTickAt = Instant.now();
        totalTicksExecuted++;

        List<RailwayAsset> assets = assetRepo.findAll();
        if (assets.isEmpty()) return List.of();

        List<RailwayAsset> batch;
        if (allAssets || cfg.getActiveScenario() != SimulationScenario.NORMAL) {
            // When an anomaly scenario is active, simulate targeted assets + sample of others
            if (cfg.getTargetAssetId() != null && !cfg.getTargetAssetId().isBlank()) {
                batch = assets.stream()
                        .filter(a -> a.getId().equals(cfg.getTargetAssetId()))
                        .collect(Collectors.toList());
                if (batch.isEmpty()) batch = pickRotatingBatch(assets, 6);
            } else if (cfg.getTargetSectionId() != null && !cfg.getTargetSectionId().isBlank()) {
                batch = assets.stream()
                        .filter(a -> a.getSectionId().equals(cfg.getTargetSectionId()))
                        .collect(Collectors.toList());
                if (batch.isEmpty()) batch = pickRotatingBatch(assets, 6);
            } else {
                batch = allAssets ? assets : pickRotatingBatch(assets, 6);
            }
        } else {
            batch = pickRotatingBatch(assets, 6);
        }

        List<SensorReading> generated = new ArrayList<>();
        for (RailwayAsset asset : batch) {
            SensorReading reading = generateReadingForAsset(asset, cfg);
            MlClientService.MlPredictionResult ml = mlClientService.predict(reading, cfg.isMlIntegrationEnabled());

            reading.setMlAnomalyScore(ml.normalizedAnomalyScore());
            reading.setMlAnomalous(ml.isAnomalous());
            reading.setMlClassification(ml.classification());
            reading.setMlInspectionCategory(ml.recommendedInspectionCategory());
            reading.setMlTopDeviations(ml.summaryText());

            var outcome = healthAndRiskEngine.evaluate(asset, reading, cfg);
            reading.setHealthScore(outcome.healthScore());
            reading.setRiskScore(outcome.riskScore());
            reading.setRiskLevel(outcome.riskLevel());
            reading.setAbnormal(!outcome.abnormalParameters().isEmpty() || ml.isAnomalous());
            reading.setAbnormalParameters(String.join(", ", outcome.abnormalParameters()));

            SensorReading savedReading = readingRepo.save(reading);
            generated.add(savedReading);

            // Sync asset summary state
            asset.setHealthScore(outcome.healthScore());
            asset.setHealthCategory(outcome.healthCategory());
            asset.setRiskScore(outcome.riskScore());
            asset.setRiskLevel(outcome.riskLevel());
            asset.setMlAnomalyScore(ml.normalizedAnomalyScore());
            asset.setMlAnomalous(ml.isAnomalous());
            asset.setHealthExplanation(outcome.healthExplanation());
            asset.setRiskReasons(outcome.riskReasons());
            asset.setRecommendedAction(outcome.recommendedAction());
            asset.setOperationalStatus(deriveOperationalStatus(outcome.riskLevel(), asset.getOperationalStatus()));
            asset.setUpdatedAt(Instant.now());
            assetRepo.save(asset);

            alertService.evaluateAndGenerateAlert(asset, savedReading, outcome);
        }
        return generated;
    }

    private List<RailwayAsset> pickRotatingBatch(List<RailwayAsset> assets, int count) {
        int size = assets.size();
        int take = Math.min(count, size);
        int start = Math.floorMod(rotationCursor.getAndAdd(take), size);
        List<RailwayAsset> batch = new ArrayList<>(take);
        for (int i = 0; i < take; i++) {
            batch.add(assets.get((start + i) % size));
        }
        return batch;
    }

    private SensorReading generateReadingForAsset(RailwayAsset asset, SystemConfig cfg) {
        ThreadLocalRandom rnd = ThreadLocalRandom.current();
        SimulationScenario scenario = cfg.getActiveScenario();
        double intensity = Math.max(0.5, Math.min(2.0, cfg.getScenarioIntensity()));

        boolean targeted = isAssetAffectedByScenario(asset, cfg);

        // Baseline nominal telemetry
        double temp = 27.5 + rnd.nextDouble(-4.0, 5.5);
        double vibration = 2.0 + rnd.nextDouble(-0.5, 1.1);
        double alignment = 1.0 + rnd.nextDouble(0.0, 1.0);
        double trackCondition = 89.0 + rnd.nextDouble(-5.0, 6.0);
        boolean obstruction = false;
        double signalScore = 96.5 + rnd.nextDouble(-3.0, 3.0);
        double rainfall = Math.max(0.0, rnd.nextGaussian() * 2.5 + 2.0);
        double humidity = 54.0 + rnd.nextDouble(-10.0, 14.0);
        double windSpeed = 15.0 + rnd.nextDouble(-5.0, 11.0);
        double stress = 20.0 + rnd.nextDouble(-5.0, 10.0);

        // Category baseline nuance
        if (asset.getCategory() == AssetCategory.BRIDGE) {
            vibration += 0.6;
            stress += 6.0;
        } else if (asset.getCategory() == AssetCategory.TUNNEL) {
            humidity += 10.0;
            temp -= 3.0;
        }

        if (targeted && scenario != SimulationScenario.NORMAL) {
            switch (scenario) {
                case EXCESSIVE_TRACK_TEMP -> {
                    temp = 51.0 + rnd.nextDouble(0.0, 12.0) * intensity;
                    alignment += 2.6 * intensity;
                    stress = 62.0 + rnd.nextDouble(0.0, 22.0) * intensity;
                }
                case ABNORMAL_VIBRATION -> {
                    vibration = 7.4 + rnd.nextDouble(0.0, 5.2) * intensity;
                    stress = 58.0 + rnd.nextDouble(0.0, 24.0) * intensity;
                }
                case TRACK_DETERIORATION -> {
                    trackCondition = Math.max(18.0, 52.0 - rnd.nextDouble(5.0, 22.0) * intensity);
                    alignment = 5.4 + rnd.nextDouble(0.0, 4.8) * intensity;
                    vibration = 4.9 + rnd.nextDouble(0.0, 3.4) * intensity;
                    stress = 65.0 + rnd.nextDouble(0.0, 22.0) * intensity;
                }
                case TRACK_OBSTRUCTION -> {
                    obstruction = true;
                    vibration = 5.2 + rnd.nextDouble(0.0, 3.5) * intensity;
                    signalScore = 45.0 + rnd.nextDouble(0.0, 15.0);
                    stress = 68.0 + rnd.nextDouble(0.0, 18.0);
                }
                case SIGNAL_MALFUNCTION -> {
                    signalScore = Math.max(8.0, 44.0 - rnd.nextDouble(0.0, 26.0) * intensity);
                    stress = 50.0 + rnd.nextDouble(0.0, 18.0);
                }
                case HEAVY_RAINFALL -> {
                    rainfall = 48.0 + rnd.nextDouble(0.0, 52.0) * intensity;
                    humidity = Math.min(99.0, 87.0 + rnd.nextDouble(0.0, 11.0));
                    windSpeed = 58.0 + rnd.nextDouble(0.0, 38.0) * intensity;
                    stress = 56.0 + rnd.nextDouble(0.0, 22.0) * intensity;
                    trackCondition -= 10.0 * intensity;
                }
                case BRIDGE_STRESS -> {
                    if (asset.getCategory() == AssetCategory.BRIDGE || (cfg.getTargetAssetId() != null && !cfg.getTargetAssetId().isBlank())) {
                        vibration = 6.8 + rnd.nextDouble(0.0, 4.8) * intensity;
                        alignment = 4.6 + rnd.nextDouble(0.0, 3.8) * intensity;
                        stress = 76.0 + rnd.nextDouble(0.0, 20.0) * intensity;
                    } else {
                        vibration += 1.8 * intensity;
                        stress += 18.0 * intensity;
                    }
                }
                case COMBINED_STRESS -> {
                    temp = 49.0 + rnd.nextDouble(0.0, 11.0) * intensity;
                    vibration = 6.8 + rnd.nextDouble(0.0, 4.5) * intensity;
                    alignment = 4.8 + rnd.nextDouble(0.0, 3.6) * intensity;
                    trackCondition = Math.max(25.0, 56.0 - rnd.nextDouble(0.0, 20.0) * intensity);
                    rainfall = 44.0 + rnd.nextDouble(0.0, 35.0) * intensity;
                    windSpeed = 56.0 + rnd.nextDouble(0.0, 30.0) * intensity;
                    signalScore = Math.max(28.0, 68.0 - rnd.nextDouble(0.0, 25.0) * intensity);
                    stress = Math.min(99.0, 74.0 + rnd.nextDouble(0.0, 22.0) * intensity);
                }
                default -> {}
            }
        }

        SensorReading r = new SensorReading();
        r.setAssetId(asset.getId());
        r.setAssetName(asset.getName());
        r.setSectionId(asset.getSectionId());
        r.setTrackTemperature(round2(clamp(temp, -5.0, 75.0)));
        r.setVibration(round2(clamp(vibration, 0.2, 20.0)));
        r.setAlignmentDeviation(round2(clamp(alignment, 0.1, 18.0)));
        r.setTrackConditionIndex(round2(clamp(trackCondition, 10.0, 100.0)));
        r.setObstructionDetected(obstruction);
        r.setSignalStatusScore(round2(clamp(signalScore, 0.0, 100.0)));
        r.setSignalAspect(deriveSignalAspect(r.getSignalStatusScore(), obstruction));
        r.setRainfall(round2(clamp(rainfall, 0.0, 140.0)));
        r.setHumidity(round2(clamp(humidity, 15.0, 100.0)));
        r.setWindSpeed(round2(clamp(windSpeed, 0.0, 130.0)));
        r.setInfrastructureStress(round2(clamp(stress, 5.0, 100.0)));
        r.setActiveScenario(targeted ? scenario.name() : SimulationScenario.NORMAL.name());
        r.setRecordedAt(Instant.now());
        return r;
    }

    private boolean isAssetAffectedByScenario(RailwayAsset asset, SystemConfig cfg) {
        if (cfg.getActiveScenario() == SimulationScenario.NORMAL) return false;
        if (cfg.getTargetAssetId() != null && !cfg.getTargetAssetId().isBlank()) {
            return asset.getId().equals(cfg.getTargetAssetId());
        }
        if (cfg.getTargetSectionId() != null && !cfg.getTargetSectionId().isBlank()) {
            return asset.getSectionId().equals(cfg.getTargetSectionId());
        }
        // When no specific asset/section is targeted, apply scenario prominently to matching category or ~40% of corridor
        if (cfg.getActiveScenario() == SimulationScenario.BRIDGE_STRESS) {
            return asset.getCategory() == AssetCategory.BRIDGE;
        }
        if (cfg.getActiveScenario() == SimulationScenario.SIGNAL_MALFUNCTION) {
            return asset.getCategory() == AssetCategory.SIGNAL || asset.getCategory() == AssetCategory.LEVEL_CROSSING;
        }
        return Math.abs(asset.getId().hashCode()) % 2 == 0;
    }

    private String deriveSignalAspect(double score, boolean obstruction) {
        if (obstruction) return "RED";
        if (score < 45.0) return "FAULT";
        if (score < 78.0) return "YELLOW";
        return "GREEN";
    }

    private OperationalStatus deriveOperationalStatus(RiskLevel level, OperationalStatus current) {
        if (current == OperationalStatus.MAINTENANCE || current == OperationalStatus.OFFLINE) {
            return current;
        }
        return switch (level) {
            case CRITICAL -> OperationalStatus.RESTRICTED;
            case HIGH -> OperationalStatus.CAUTION;
            default -> OperationalStatus.OPERATIONAL;
        };
    }

    @Transactional
    public SystemConfig setSimulationRunning(boolean running, String actor) {
        SystemConfig cfg = configService.getConfig();
        cfg.setSimulationRunning(running);
        SystemConfig saved = configService.save(cfg);
        auditService.logAs(actor, running ? "SIMULATION_RESUMED" : "SIMULATION_PAUSED", "SIMULATION",
                "Simulation " + (running ? "resumed" : "paused"));
        return saved;
    }

    @Transactional
    public SystemConfig activateScenario(SimulationScenario scenario, double intensity, String targetSectionId,
                                         String targetAssetId, Integer intervalMs, String actor) {
        SystemConfig cfg = configService.getConfig();
        cfg.setActiveScenario(scenario);
        cfg.setScenarioIntensity(Math.max(0.5, Math.min(2.0, intensity)));
        cfg.setTargetSectionId(targetSectionId != null && !targetSectionId.isBlank() ? targetSectionId : null);
        cfg.setTargetAssetId(targetAssetId != null && !targetAssetId.isBlank() ? targetAssetId : null);
        if (intervalMs != null) {
            cfg.setSimulationIntervalMs(Math.max(3000, Math.min(5000, intervalMs)));
        }
        cfg.setSimulationRunning(true);
        SystemConfig saved = configService.save(cfg);
        auditService.logAs(actor, "SCENARIO_ACTIVATED", "SIMULATION",
                "Activated scenario " + scenario.name() + " (intensity=" + saved.getScenarioIntensity() + ")");
        // Immediately execute a tick so UI reflects scenario impact right away
        executeTick(saved, true);
        return saved;
    }

    public Instant getLastSimulationTickAt() { return lastSimulationTickAt; }
    public long getTotalTicksExecuted() { return totalTicksExecuted; }

    private double clamp(double val, double min, double max) { return Math.max(min, Math.min(max, val)); }
    private double round2(double val) { return Math.round(val * 100.0) / 100.0; }
}
