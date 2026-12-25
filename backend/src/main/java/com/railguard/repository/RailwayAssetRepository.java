package com.railguard.repository;

import com.railguard.model.AssetCategory;
import com.railguard.model.RailwayAsset;
import com.railguard.model.RiskLevel;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RailwayAssetRepository extends JpaRepository<RailwayAsset, String> {
    List<RailwayAsset> findBySectionId(String sectionId);
    List<RailwayAsset> findByCategory(AssetCategory category);
    List<RailwayAsset> findByRiskLevel(RiskLevel riskLevel);
    List<RailwayAsset> findAllByOrderByRiskScoreDesc();
}
