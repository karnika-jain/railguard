package com.railguard.service;

import com.railguard.model.*;
import com.railguard.repository.AlertRepository;
import com.railguard.repository.IncidentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.UUID;

@Service
public class AlertAndIncidentService {

    private final AlertRepository alertRepo;
    private final IncidentRepository incidentRepo;
    private final AuditService auditService;

    public AlertAndIncidentService(AlertRepository alertRepo, IncidentRepository incidentRepo, AuditService auditService) {
        this.alertRepo = alertRepo;
        this.incidentRepo = incidentRepo;
        this.auditService = auditService;
    }

    @Transactional
    public void evaluateAndGenerateAlert(RailwayAsset asset, SensorReading reading,
                                         HealthAndRiskEngineService.EvaluationOutcome outcome) {
        if (outcome.riskScore() < 32.0 && outcome.abnormalParameters().isEmpty() && !reading.isMlAnomalous()) {
            return;
        }

        AlertSeverity severity = mapSeverity(outcome.riskScore(), reading);
        String primarySensor = outcome.abnormalParameters().isEmpty()
                ? (reading.isMlAnomalous() ? "ML Isolation Forest" : "Composite Risk Index")
                : outcome.abnormalParameters().get(0);

        String dedupKey = asset.getId() + "::" + primarySensor;
        Instant cooldownStart = Instant.now().minus(3, ChronoUnit.MINUTES);

        Optional<Alert> existingOpt = alertRepo
                .findFirstByDeduplicationKeyAndStatusNotAndCreatedAtAfterOrderByCreatedAtDesc(
                        dedupKey, AlertStatus.RESOLVED, cooldownStart);

        if (existingOpt.isPresent()) {
            Alert existing = existingOpt.get();
            // Prevent duplicate alert spam; upgrade severity & refresh risk score if situation escalated
            if (severity.ordinal() > existing.getSeverity().ordinal()) {
                existing.setSeverity(severity);
                existing.setRiskScore(outcome.riskScore());
                existing.setDescription(outcome.riskReasons());
                existing.setRecommendedAction(outcome.recommendedAction());
                existing.setUpdatedAt(Instant.now());
                alertRepo.save(existing);
            }
            return;
        }

        Alert alert = new Alert();
        alert.setId("ALT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        alert.setAssetId(asset.getId());
        alert.setAssetName(asset.getName());
        alert.setSectionId(asset.getSectionId());
        alert.setTriggeringSensor(primarySensor);
        alert.setSeverity(severity);
        alert.setStatus(AlertStatus.ACTIVE);
        alert.setDescription(outcome.riskReasons());
        alert.setRiskScore(outcome.riskScore());
        alert.setRecommendedAction(outcome.recommendedAction());
        alert.setDeduplicationKey(dedupKey);
        alert.setCreatedAt(Instant.now());
        alert.setUpdatedAt(Instant.now());
        alertRepo.save(alert);

        // Automatically escalate critical alerts to an open incident if none is active for this asset
        if (severity == AlertSeverity.CRITICAL && outcome.riskScore() >= 82.0) {
            boolean hasOpenIncident = incidentRepo.findByAssetIdOrderByCreatedAtDesc(asset.getId())
                    .stream().anyMatch(i -> i.getStatus() != IncidentStatus.RESOLVED);
            if (!hasOpenIncident) {
                createIncidentFromAlertInternal(alert, "AUTO_SAFETY_ENGINE");
            }
        }
    }

    @Transactional
    public Alert acknowledgeAlert(String alertId, String actor) {
        Alert alert = alertRepo.findById(alertId)
                .orElseThrow(() -> new NoSuchElementException("Alert not found: " + alertId));
        alert.setStatus(AlertStatus.ACKNOWLEDGED);
        alert.setAcknowledgedBy(actor);
        alert.setAcknowledgedAt(Instant.now());
        alert.setUpdatedAt(Instant.now());
        Alert saved = alertRepo.save(alert);
        auditService.logAs(actor, "ALERT_ACKNOWLEDGED", "ALERTS", "Acknowledged alert " + alertId + " for " + alert.getAssetName());
        return saved;
    }

    @Transactional
    public Alert resolveAlert(String alertId, String actor) {
        Alert alert = alertRepo.findById(alertId)
                .orElseThrow(() -> new NoSuchElementException("Alert not found: " + alertId));
        alert.setStatus(AlertStatus.RESOLVED);
        alert.setResolvedBy(actor);
        alert.setResolvedAt(Instant.now());
        alert.setUpdatedAt(Instant.now());
        Alert saved = alertRepo.save(alert);
        auditService.logAs(actor, "ALERT_RESOLVED", "ALERTS", "Resolved alert " + alertId);
        return saved;
    }

    @Transactional
    public Incident createIncidentFromAlert(String alertId, String actor) {
        Alert alert = alertRepo.findById(alertId)
                .orElseThrow(() -> new NoSuchElementException("Alert not found: " + alertId));
        if (alert.getIncidentId() != null) {
            return incidentRepo.findById(alert.getIncidentId()).orElseGet(() -> createIncidentFromAlertInternal(alert, actor));
        }
        return createIncidentFromAlertInternal(alert, actor);
    }

    private Incident createIncidentFromAlertInternal(Alert alert, String actor) {
        Incident inc = new Incident();
        inc.setId("INC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        inc.setTitle(alert.getTriggeringSensor() + " anomaly on " + alert.getAssetName());
        inc.setDescription(alert.getDescription());
        inc.setAssetId(alert.getAssetId());
        inc.setAssetName(alert.getAssetName());
        inc.setSectionId(alert.getSectionId());
        inc.setSourceAlertId(alert.getId());
        inc.setSeverity(alert.getSeverity());
        inc.setStatus(IncidentStatus.OPEN);
        inc.setAssignedInvestigator("Safety Duty Officer");
        inc.setInvestigationNotes("Incident escalated from alert " + alert.getId() + ". Recommended: " + alert.getRecommendedAction());
        inc.setCreatedAt(Instant.now());
        inc.setUpdatedAt(Instant.now());
        Incident saved = incidentRepo.save(inc);

        alert.setIncidentId(saved.getId());
        alert.setUpdatedAt(Instant.now());
        alertRepo.save(alert);

        auditService.logAs(actor, "INCIDENT_CREATED", "INCIDENTS", "Created incident " + saved.getId() + " from alert " + alert.getId());
        return saved;
    }

    private AlertSeverity mapSeverity(double riskScore, SensorReading reading) {
        if (riskScore >= 80.0 || reading.isObstructionDetected()) return AlertSeverity.CRITICAL;
        if (riskScore >= 60.0) return AlertSeverity.HIGH;
        if (riskScore >= 40.0) return AlertSeverity.WARNING;
        return AlertSeverity.INFORMATIONAL;
    }
}
