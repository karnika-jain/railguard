package com.railguard.repository;

import com.railguard.model.Alert;
import com.railguard.model.AlertSeverity;
import com.railguard.model.AlertStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface AlertRepository extends JpaRepository<Alert, String> {
    List<Alert> findAllByOrderByCreatedAtDesc();
    List<Alert> findByStatusOrderByCreatedAtDesc(AlertStatus status);
    List<Alert> findBySeverityOrderByCreatedAtDesc(AlertSeverity severity);
    long countByStatusNot(AlertStatus status);
    long countByStatus(AlertStatus status);
    Optional<Alert> findFirstByDeduplicationKeyAndStatusNotAndCreatedAtAfterOrderByCreatedAtDesc(
            String deduplicationKey, AlertStatus status, Instant after);
    List<Alert> findByAssetIdOrderByCreatedAtDesc(String assetId, Pageable pageable);
}
