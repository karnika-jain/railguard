package com.railguard.controller;

import com.railguard.model.SensorReading;
import com.railguard.model.SystemConfig;
import com.railguard.repository.RailwayAssetRepository;
import com.railguard.repository.SensorReadingRepository;
import com.railguard.service.AuditService;
import com.railguard.service.SystemConfigService;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/sensors")
public class SensorMonitoringController {

    private final SensorReadingRepository readingRepo;
    private final RailwayAssetRepository assetRepo;
    private final SystemConfigService configService;
    private final AuditService auditService;

    public SensorMonitoringController(
            SensorReadingRepository readingRepo,
            RailwayAssetRepository assetRepo,
            SystemConfigService configService,
            AuditService auditService) {
        this.readingRepo = readingRepo;
        this.assetRepo = assetRepo;
        this.configService = configService;
        this.auditService = auditService;
    }

    @GetMapping("/latest")
    public Map<String, Object> getLatestReadings(
            @RequestParam(required = false) String assetId,
            @RequestParam(required = false) String sectionId) {
        List<SensorReading> latestPerAsset = new ArrayList<>();
        var assets = assetRepo.findAll().stream()
                .filter(a -> assetId == null || assetId.isBlank() || a.getId().equals(assetId))
                .filter(a -> sectionId == null || sectionId.isBlank() || a.getSectionId().equals(sectionId))
                .toList();

        for (var asset : assets) {
            readingRepo.findFirstByAssetIdOrderByRecordedAtDesc(asset.getId())
                    .ifPresent(latestPerAsset::add);
        }

        SystemConfig cfg = configService.getConfig();
        return Map.of(
                "simulationRunning", cfg.isSimulationRunning(),
                "activeScenario", cfg.getActiveScenario().name(),
                "thresholds", buildThresholdDto(cfg),
                "readings", latestPerAsset
        );
    }

    @GetMapping("/history")
    public List<SensorReading> getHistory(
            @RequestParam(required = false) String assetId,
            @RequestParam(required = false) String sectionId,
            @RequestParam(defaultValue = "40") int limit) {
        int clamped = Math.min(Math.max(limit, 5), 200);
        List<SensorReading> list;
        if (assetId != null && !assetId.isBlank()) {
            list = readingRepo.findByAssetIdOrderByRecordedAtDesc(assetId, PageRequest.of(0, clamped));
        } else if (sectionId != null && !sectionId.isBlank()) {
            list = readingRepo.findBySectionIdOrderByRecordedAtDesc(sectionId, PageRequest.of(0, clamped));
        } else {
            list = readingRepo.findByOrderByRecordedAtDesc(PageRequest.of(0, clamped));
        }
        List<SensorReading> chrono = new ArrayList<>(list);
        Collections.reverse(chrono);
        return chrono;
    }

    @GetMapping("/thresholds")
    public Map<String, Object> getThresholds() {
        return buildThresholdDto(configService.getConfig());
    }

    @PutMapping("/thresholds")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER')")
    public Map<String, Object> updateThresholds(@RequestBody Map<String, Double> body) {
        SystemConfig cfg = configService.getConfig();
        if (body.containsKey("tempHighThreshold")) cfg.setTempHighThreshold(body.get("tempHighThreshold"));
        if (body.containsKey("tempCriticalThreshold")) cfg.setTempCriticalThreshold(body.get("tempCriticalThreshold"));
        if (body.containsKey("vibrationWarningThreshold")) cfg.setVibrationWarningThreshold(body.get("vibrationWarningThreshold"));
        if (body.containsKey("vibrationCriticalThreshold")) cfg.setVibrationCriticalThreshold(body.get("vibrationCriticalThreshold"));
        if (body.containsKey("alignmentWarningThreshold")) cfg.setAlignmentWarningThreshold(body.get("alignmentWarningThreshold"));
        if (body.containsKey("alignmentCriticalThreshold")) cfg.setAlignmentCriticalThreshold(body.get("alignmentCriticalThreshold"));
        if (body.containsKey("rainfallWarningThreshold")) cfg.setRainfallWarningThreshold(body.get("rainfallWarningThreshold"));
        if (body.containsKey("windWarningThreshold")) cfg.setWindWarningThreshold(body.get("windWarningThreshold"));
        if (body.containsKey("stressWarningThreshold")) cfg.setStressWarningThreshold(body.get("stressWarningThreshold"));
        configService.save(cfg);
        auditService.log("THRESHOLDS_UPDATED", "SENSORS", "Updated demonstration sensor thresholds");
        return buildThresholdDto(cfg);
    }

    private Map<String, Object> buildThresholdDto(SystemConfig cfg) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("tempHighThreshold", cfg.getTempHighThreshold());
        m.put("tempCriticalThreshold", cfg.getTempCriticalThreshold());
        m.put("vibrationWarningThreshold", cfg.getVibrationWarningThreshold());
        m.put("vibrationCriticalThreshold", cfg.getVibrationCriticalThreshold());
        m.put("alignmentWarningThreshold", cfg.getAlignmentWarningThreshold());
        m.put("alignmentCriticalThreshold", cfg.getAlignmentCriticalThreshold());
        m.put("rainfallWarningThreshold", cfg.getRainfallWarningThreshold());
        m.put("windWarningThreshold", cfg.getWindWarningThreshold());
        m.put("stressWarningThreshold", cfg.getStressWarningThreshold());
        return m;
    }
}
