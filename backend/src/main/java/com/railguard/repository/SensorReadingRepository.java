package com.railguard.repository;

import com.railguard.model.SensorReading;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface SensorReadingRepository extends JpaRepository<SensorReading, Long> {
    List<SensorReading> findByOrderByRecordedAtDesc(Pageable pageable);
    List<SensorReading> findByAssetIdOrderByRecordedAtDesc(String assetId, Pageable pageable);
    List<SensorReading> findBySectionIdOrderByRecordedAtDesc(String sectionId, Pageable pageable);
    Optional<SensorReading> findFirstByAssetIdOrderByRecordedAtDesc(String assetId);
    List<SensorReading> findByRecordedAtAfterOrderByRecordedAtAsc(Instant after);
    long countByAbnormalTrueAndRecordedAtAfter(Instant after);
    void deleteByRecordedAtBefore(Instant before);
}
