package com.railguard.controller;

import com.railguard.model.*;
import com.railguard.repository.*;
import com.railguard.service.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
public class HealthAndRiskController {

    private final RailwayAssetRepository assetRepo;
    private final InspectionRecordRepository inspectionRepo;
    private final RiskAssessmentLogRepository riskLogRepo;
    private final SensorReadingRepository readingRepo;
    private final SystemConfigService configService;
    private final MlClientService mlClientService;
    private final AuditService auditService;

    public HealthAndRiskController(
            RailwayAssetRepository assetRepo,
            InspectionRecordRepository inspectionRepo,
            RiskAssessmentLogRepository riskLogRepo,
            SensorReadingRepository readingRepo,
            SystemConfigService configService,
            MlClientService mlClientService,
            AuditService auditService) {
        this.assetRepo = assetRepo;
        this.inspectionRepo = inspectionRepo;
        this.riskLogRepo = riskLogRepo;
        this.readingRepo = readingRepo;
        this.configService = configService;
        this.mlClientService = mlClientService;
        this.auditService = auditService;
    }

    // --- Module 4: Infrastructure Health Monitoring ---
    @GetMapping("/health/ping")
    public Map<String, Object> ping() {
        return Map.of("status", "UP", "service", "RAILGUARD 2.0 Backend");
    }

    @GetMapping("/health/overview")
    public Map<String, Object> healthOverview() {
        List<RailwayAsset> assets = assetRepo.findAll();
        List<InspectionRecord> inspections = inspectionRepo.findAllByOrderByInspectionDateDesc();

        Map<HealthCategory, Long> counts = new EnumMap<>(HealthCategory.class);
        for (HealthCategory c : HealthCategory.values()) counts.put(c, 0L);
        for (RailwayAsset a : assets) {
            counts.merge(a.getHealthCategory(), 1L, Long::sum);
        }

        double avgHealth = assets.stream().mapToDouble(RailwayAsset::getHealthScore).average().orElse(100.0);

        List<Map<String, Object>> assetHealthList = assets.stream()
                .sorted(Comparator.comparingDouble(RailwayAsset::getHealthScore))
                .map(a -> {
                    var latest = readingRepo.findFirstByAssetIdOrderByRecordedAtDesc(a.getId()).orElse(null);
                    var recent = readingRepo.findByAssetIdOrderByRecordedAtDesc(a.getId(), PageRequest.of(0, 8));
                    double trendDelta = 0.0;
                    if (recent.size() >= 2) {
                        trendDelta = Math.round((recent.get(0).getHealthScore() - recent.get(recent.size() - 1).getHealthScore()) * 100.0) / 100.0;
                    }
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("assetId", a.getId());
                    row.put("assetName", a.getName());
                    row.put("category", a.getCategory());
                    row.put("sectionName", a.getSectionName());
                    row.put("healthScore", a.getHealthScore());
                    row.put("healthCategory", a.getHealthCategory());
                    row.put("trendDelta", trendDelta);
                    row.put("explanation", a.getHealthExplanation());
                    row.put("lastInspectionDate", a.getLastInspectionDate());
                    row.put("latestReading", latest);
                    return row;
                })
                .toList();

        return Map.of(
                "averageHealthScore", Math.round(avgHealth * 10.0) / 10.0,
                "categoryCounts", counts,
                "assets", assetHealthList,
                "inspections", inspections,
                "methodologyNote", "Health scores (0-100) are illustrative academic indicators weighted across Track Condition (35%), Structural Stress (25%), Vibration (15%), Alignment (15%), and Signal/Clearance (10%) minus thermal and weather penalties."
        );
    }

