package com.railguard.service;

import com.railguard.model.SensorReading;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.util.*;

@Service
public class MlClientService {

    private final RestClient restClient;
    private final String baseUrl;
    private volatile boolean mlServiceAvailable = false;
    private volatile Instant lastCheckedAt = Instant.now();
    private volatile String lastStatusMessage = "Initializing ML connection";
    private volatile Map<String, Object> cachedHealthInfo = Map.of();

    public MlClientService(
            @Value("${railguard.ml.base-url}") String baseUrl,
            @Value("${railguard.ml.timeout-ms:1800}") int timeoutMs) {
        this.baseUrl = baseUrl;
        SimpleClientHttpRequestFactory rf = new SimpleClientHttpRequestFactory();
        rf.setConnectTimeout(timeoutMs);
        rf.setReadTimeout(timeoutMs);
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(rf)
                .build();
    }

    public record MlPredictionResult(
            boolean mlServiceOnline,
            String classification,
            boolean isAnomalous,
            double normalizedAnomalyScore,
            List<Map<String, Object>> contributingDeviations,
            String recommendedInspectionCategory,
            String summaryText
    ) {}

    @SuppressWarnings("unchecked")
    public Map<String, Object> checkHealth() {
        lastCheckedAt = Instant.now();
        try {
            Map<String, Object> resp = restClient.get()
                    .uri("/health")
                    .retrieve()
                    .body(Map.class);
            if (resp != null && "UP".equalsIgnoreCase(String.valueOf(resp.get("status")))) {
                mlServiceAvailable = true;
                lastStatusMessage = "ML Service Online (Isolation Forest)";
                cachedHealthInfo = resp;
                return Map.of(
                        "available", true,
                        "status", "ONLINE",
                        "baseUrl", baseUrl,
                        "lastCheckedAt", lastCheckedAt.toString(),
                        "details", resp
                );
            }
        } catch (Exception ex) {
            mlServiceAvailable = false;
            lastStatusMessage = "ML Service Unavailable — Rule-based fallback active";
        }
        return Map.of(
                "available", false,
                "status", "UNAVAILABLE_FALLBACK_ACTIVE",
                "baseUrl", baseUrl,
                "lastCheckedAt", lastCheckedAt.toString(),
                "message", lastStatusMessage
        );
    }

    @SuppressWarnings("unchecked")
    public MlPredictionResult predict(SensorReading reading, boolean mlEnabled) {
        if (!mlEnabled) {
            return ruleBasedFallback(reading, "ML integration disabled in configuration; using deterministic fallback.");
        }
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("assetId", reading.getAssetId());
            body.put("trackTemperature", reading.getTrackTemperature());
            body.put("vibration", reading.getVibration());
            body.put("alignmentDeviation", reading.getAlignmentDeviation());
            body.put("trackConditionIndex", reading.getTrackConditionIndex());
            body.put("obstructionDetected", reading.isObstructionDetected() ? 1.0 : 0.0);
            body.put("signalStatusScore", reading.getSignalStatusScore());
            body.put("rainfall", reading.getRainfall());
            body.put("humidity", reading.getHumidity());
            body.put("windSpeed", reading.getWindSpeed());
            body.put("infrastructureStress", reading.getInfrastructureStress());

            Map<String, Object> resp = restClient.post()
                    .uri("/predict")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);

