package com.railguard.repository;

import com.railguard.model.RiskAssessmentLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RiskAssessmentLogRepository extends JpaRepository<RiskAssessmentLog, Long> {
    List<RiskAssessmentLog> findByAssetIdOrderByAssessedAtDesc(String assetId, Pageable pageable);
    List<RiskAssessmentLog> findByOrderByAssessedAtDesc(Pageable pageable);
}