    @PostMapping("/health/inspections")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER','TECHNICIAN')")
    public InspectionRecord addInspection(@RequestBody Map<String, Object> body) {
        String assetId = String.valueOf(body.get("assetId"));
        RailwayAsset asset = assetRepo.findById(assetId)
                .orElseThrow(() -> new NoSuchElementException("Asset not found: " + assetId));
        InspectionRecord rec = new InspectionRecord(
                assetId,
                String.valueOf(body.getOrDefault("inspectorName", "Field Engineer")),
                LocalDate.now(),
                asset.getHealthScore(),
                asset.getHealthCategory().name(),
                String.valueOf(body.getOrDefault("findings", "Manual inspection logged"))
        );
        asset.setLastInspectionDate(LocalDate.now());
        assetRepo.save(asset);
        InspectionRecord saved = inspectionRepo.save(rec);
        auditService.log("INSPECTION_LOGGED", "HEALTH", "Logged inspection for " + assetId);
        return saved;
    }

    // --- Module 5: Intelligent Risk Assessment ---
    @GetMapping("/risk/overview")
    public Map<String, Object> riskOverview() {
        List<RailwayAsset> assets = assetRepo.findAllByOrderByRiskScoreDesc();
        SystemConfig cfg = configService.getConfig();
        List<RiskAssessmentLog> recentLogs = riskLogRepo.findByOrderByAssessedAtDesc(PageRequest.of(0, 40));

        double overallRisk = assets.stream().mapToDouble(RailwayAsset::getRiskScore).average().orElse(0.0);

        Map<RiskLevel, Long> distribution = new EnumMap<>(RiskLevel.class);
        for (RiskLevel l : RiskLevel.values()) distribution.put(l, 0L);
        for (RailwayAsset a : assets) distribution.merge(a.getRiskLevel(), 1L, Long::sum);

        // Latest factor breakdown per asset for risk heatmap
        List<Map<String, Object>> heatmap = assets.stream().map(a -> {
            var latestLog = riskLogRepo.findByAssetIdOrderByAssessedAtDesc(a.getId(), PageRequest.of(0, 1))
                    .stream().findFirst().orElse(null);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("assetId", a.getId());
            row.put("assetName", a.getName());
            row.put("category", a.getCategory());
            row.put("sectionId", a.getSectionId());
            row.put("sectionName", a.getSectionName());
            row.put("riskScore", a.getRiskScore());
            row.put("riskLevel", a.getRiskLevel());
            row.put("reasons", a.getRiskReasons());
            row.put("recommendedAction", a.getRecommendedAction());
            row.put("factors", latestLog != null ? Map.of(
                    "temperature", latestLog.getTemperatureFactor(),
                    "vibration", latestLog.getVibrationFactor(),
                    "deterioration", latestLog.getDeteriorationFactor(),
                    "obstruction", latestLog.getObstructionFactor(),
                    "signal", latestLog.getSignalFactor(),
                    "weather", latestLog.getWeatherFactor(),
                    "mlAnomaly", latestLog.getMlAnomalyFactor()
            ) : Map.of());
            return row;
        }).toList();

        List<RiskAssessmentLog> historyChrono = new ArrayList<>(recentLogs);
        Collections.reverse(historyChrono);

        return Map.of(
                "overallRiskScore", Math.round(overallRisk * 10.0) / 10.0,
                "distribution", distribution,
                "weights", Map.of(
                        "weightTemperature", cfg.getWeightTemperature(),
                        "weightVibration", cfg.getWeightVibration(),
                        "weightDeterioration", cfg.getWeightDeterioration(),
                        "weightObstruction", cfg.getWeightObstruction(),
                        "weightSignal", cfg.getWeightSignal(),
                        "weightWeather", cfg.getWeightWeather(),
                        "weightMlAnomaly", cfg.getWeightMlAnomaly()
                ),
                "assetHeatmap", heatmap,
                "riskHistory", historyChrono,
                "disclaimer", "Demonstration Risk Thresholds Only (0–<30 Low, 30–<60 Medium, 60–<80 High, 80–100 Critical). Not validated railway engineering safety standards."
        );
    }

