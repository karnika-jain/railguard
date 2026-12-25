package com.railguard.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "sensor_readings", indexes = {
        @Index(name = "idx_sensor_asset_time", columnList = "assetId, recordedAt"),
        @Index(name = "idx_sensor_time", columnList = "recordedAt")
})
public class SensorReading {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String assetId;

    private String assetName;
    private String sectionId;

    private double trackTemperature;      // Celsius
    private double vibration;             // mm/s
    private double alignmentDeviation;    // mm
    private double trackConditionIndex;   // 0-100
    private boolean obstructionDetected;  // true/false
    private double signalStatusScore;     // 0-100 (100 = Green/Clear)
    private String signalAspect;          // GREEN, YELLOW, RED, FAULT
    private double rainfall;              // mm/hr
    private double humidity;              // %
    private double windSpeed;             // km/h
    private double infrastructureStress;  // 0-100

    private double healthScore;
    private double riskScore;

    @Enumerated(EnumType.STRING)
    private RiskLevel riskLevel;

    private double mlAnomalyScore;
    private boolean mlAnomalous;
    private String mlClassification;
    private String mlInspectionCategory;

    @Column(length = 800)
    private String mlTopDeviations;

    @Column(length = 500)
    private String abnormalParameters;

    private boolean abnormal;
    private String activeScenario;

    @Column(nullable = false)
    private Instant recordedAt = Instant.now();

    public SensorReading() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getAssetId() { return assetId; }
    public void setAssetId(String assetId) { this.assetId = assetId; }
    public String getAssetName() { return assetName; }
    public void setAssetName(String assetName) { this.assetName = assetName; }
    public String getSectionId() { return sectionId; }
    public void setSectionId(String sectionId) { this.sectionId = sectionId; }
    public double getTrackTemperature() { return trackTemperature; }
    public void setTrackTemperature(double trackTemperature) { this.trackTemperature = trackTemperature; }
    public double getVibration() { return vibration; }
    public void setVibration(double vibration) { this.vibration = vibration; }
    public double getAlignmentDeviation() { return alignmentDeviation; }
    public void setAlignmentDeviation(double alignmentDeviation) { this.alignmentDeviation = alignmentDeviation; }
    public double getTrackConditionIndex() { return trackConditionIndex; }
    public void setTrackConditionIndex(double trackConditionIndex) { this.trackConditionIndex = trackConditionIndex; }
    public boolean isObstructionDetected() { return obstructionDetected; }
    public void setObstructionDetected(boolean obstructionDetected) { this.obstructionDetected = obstructionDetected; }
    public double getSignalStatusScore() { return signalStatusScore; }
    public void setSignalStatusScore(double signalStatusScore) { this.signalStatusScore = signalStatusScore; }
    public String getSignalAspect() { return signalAspect; }
    public void setSignalAspect(String signalAspect) { this.signalAspect = signalAspect; }
    public double getRainfall() { return rainfall; }
    public void setRainfall(double rainfall) { this.rainfall = rainfall; }
    public double getHumidity() { return humidity; }
    public void setHumidity(double humidity) { this.humidity = humidity; }
    public double getWindSpeed() { return windSpeed; }
    public void setWindSpeed(double windSpeed) { this.windSpeed = windSpeed; }
    public double getInfrastructureStress() { return infrastructureStress; }
    public void setInfrastructureStress(double infrastructureStress) { this.infrastructureStress = infrastructureStress; }
    public double getHealthScore() { return healthScore; }
    public void setHealthScore(double healthScore) { this.healthScore = healthScore; }
    public double getRiskScore() { return riskScore; }
    public void setRiskScore(double riskScore) { this.riskScore = riskScore; }
    public RiskLevel getRiskLevel() { return riskLevel; }
    public void setRiskLevel(RiskLevel riskLevel) { this.riskLevel = riskLevel; }
    public double getMlAnomalyScore() { return mlAnomalyScore; }
    public void setMlAnomalyScore(double mlAnomalyScore) { this.mlAnomalyScore = mlAnomalyScore; }
    public boolean isMlAnomalous() { return mlAnomalous; }
    public void setMlAnomalous(boolean mlAnomalous) { this.mlAnomalous = mlAnomalous; }
    public String getMlClassification() { return mlClassification; }
    public void setMlClassification(String mlClassification) { this.mlClassification = mlClassification; }
    public String getMlInspectionCategory() { return mlInspectionCategory; }
    public void setMlInspectionCategory(String mlInspectionCategory) { this.mlInspectionCategory = mlInspectionCategory; }
    public String getMlTopDeviations() { return mlTopDeviations; }
    public void setMlTopDeviations(String mlTopDeviations) { this.mlTopDeviations = mlTopDeviations; }
    public String getAbnormalParameters() { return abnormalParameters; }
    public void setAbnormalParameters(String abnormalParameters) { this.abnormalParameters = abnormalParameters; }
    public boolean isAbnormal() { return abnormal; }
    public void setAbnormal(boolean abnormal) { this.abnormal = abnormal; }
    public String getActiveScenario() { return activeScenario; }
    public void setActiveScenario(String activeScenario) { this.activeScenario = activeScenario; }
    public Instant getRecordedAt() { return recordedAt; }
    public void setRecordedAt(Instant recordedAt) { this.recordedAt = recordedAt; }
}
