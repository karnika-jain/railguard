package com.railguard.controller;

import com.railguard.model.*;
import com.railguard.repository.*;
import com.railguard.service.AuditService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
public class NetworkAssetController {

    private final RailwaySectionRepository sectionRepo;
    private final RailwayAssetRepository assetRepo;
    private final SensorReadingRepository readingRepo;
    private final InspectionRecordRepository inspectionRepo;
    private final RiskAssessmentLogRepository riskLogRepo;
    private final AlertRepository alertRepo;
    private final MaintenanceTaskRepository taskRepo;
    private final AuditService auditService;

    public NetworkAssetController(
            RailwaySectionRepository sectionRepo,
            RailwayAssetRepository assetRepo,
            SensorReadingRepository readingRepo,
            InspectionRecordRepository inspectionRepo,
            RiskAssessmentLogRepository riskLogRepo,
            AlertRepository alertRepo,
            MaintenanceTaskRepository taskRepo,
            AuditService auditService) {
        this.sectionRepo = sectionRepo;
        this.assetRepo = assetRepo;
        this.readingRepo = readingRepo;
        this.inspectionRepo = inspectionRepo;
        this.riskLogRepo = riskLogRepo;
        this.alertRepo = alertRepo;
        this.taskRepo = taskRepo;
        this.auditService = auditService;
    }

    public record AssetRequest(
            String id,
            @NotBlank String name,
            @NotNull AssetCategory category,
            @NotBlank String sectionId,
            @NotBlank String location,
            Double kilometerPost,
            Double mapX,
            Double mapY,
            Double healthScore,
            OperationalStatus operationalStatus,
            LocalDate lastInspectionDate,
            String specifications
    ) {}

    @GetMapping("/network/sections")
    public List<Map<String, Object>> getSections() {
        List<RailwaySection> sections = sectionRepo.findAll();
        List<RailwayAsset> assets = assetRepo.findAll();
        return sections.stream().map(sec -> {
            List<RailwayAsset> secAssets = assets.stream()
                    .filter(a -> a.getSectionId().equals(sec.getId())).toList();
            double avgHealth = secAssets.isEmpty() ? 100.0 :
                    Math.round(secAssets.stream().mapToDouble(RailwayAsset::getHealthScore).average().orElse(100.0) * 10.0) / 10.0;
            double maxRisk = secAssets.stream().mapToDouble(RailwayAsset::getRiskScore).max().orElse(0.0);
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", sec.getId());
            map.put("name", sec.getName());
            map.put("corridorCode", sec.getCorridorCode());
            map.put("region", sec.getRegion());
            map.put("lengthKm", sec.getLengthKm());
            map.put("maxSpeedKmh", sec.getMaxSpeedKmh());
            map.put("description", sec.getDescription());
            map.put("assetCount", secAssets.size());
            map.put("avgHealthScore", avgHealth);
            map.put("maxRiskScore", Math.round(maxRisk * 10.0) / 10.0);
            return map;
        }).toList();
    }

