package com.railguard.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "risk_assessment_logs", indexes = {
        @Index(name = "idx_risk_asset_time", columnList = "assetId, assessedAt")
})
public class RiskAssessmentLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String assetId;

    private String assetName;
    private String sectionId;
    private double riskScore;

    @Enumerated(EnumType.STRING)
    private RiskLevel riskLevel;

    private double temperatureFactor;
    private double vibrationFactor;
    private double deteriorationFactor;
    private double obstructionFactor;
    private double signalFactor;
    private double weatherFactor;
    private double mlAnomalyFactor;

    @Column(length = 1000)
    private String contributingReasons;

    @Column(length = 500)
    private String recommendedAction;

    private Instant assessedAt = Instant.now();

    public RiskAssessmentLog() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getAssetId() { return assetId; }
    public void setAssetId(String assetId) { this.assetId = assetId; }
    public String getAssetName() { return assetName; }
    public void setAssetName(String assetName) { this.assetName = assetName; }
    public String getSectionId() { return sectionId; }
    public void setSectionId(String sectionId) { this.sectionId = sectionId; }
    public double getRiskScore() { return riskScore; }
    public void setRiskScore(double riskScore) { this.riskScore = riskScore; }
    public RiskLevel getRiskLevel() { return riskLevel; }
    public void setRiskLevel(RiskLevel riskLevel) { this.riskLevel = riskLevel; }
    public double getTemperatureFactor() { return temperatureFactor; }
    public void setTemperatureFactor(double temperatureFactor) { this.temperatureFactor = temperatureFactor; }
    public double getVibrationFactor() { return vibrationFactor; }
    public void setVibrationFactor(double vibrationFactor) { this.vibrationFactor = vibrationFactor; }
    public double getDeteriorationFactor() { return deteriorationFactor; }
    public void setDeteriorationFactor(double deteriorationFactor) { this.deteriorationFactor = deteriorationFactor; }
    public double getObstructionFactor() { return obstructionFactor; }
    public void setObstructionFactor(double obstructionFactor) { this.obstructionFactor = obstructionFactor; }
    public double getSignalFactor() { return signalFactor; }
    public void setSignalFactor(double signalFactor) { this.signalFactor = signalFactor; }
    public double getWeatherFactor() { return weatherFactor; }
    public void setWeatherFactor(double weatherFactor) { this.weatherFactor = weatherFactor; }
    public double getMlAnomalyFactor() { return mlAnomalyFactor; }
    public void setMlAnomalyFactor(double mlAnomalyFactor) { this.mlAnomalyFactor = mlAnomalyFactor; }
    public String getContributingReasons() { return contributingReasons; }
    public void setContributingReasons(String contributingReasons) { this.contributingReasons = contributingReasons; }
    public String getRecommendedAction() { return recommendedAction; }
    public void setRecommendedAction(String recommendedAction) { this.recommendedAction = recommendedAction; }
    public Instant getAssessedAt() { return assessedAt; }
    public void setAssessedAt(Instant assessedAt) { this.assessedAt = assessedAt; }
}
