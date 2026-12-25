package com.railguard.repository;

import com.railguard.model.InspectionRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InspectionRecordRepository extends JpaRepository<InspectionRecord, Long> {
    List<InspectionRecord> findByAssetIdOrderByInspectionDateDesc(String assetId);
    List<InspectionRecord> findAllByOrderByInspectionDateDesc();
}