            if (resp != null) {
                mlServiceAvailable = true;
                lastCheckedAt = Instant.now();
                lastStatusMessage = "ML Service Online (Isolation Forest)";

                String classification = String.valueOf(resp.getOrDefault("classification", "NORMAL"));
                boolean anomalous = Boolean.TRUE.equals(resp.get("isAnomalous"));
                double score = ((Number) resp.getOrDefault("normalizedAnomalyScore", 0.0)).doubleValue();
                List<Map<String, Object>> devs = (List<Map<String, Object>>) resp.getOrDefault("contributingDeviations", List.of());
                String category = String.valueOf(resp.getOrDefault("recommendedInspectionCategory", "ROUTINE_MONITORING"));

                StringBuilder summary = new StringBuilder();
                for (int i = 0; i < Math.min(devs.size(), 3); i++) {
                    Map<String, Object> d = devs.get(i);
                    if (i > 0) summary.append("; ");
                    summary.append(d.get("label"))
                           .append(" (z=")
                           .append(d.get("zScore"))
                           .append(", ")
                           .append(d.get("direction"))
                           .append(")");
                }
                return new MlPredictionResult(true, classification, anomalous, score, devs, category, summary.toString());
            }
        } catch (Exception ex) {
            mlServiceAvailable = false;
            lastCheckedAt = Instant.now();
            lastStatusMessage = "ML Service Unavailable — Rule-based fallback active";
        }
        return ruleBasedFallback(reading, "ML Service Unavailable — Rule-based estimator applied");
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getMetrics() {
        try {
            Map<String, Object> resp = restClient.get()
                    .uri("/metrics")
                    .retrieve()
                    .body(Map.class);
            mlServiceAvailable = true;
            return Map.of("available", true, "metrics", resp != null ? resp : Map.of());
        } catch (Exception ex) {
            mlServiceAvailable = false;
            return Map.of("available", false, "message", "ML microservice unreachable at " + baseUrl);
        }
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> triggerRetrain() {
        try {
            Map<String, Object> resp = restClient.post()
                    .uri("/retrain")
                    .retrieve()
                    .body(Map.class);
            mlServiceAvailable = true;
            return Map.of("available", true, "result", resp != null ? resp : Map.of());
        } catch (Exception ex) {
            mlServiceAvailable = false;
            return Map.of("available", false, "error", "ML microservice unreachable at " + baseUrl);
        }
    }

    private MlPredictionResult ruleBasedFallback(SensorReading r, String note) {
        double score = 0.0;
        List<String> triggers = new ArrayList<>();
        if (r.getTrackTemperature() > 45.0) {
            score += Math.min(30.0, (r.getTrackTemperature() - 42.0) * 1.6);
            triggers.add("Track Temp High");
        }
        if (r.getVibration() > 5.0) {
            score += Math.min(30.0, (r.getVibration() - 4.0) * 4.5);
            triggers.add("Vibration Elevated");
        }
        if (r.getAlignmentDeviation() > 3.5) {
            score += Math.min(25.0, (r.getAlignmentDeviation() - 3.0) * 4.0);
            triggers.add("Alignment Drift");
        }
        if (r.isObstructionDetected()) {
            score += 45.0;
            triggers.add("Obstruction Detected");
        }
        if (r.getSignalStatusScore() < 70.0) {
            score += 28.0;
            triggers.add("Signal Degraded");
        }
        if (r.getInfrastructureStress() > 60.0) {
            score += Math.min(25.0, (r.getInfrastructureStress() - 55.0) * 0.7);
            triggers.add("High Stress Index");
        }
        double clamped = Math.min(100.0, Math.round(score * 100.0) / 100.0);
        boolean anomalous = clamped >= 55.0;
        return new MlPredictionResult(
                false,
                anomalous ? "ANOMALOUS_RULE_FALLBACK" : "NORMAL_RULE_FALLBACK",
                anomalous,
                clamped,
                List.of(),
                anomalous ? "PREVENTIVE_FIELD_INSPECTION" : "ROUTINE_MONITORING",
                note + (triggers.isEmpty() ? "" : " [" + String.join(", ", triggers) + "]")
        );
    }

    public boolean isMlServiceAvailable() { return mlServiceAvailable; }
    public Instant getLastCheckedAt() { return lastCheckedAt; }
    public String getLastStatusMessage() { return lastStatusMessage; }
    public Map<String, Object> getCachedHealthInfo() { return cachedHealthInfo; }
}
