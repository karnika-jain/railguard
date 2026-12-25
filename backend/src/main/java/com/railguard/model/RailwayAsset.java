package com.railguard.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "railway_assets")
public class RailwayAsset {
    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AssetCategory category;

    @Column(nullable = false)
    private String sectionId;

    private String sectionName;

    @Column(nullable = false)
    private String location;

    private double kilometerPost;
    private double mapX;
    private double mapY;

    private double healthScore = 92.0;

    @Enumerated(EnumType.STRING)
    private HealthCategory healthCategory = HealthCategory.EXCELLENT;

    private double riskScore = 12.0;

    @Enumerated(EnumType.STRING)
    private RiskLevel riskLevel = RiskLevel.LOW;

    private double mlAnomalyScore = 10.0;
    private boolean mlAnomalous = false;

    private LocalDate lastInspectionDate;

    @Enumerated(EnumType.STRING)
    private OperationalStatus operationalStatus = OperationalStatus.OPERATIONAL;

    @Column(length = 1200)
    private String healthExplanation;

    @Column(length = 1200)
    private String riskReasons;

    @Column(length = 800)
    private String recommendedAction;

    private String specifications;

    private Instant updatedAt = Instant.now();

    public RailwayAsset() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public AssetCategory getCategory() { return category; }
    public void setCategory(AssetCategory category) { this.category = category; }
    public String getSectionId() { return sectionId; }
    public void setSectionId(String sectionId) { this.sectionId = sectionId; }
    public String getSectionName() { return sectionName; }
    public void setSectionName(String sectionName) { this.sectionName = sectionName; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public double getKilometerPost() { return kilometerPost; }
    public void setKilometerPost(double kilometerPost) { this.kilometerPost = kilometerPost; }
    public double getMapX() { return mapX; }
    public void setMapX(double mapX) { this.mapX = mapX; }
    public double getMapY() { return mapY; }
    public void setMapY(double mapY) { this.mapY = mapY; }
    public double getHealthScore() { return healthScore; }
    public void setHealthScore(double healthScore) { this.healthScore = healthScore; }
    public HealthCategory getHealthCategory() { return healthCategory; }
    public void setHealthCategory(HealthCategory healthCategory) { this.healthCategory = healthCategory; }
    public double getRiskScore() { return riskScore; }
    public void setRiskScore(double riskScore) { this.riskScore = riskScore; }
    public RiskLevel getRiskLevel() { return riskLevel; }
    public void setRiskLevel(RiskLevel riskLevel) { this.riskLevel = riskLevel; }
    public double getMlAnomalyScore() { return mlAnomalyScore; }
    public void setMlAnomalyScore(double mlAnomalyScore) { this.mlAnomalyScore = mlAnomalyScore; }
    public boolean isMlAnomalous() { return mlAnomalous; }
    public void setMlAnomalous(boolean mlAnomalous) { this.mlAnomalous = mlAnomalous; }
    public LocalDate getLastInspectionDate() { return lastInspectionDate; }
    public void setLastInspectionDate(LocalDate lastInspectionDate) { this.lastInspectionDate = lastInspectionDate; }
    public OperationalStatus getOperationalStatus() { return operationalStatus; }
    public void setOperationalStatus(OperationalStatus operationalStatus) { this.operationalStatus = operationalStatus; }
    public String getHealthExplanation() { return healthExplanation; }
    public void setHealthExplanation(String healthExplanation) { this.healthExplanation = healthExplanation; }
    public String getRiskReasons() { return riskReasons; }
    public void setRiskReasons(String riskReasons) { this.riskReasons = riskReasons; }
    public String getRecommendedAction() { return recommendedAction; }
    public void setRecommendedAction(String recommendedAction) { this.recommendedAction = recommendedAction; }
    public String getSpecifications() { return specifications; }
    public void setSpecifications(String specifications) { this.specifications = specifications; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
