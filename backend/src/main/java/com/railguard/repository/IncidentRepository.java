package com.railguard.repository;

import com.railguard.model.Incident;
import com.railguard.model.IncidentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface IncidentRepository extends JpaRepository<Incident, String> {
    List<Incident> findAllByOrderByCreatedAtDesc();
    List<Incident> findByStatusOrderByCreatedAtDesc(IncidentStatus status);
    List<Incident> findByAssetIdOrderByCreatedAtDesc(String assetId);
    long countByStatusNot(IncidentStatus status);
    long countByStatus(IncidentStatus status);
}
