package com.railguard.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "system_config")
public class SystemConfig {
    @Id
    private Long id = 1L;

    private boolean simulationRunning = true;
    private int simulationIntervalMs = 4000;

    @Enumerated(EnumType.STRING)
    private SimulationScenario activeScenario = SimulationScenario.NORMAL;

    private double scenarioIntensity = 1.0; // 0.5 to 2.0
    private String targetAssetId;           // null = all/corridor
    private String targetSectionId;         // null = all

    private boolean mlIntegrationEnabled = true;

    // Configurable Risk Weights (sum normalized dynamically)
    private double weightTemperature = 0.14;
    private double weightVibration = 0.18;
    private double weightDeterioration = 0.18;
    private double weightObstruction = 0.16;
    private double weightSignal = 0.12;
    private double weightWeather = 0.10;
    private double weightMlAnomaly = 0.12;

    // Configurable Sensor Alert Thresholds
    private double tempHighThreshold = 45.0;
    private double tempCriticalThreshold = 55.0;
    private double vibrationWarningThreshold = 5.0;
    private double vibrationCriticalThreshold = 8.5;
    private double alignmentWarningThreshold = 3.5;
    private double alignmentCriticalThreshold = 6.5;
    private double rainfallWarningThreshold = 35.0;
    private double windWarningThreshold = 55.0;
    private double stressWarningThreshold = 60.0;

    private Instant updatedAt = Instant.now();

    public SystemConfig() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public boolean isSimulationRunning() { return simulationRunning; }
    public void setSimulationRunning(boolean simulationRunning) { this.simulationRunning = simulationRunning; }
    public int getSimulationIntervalMs() { return simulationIntervalMs; }
    public void setSimulationIntervalMs(int simulationIntervalMs) { this.simulationIntervalMs = simulationIntervalMs; }
    public SimulationScenario getActiveScenario() { return activeScenario; }
    public void setActiveScenario(SimulationScenario activeScenario) { this.activeScenario = activeScenario; }
    public double getScenarioIntensity() { return scenarioIntensity; }
    public void setScenarioIntensity(double scenarioIntensity) { this.scenarioIntensity = scenarioIntensity; }
    public String getTargetAssetId() { return targetAssetId; }
    public void setTargetAssetId(String targetAssetId) { this.targetAssetId = targetAssetId; }
    public String getTargetSectionId() { return targetSectionId; }
    public void setTargetSectionId(String targetSectionId) { this.targetSectionId = targetSectionId; }
    public boolean isMlIntegrationEnabled() { return mlIntegrationEnabled; }
    public void setMlIntegrationEnabled(boolean mlIntegrationEnabled) { this.mlIntegrationEnabled = mlIntegrationEnabled; }
    public double getWeightTemperature() { return weightTemperature; }
    public void setWeightTemperature(double weightTemperature) { this.weightTemperature = weightTemperature; }
    public double getWeightVibration() { return weightVibration; }
    public void setWeightVibration(double weightVibration) { this.weightVibration = weightVibration; }
    public double getWeightDeterioration() { return weightDeterioration; }
    public void setWeightDeterioration(double weightDeterioration) { this.weightDeterioration = weightDeterioration; }
    public double getWeightObstruction() { return weightObstruction; }
    public void setWeightObstruction(double weightObstruction) { this.weightObstruction = weightObstruction; }
    public double getWeightSignal() { return weightSignal; }
    public void setWeightSignal(double weightSignal) { this.weightSignal = weightSignal; }
    public double getWeightWeather() { return weightWeather; }
    public void setWeightWeather(double weightWeather) { this.weightWeather = weightWeather; }
    public double getWeightMlAnomaly() { return weightMlAnomaly; }
    public void setWeightMlAnomaly(double weightMlAnomaly) { this.weightMlAnomaly = weightMlAnomaly; }
    public double getTempHighThreshold() { return tempHighThreshold; }
    public void setTempHighThreshold(double tempHighThreshold) { this.tempHighThreshold = tempHighThreshold; }
    public double getTempCriticalThreshold() { return tempCriticalThreshold; }
    public void setTempCriticalThreshold(double tempCriticalThreshold) { this.tempCriticalThreshold = tempCriticalThreshold; }
    public double getVibrationWarningThreshold() { return vibrationWarningThreshold; }
    public void setVibrationWarningThreshold(double vibrationWarningThreshold) { this.vibrationWarningThreshold = vibrationWarningThreshold; }
    public double getVibrationCriticalThreshold() { return vibrationCriticalThreshold; }
    public void setVibrationCriticalThreshold(double vibrationCriticalThreshold) { this.vibrationCriticalThreshold = vibrationCriticalThreshold; }
    public double getAlignmentWarningThreshold() { return alignmentWarningThreshold; }
    public void setAlignmentWarningThreshold(double alignmentWarningThreshold) { this.alignmentWarningThreshold = alignmentWarningThreshold; }
    public double getAlignmentCriticalThreshold() { return alignmentCriticalThreshold; }
    public void setAlignmentCriticalThreshold(double alignmentCriticalThreshold) { this.alignmentCriticalThreshold = alignmentCriticalThreshold; }
    public double getRainfallWarningThreshold() { return rainfallWarningThreshold; }
    public void setRainfallWarningThreshold(double rainfallWarningThreshold) { this.rainfallWarningThreshold = rainfallWarningThreshold; }
    public double getWindWarningThreshold() { return windWarningThreshold; }
    public void setWindWarningThreshold(double windWarningThreshold) { this.windWarningThreshold = windWarningThreshold; }
    public double getStressWarningThreshold() { return stressWarningThreshold; }
    public void setStressWarningThreshold(double stressWarningThreshold) { this.stressWarningThreshold = stressWarningThreshold; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
