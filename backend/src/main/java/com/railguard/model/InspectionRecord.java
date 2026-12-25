package com.railguard.model;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "inspection_records")
public class InspectionRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String assetId;

    private String inspectorName;
    private LocalDate inspectionDate;
    private double recordedHealthScore;
    private String conditionSummary;
    @Column(length = 800)
    private String findings;

    public InspectionRecord() {}

    public InspectionRecord(String assetId, String inspectorName, LocalDate inspectionDate, double recordedHealthScore, String conditionSummary, String findings) {
        this.assetId = assetId;
        this.inspectorName = inspectorName;
        this.inspectionDate = inspectionDate;
        this.recordedHealthScore = recordedHealthScore;
        this.conditionSummary = conditionSummary;
        this.findings = findings;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getAssetId() { return assetId; }
    public void setAssetId(String assetId) { this.assetId = assetId; }
    public String getInspectorName() { return inspectorName; }
    public void setInspectorName(String inspectorName) { this.inspectorName = inspectorName; }
    public LocalDate getInspectionDate() { return inspectionDate; }
    public void setInspectionDate(LocalDate inspectionDate) { this.inspectionDate = inspectionDate; }
    public double getRecordedHealthScore() { return recordedHealthScore; }
    public void setRecordedHealthScore(double recordedHealthScore) { this.recordedHealthScore = recordedHealthScore; }
    public String getConditionSummary() { return conditionSummary; }
    public void setConditionSummary(String conditionSummary) { this.conditionSummary = conditionSummary; }
    public String getFindings() { return findings; }
    public void setFindings(String findings) { this.findings = findings; }
}
