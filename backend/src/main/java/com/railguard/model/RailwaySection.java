package com.railguard.model;

import jakarta.persistence.*;

@Entity
@Table(name = "railway_sections")
public class RailwaySection {
    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String corridorCode;

    private String region;
    private double lengthKm;
    private int maxSpeedKmh;
    private String description;

    public RailwaySection() {}

    public RailwaySection(String id, String name, String corridorCode, String region, double lengthKm, int maxSpeedKmh, String description) {
        this.id = id;
        this.name = name;
        this.corridorCode = corridorCode;
        this.region = region;
        this.lengthKm = lengthKm;
        this.maxSpeedKmh = maxSpeedKmh;
        this.description = description;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCorridorCode() { return corridorCode; }
    public void setCorridorCode(String corridorCode) { this.corridorCode = corridorCode; }
    public String getRegion() { return region; }
    public void setRegion(String region) { this.region = region; }
    public double getLengthKm() { return lengthKm; }
    public void setLengthKm(double lengthKm) { this.lengthKm = lengthKm; }
    public int getMaxSpeedKmh() { return maxSpeedKmh; }
    public void setMaxSpeedKmh(int maxSpeedKmh) { this.maxSpeedKmh = maxSpeedKmh; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
