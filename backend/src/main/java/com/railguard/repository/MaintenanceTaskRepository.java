package com.railguard.repository;

import com.railguard.model.MaintenanceTask;
import com.railguard.model.MaintenanceStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MaintenanceTaskRepository extends JpaRepository<MaintenanceTask, String> {
    List<MaintenanceTask> findAllByOrderByCreatedAtDesc();
    List<MaintenanceTask> findByStatusOrderByCreatedAtDesc(MaintenanceStatus status);
    List<MaintenanceTask> findByAssetIdOrderByCreatedAtDesc(String assetId);
    long countByStatusNot(MaintenanceStatus status);
    long countByStatus(MaintenanceStatus status);
}