    @GetMapping("/assets")
    public List<RailwayAsset> listAssets(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) AssetCategory category,
            @RequestParam(required = false) String sectionId,
            @RequestParam(required = false) RiskLevel riskLevel) {
        return assetRepo.findAllByOrderByRiskScoreDesc().stream()
                .filter(a -> category == null || a.getCategory() == category)
                .filter(a -> sectionId == null || sectionId.isBlank() || a.getSectionId().equals(sectionId))
                .filter(a -> riskLevel == null || a.getRiskLevel() == riskLevel)
                .filter(a -> search == null || search.isBlank()
                        || a.getName().toLowerCase().contains(search.toLowerCase())
                        || a.getId().toLowerCase().contains(search.toLowerCase())
                        || a.getLocation().toLowerCase().contains(search.toLowerCase()))
                .toList();
    }

    @GetMapping("/assets/{id}")
    public Map<String, Object> getAssetDetail(@PathVariable String id) {
        RailwayAsset asset = assetRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Asset not found: " + id));
        var latestReading = readingRepo.findFirstByAssetIdOrderByRecordedAtDesc(id).orElse(null);
        var recentReadings = readingRepo.findByAssetIdOrderByRecordedAtDesc(id, PageRequest.of(0, 20));
        var inspections = inspectionRepo.findByAssetIdOrderByInspectionDateDesc(id);
        var riskHistory = riskLogRepo.findByAssetIdOrderByAssessedAtDesc(id, PageRequest.of(0, 15));
        var alerts = alertRepo.findByAssetIdOrderByCreatedAtDesc(id, PageRequest.of(0, 10));
        var tasks = taskRepo.findByAssetIdOrderByCreatedAtDesc(id);

        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("asset", asset);
        detail.put("latestReading", latestReading);
        detail.put("recentReadings", recentReadings);
        detail.put("inspections", inspections);
        detail.put("riskHistory", riskHistory);
        detail.put("alerts", alerts);
        detail.put("maintenanceTasks", tasks);
        return detail;
    }

    @PostMapping("/assets")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER')")
    public RailwayAsset createAsset(@Valid @RequestBody AssetRequest req) {
        RailwaySection section = sectionRepo.findById(req.sectionId())
                .orElseThrow(() -> new IllegalArgumentException("Invalid sectionId: " + req.sectionId()));

        String id = (req.id() != null && !req.id().isBlank())
                ? req.id().trim().toUpperCase()
                : "AST-" + req.category().name().substring(0, 3) + "-" + (100 + new Random().nextInt(899));
        if (assetRepo.existsById(id)) {
            throw new IllegalArgumentException("Asset ID already exists: " + id);
        }

        RailwayAsset asset = new RailwayAsset();
        asset.setId(id);
        applyRequest(asset, req, section);
        RailwayAsset saved = assetRepo.save(asset);
        auditService.log("ASSET_CREATED", "NETWORK", "Added asset " + saved.getId() + " (" + saved.getName() + ")");
        return saved;
    }

    @PutMapping("/assets/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER')")
    public RailwayAsset updateAsset(@PathVariable String id, @Valid @RequestBody AssetRequest req) {
        RailwayAsset asset = assetRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Asset not found: " + id));
        RailwaySection section = sectionRepo.findById(req.sectionId())
                .orElseThrow(() -> new IllegalArgumentException("Invalid sectionId: " + req.sectionId()));
        applyRequest(asset, req, section);
        RailwayAsset saved = assetRepo.save(asset);
        auditService.log("ASSET_UPDATED", "NETWORK", "Updated asset " + saved.getId());
        return saved;
    }

    @DeleteMapping("/assets/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','SAFETY_ENGINEER')")
    public Map<String, String> deleteAsset(@PathVariable String id) {
        if (!assetRepo.existsById(id)) {
            throw new NoSuchElementException("Asset not found: " + id);
        }
        assetRepo.deleteById(id);
        auditService.log("ASSET_DELETED", "NETWORK", "Deleted asset " + id);
        return Map.of("deleted", id);
    }

    private void applyRequest(RailwayAsset asset, AssetRequest req, RailwaySection section) {
        asset.setName(req.name().trim());
        asset.setCategory(req.category());
        asset.setSectionId(section.getId());
        asset.setSectionName(section.getName());
        asset.setLocation(req.location().trim());
        asset.setKilometerPost(req.kilometerPost() != null ? req.kilometerPost() : 10.0);
        asset.setMapX(req.mapX() != null ? req.mapX() : 450.0);
        asset.setMapY(req.mapY() != null ? req.mapY() : 250.0);
        if (req.healthScore() != null) {
            asset.setHealthScore(req.healthScore());
        }
        asset.setOperationalStatus(req.operationalStatus() != null ? req.operationalStatus() : OperationalStatus.OPERATIONAL);
        asset.setLastInspectionDate(req.lastInspectionDate() != null ? req.lastInspectionDate() : LocalDate.now());
        asset.setSpecifications(req.specifications());
        asset.setUpdatedAt(Instant.now());
    }
}