    @PutMapping("/risk/weights")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER')")
    public Map<String, Object> updateWeights(@RequestBody Map<String, Double> body) {
        SystemConfig cfg = configService.getConfig();
        if (body.containsKey("weightTemperature")) cfg.setWeightTemperature(body.get("weightTemperature"));
        if (body.containsKey("weightVibration")) cfg.setWeightVibration(body.get("weightVibration"));
        if (body.containsKey("weightDeterioration")) cfg.setWeightDeterioration(body.get("weightDeterioration"));
        if (body.containsKey("weightObstruction")) cfg.setWeightObstruction(body.get("weightObstruction"));
        if (body.containsKey("weightSignal")) cfg.setWeightSignal(body.get("weightSignal"));
        if (body.containsKey("weightWeather")) cfg.setWeightWeather(body.get("weightWeather"));
        if (body.containsKey("weightMlAnomaly")) cfg.setWeightMlAnomaly(body.get("weightMlAnomaly"));
        configService.save(cfg);
        auditService.log("RISK_WEIGHTS_UPDATED", "RISK", "Updated risk factor weights");
        return Map.of("updated", true);
    }

    // --- Module 6: AI and Machine Learning Anomaly Detection ---
    @GetMapping("/ml/status")
    public Map<String, Object> mlStatus() {
        SystemConfig cfg = configService.getConfig();
        Map<String, Object> health = mlClientService.checkHealth();
        Map<String, Object> metrics = mlClientService.getMetrics();
        List<SensorReading> recentAnomalies = readingRepo.findByOrderByRecordedAtDesc(PageRequest.of(0, 60))
                .stream().filter(SensorReading::isMlAnomalous).limit(15).toList();

        return Map.of(
                "integrationEnabled", cfg.isMlIntegrationEnabled(),
                "health", health,
                "metrics", metrics,
                "recentAnomalies", recentAnomalies,
                "disclaimer", "Isolation Forest scores are synthetic demonstration indicators using statistical z-score deviation analysis, not calibrated failure probabilities."
        );
    }

    @PostMapping("/ml/predict-test")
    public MlClientService.MlPredictionResult testPredict(@RequestBody Map<String, Object> body) {
        SensorReading r = new SensorReading();
        r.setAssetId(String.valueOf(body.getOrDefault("assetId", "MANUAL-PROBE")));
        r.setTrackTemperature(((Number) body.getOrDefault("trackTemperature", 28.0)).doubleValue());
        r.setVibration(((Number) body.getOrDefault("vibration", 2.1)).doubleValue());
        r.setAlignmentDeviation(((Number) body.getOrDefault("alignmentDeviation", 1.1)).doubleValue());
        r.setTrackConditionIndex(((Number) body.getOrDefault("trackConditionIndex", 88.0)).doubleValue());
        r.setObstructionDetected(Boolean.TRUE.equals(body.get("obstructionDetected")) || ((Number) body.getOrDefault("obstructionDetected", 0)).doubleValue() >= 0.5);
        r.setSignalStatusScore(((Number) body.getOrDefault("signalStatusScore", 96.0)).doubleValue());
        r.setRainfall(((Number) body.getOrDefault("rainfall", 2.0)).doubleValue());
        r.setHumidity(((Number) body.getOrDefault("humidity", 55.0)).doubleValue());
        r.setWindSpeed(((Number) body.getOrDefault("windSpeed", 15.0)).doubleValue());
        r.setInfrastructureStress(((Number) body.getOrDefault("infrastructureStress", 22.0)).doubleValue());
        return mlClientService.predict(r, configService.getConfig().isMlIntegrationEnabled());
    }

    @PostMapping("/ml/retrain")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER')")
    public Map<String, Object> retrain() {
        Map<String, Object> res = mlClientService.triggerRetrain();
        auditService.log("ML_RETRAIN_TRIGGERED", "ML", "Triggered synthetic Isolation Forest retraining");
        return res;
    }
}
