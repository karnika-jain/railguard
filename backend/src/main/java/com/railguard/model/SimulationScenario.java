package com.railguard.model;

public enum SimulationScenario {
    NORMAL("Normal Railway Operations", "Balanced nominal environmental and structural parameters across monitored assets."),
    EXCESSIVE_TRACK_TEMP("Excessive Track Temperature", "Simulates solar heatwave raising rail temperatures and thermal expansion stress."),
    ABNORMAL_VIBRATION("Abnormal Vibration", "Simulates wheel-flat impacts, loose fasteners, or ballast settlement causing high vibration."),
    TRACK_DETERIORATION("Track Condition Deterioration", "Simulates progressive rail surface wear and track geometry alignment drift."),
    TRACK_OBSTRUCTION("Track Obstruction", "Simulates foreign object / rockfall intrusion detected along corridor sensors."),
    SIGNAL_MALFUNCTION("Signal Malfunction", "Simulates interlocking telemetry degradation and signal aspect inconsistency."),
    HEAVY_RAINFALL("Heavy Rainfall & Adverse Weather", "Simulates intense monsoon precipitation, high humidity, and crosswinds."),
    BRIDGE_STRESS("Bridge Infrastructure Stress", "Simulates elevated structural load, pier oscillation, and deflection stress on bridges."),
    COMBINED_STRESS("Multi-Hazard Combined Stress", "Simulates simultaneous severe weather, thermal load, and structural vibration.");

    private final String label;
    private final String description;

    SimulationScenario(String label, String description) {
        this.label = label;
        this.description = description;
    }

    public String getLabel() {
        return label;
    }

    public String getDescription() {
        return description;
    }
}
