package com.railguard.service;

import com.railguard.model.*;
import com.railguard.repository.RiskAssessmentLogRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
public class HealthAndRiskEngineService {

    private final RiskAssessmentLogRepository riskLogRepo;

    public HealthAndRiskEngineService(RiskAssessmentLogRepository riskLogRepo) {
        this.riskLogRepo = riskLogRepo;
    }

    public record EvaluationOutcome(
            double healthScore,
            HealthCategory healthCategory,
            String healthExplanation,
            double riskScore,
            RiskLevel riskLevel,
            String riskReasons,
            String recommendedAction,
            List<String> abnormalParameters,
            RiskAssessmentLog riskLog
    ) {}

    public EvaluationOutcome evaluate(RailwayAsset asset, SensorReading reading, SystemConfig cfg) {
        // 1. Infrastructure Health Score (0 - 100)
        // Base comes from Track Condition Index (35%), Structural Stress inverse (25%),
        // Vibration health (15%), Alignment health (15%), Signal & Obstruction integrity (10%).
        double trackPart = reading.getTrackConditionIndex() * 0.35;
        double stressPart = Math.max(0.0, 100.0 - reading.getInfrastructureStress()) * 0.25;
        double vibHealth = Math.max(0.0, 100.0 - Math.max(0.0, reading.getVibration() - 1.5) * 10.5) * 0.15;
        double alignHealth = Math.max(0.0, 100.0 - Math.max(0.0, reading.getAlignmentDeviation() - 0.8) * 11.0) * 0.15;
        double signalObstructionHealth = (reading.isObstructionDetected() ? 0.0 : reading.getSignalStatusScore()) * 0.10;

        double tempPenalty = 0.0;
        if (reading.getTrackTemperature() > cfg.getTempHighThreshold()) {
            tempPenalty = Math.min(18.0, (reading.getTrackTemperature() - cfg.getTempHighThreshold()) * 0.9);
        }
        double weatherPenalty = 0.0;
        if (reading.getRainfall() > cfg.getRainfallWarningThreshold()) {
            weatherPenalty += Math.min(8.0, (reading.getRainfall() - cfg.getRainfallWarningThreshold()) * 0.15);
        }
        if (reading.getWindSpeed() > cfg.getWindWarningThreshold()) {
            weatherPenalty += Math.min(6.0, (reading.getWindSpeed() - cfg.getWindWarningThreshold()) * 0.12);
        }

        double rawHealth = trackPart + stressPart + vibHealth + alignHealth + signalObstructionHealth
                - tempPenalty - weatherPenalty;
        double healthScore = round2(clamp(rawHealth, 5.0, 100.0));
        HealthCategory healthCategory = classifyHealth(healthScore);

        String healthExplanation = String.format(
                "Health %.1f/100 (%s) = Track Condition (%.1f/35) + Low Stress (%.1f/25) + Vibration Stability (%.1f/15) + "
                        + "Alignment Integrity (%.1f/15) + Signal/Clearance (%.1f/10) - Thermal Penalty (%.1f) - Weather Penalty (%.1f).",
                healthScore, healthCategory.name(), trackPart, stressPart, vibHealth, alignHealth,
                signalObstructionHealth, tempPenalty, weatherPenalty
        );

        // 2. Normalized Risk Factors (0 - 100 each, demonstration scale)
        double tempFactor = clamp(((reading.getTrackTemperature() - 32.0) / 30.0) * 100.0, 0.0, 100.0);
        double vibFactor = clamp(((reading.getVibration() - 2.2) / 9.5) * 100.0, 0.0, 100.0);
        double deteriorationFactor = clamp(
                (100.0 - reading.getTrackConditionIndex()) * 0.65 + (reading.getAlignmentDeviation() * 5.5),
                0.0, 100.0
        );
        double obstructionFactor = reading.isObstructionDetected() ? 100.0 : 0.0;
        double signalFactor = clamp((100.0 - reading.getSignalStatusScore()) * 1.25, 0.0, 100.0);
        double weatherFactor = clamp(
                (reading.getRainfall() / 90.0) * 60.0 + Math.max(0.0, reading.getWindSpeed() - 25.0) * 0.85,
                0.0, 100.0
        );
        double mlAnomalyFactor = clamp(reading.getMlAnomalyScore(), 0.0, 100.0);

        double weightSum = cfg.getWeightTemperature() + cfg.getWeightVibration() + cfg.getWeightDeterioration()
                + cfg.getWeightObstruction() + cfg.getWeightSignal() + cfg.getWeightWeather() + cfg.getWeightMlAnomaly();
        if (weightSum <= 0.001) weightSum = 1.0;

        double weightedRisk = (
                tempFactor * cfg.getWeightTemperature()
                        + vibFactor * cfg.getWeightVibration()
                        + deteriorationFactor * cfg.getWeightDeterioration()
                        + obstructionFactor * cfg.getWeightObstruction()
                        + signalFactor * cfg.getWeightSignal()
                        + weatherFactor * cfg.getWeightWeather()
                        + mlAnomalyFactor * cfg.getWeightMlAnomaly()
        ) / weightSum;

        // Hazard boost when extreme single-point critical fault occurs (e.g., track obstruction or severe stress)
        double maxFactor = Math.max(
                Math.max(tempFactor, vibFactor),
                Math.max(Math.max(deteriorationFactor, obstructionFactor), Math.max(signalFactor, reading.getInfrastructureStress()))
        );
        if (reading.isObstructionDetected()) {
            weightedRisk = Math.max(weightedRisk, 74.0);
        } else if (maxFactor >= 85.0) {
            weightedRisk = Math.max(weightedRisk, weightedRisk * 0.65 + maxFactor * 0.35);
        }

        double riskScore = round2(clamp(weightedRisk, 0.0, 100.0));
        RiskLevel riskLevel = classifyRisk(riskScore);

        List<String> abnormal = new ArrayList<>();
        List<String> reasons = new ArrayList<>();
        List<String> actions = new ArrayList<>();

        if (reading.getTrackTemperature() >= cfg.getTempHighThreshold()) {
            abnormal.add("Track Temperature");
            reasons.add(String.format("Track temp %.1f°C exceeds demo threshold (%.1f°C)", reading.getTrackTemperature(), cfg.getTempHighThreshold()));
            actions.add("Inspect rail expansion joints and neutral temperature stress");
        }
        if (reading.getVibration() >= cfg.getVibrationWarningThreshold()) {
            abnormal.add("Vibration");
            reasons.add(String.format("Vibration %.2f mm/s exceeds demo limit (%.1f mm/s)", reading.getVibration(), cfg.getVibrationWarningThreshold()));
            actions.add("Check rail fasteners, sleeper seating, and bearing impacts");
        }
        if (reading.getAlignmentDeviation() >= cfg.getAlignmentWarningThreshold()) {
            abnormal.add("Track Alignment");
            reasons.add(String.format("Alignment deviation %.2f mm above demo limit (%.1f mm)", reading.getAlignmentDeviation(), cfg.getAlignmentWarningThreshold()));
            actions.add("Schedule track geometry tamping and laser alignment check");
        }
        if (reading.getTrackConditionIndex() < 65.0) {
            abnormal.add("Track Condition");
            reasons.add(String.format("Track condition index degraded to %.1f/100", reading.getTrackConditionIndex()));
            actions.add("Perform ultrasonic rail flaw and ballast bed inspection");
        }
        if (reading.isObstructionDetected()) {
            abnormal.add("Obstruction");
            reasons.add("Foreign object / corridor obstruction flag active");
            actions.add("Dispatch patrol crew for immediate track clearance verification");
        }
        if (reading.getSignalStatusScore() < 75.0) {
            abnormal.add("Signal Status");
            reasons.add(String.format("Signal integrity dropped to %.1f/100 (%s)", reading.getSignalStatusScore(), reading.getSignalAspect()));
            actions.add("Run interlocking diagnostics and signal relay check");
        }
        if (reading.getRainfall() >= cfg.getRainfallWarningThreshold() || reading.getWindSpeed() >= cfg.getWindWarningThreshold()) {
            abnormal.add("Weather");
            reasons.add(String.format("Adverse weather: rainfall %.1f mm/hr, wind %.1f km/h", reading.getRainfall(), reading.getWindSpeed()));
            actions.add("Inspect corridor drainage culverts and overhead line stability");
        }
        if (reading.getInfrastructureStress() >= cfg.getStressWarningThreshold()) {
            abnormal.add("Infrastructure Stress");
            reasons.add(String.format("Structural stress index elevated at %.1f/100", reading.getInfrastructureStress()));
            actions.add("Conduct load-bearing structural and pier deflection review");
        }
        if (reading.isMlAnomalous()) {
            reasons.add(String.format("Isolation Forest flagged multivariate anomaly (score %.1f/100)", reading.getMlAnomalyScore()));
        }

        if (reasons.isEmpty()) {
            reasons.add("All monitored parameters within nominal demonstration operating envelope");
        }
        if (actions.isEmpty()) {
            actions.add("Continue routine automated telemetry monitoring");
        }

        RiskAssessmentLog log = new RiskAssessmentLog();
        log.setAssetId(asset.getId());
        log.setAssetName(asset.getName());
        log.setSectionId(asset.getSectionId());
        log.setRiskScore(riskScore);
        log.setRiskLevel(riskLevel);
        log.setTemperatureFactor(round2(tempFactor));
        log.setVibrationFactor(round2(vibFactor));
        log.setDeteriorationFactor(round2(deteriorationFactor));
        log.setObstructionFactor(round2(obstructionFactor));
        log.setSignalFactor(round2(signalFactor));
        log.setWeatherFactor(round2(weatherFactor));
        log.setMlAnomalyFactor(round2(mlAnomalyFactor));
        log.setContributingReasons(String.join("; ", reasons));
        log.setRecommendedAction(String.join("; ", actions));
        log.setAssessedAt(Instant.now());
        riskLogRepo.save(log);

        return new EvaluationOutcome(
                healthScore,
                healthCategory,
                healthExplanation,
                riskScore,
                riskLevel,
                String.join("; ", reasons),
                String.join("; ", actions),
                abnormal,
                log
        );
    }

    public HealthCategory classifyHealth(double score) {
        if (score >= 85.0) return HealthCategory.EXCELLENT;
        if (score >= 70.0) return HealthCategory.GOOD;
        if (score >= 50.0) return HealthCategory.MODERATE;
        if (score >= 30.0) return HealthCategory.POOR;
        return HealthCategory.CRITICAL;
    }

    public RiskLevel classifyRisk(double riskScore) {
        // Demonstration thresholds: <30 Low, 30-<60 Medium, 60-<80 High, 80-100 Critical
        if (riskScore < 30.0) return RiskLevel.LOW;
        if (riskScore < 60.0) return RiskLevel.MEDIUM;
        if (riskScore < 80.0) return RiskLevel.HIGH;
        return RiskLevel.CRITICAL;
    }

    private double clamp(double val, double min, double max) {
        return Math.max(min, Math.min(max, val));
    }

    private double round2(double val) {
        return Math.round(val * 100.0) / 100.0;
    }
}
