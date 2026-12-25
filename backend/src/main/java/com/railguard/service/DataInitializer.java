package com.railguard.service;

import com.railguard.model.*;
import com.railguard.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private final UserAccountRepository userRepo;
    private final RailwaySectionRepository sectionRepo;
    private final RailwayAssetRepository assetRepo;
    private final InspectionRecordRepository inspectionRepo;
    private final MaintenanceTaskRepository taskRepo;
    private final IncidentRepository incidentRepo;
    private final SystemConfigService configService;
    private final SimulationEngineService simulationEngine;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public DataInitializer(
            UserAccountRepository userRepo,
            RailwaySectionRepository sectionRepo,
            RailwayAssetRepository assetRepo,
            InspectionRecordRepository inspectionRepo,
            MaintenanceTaskRepository taskRepo,
            IncidentRepository incidentRepo,
            SystemConfigService configService,
            SimulationEngineService simulationEngine,
            PasswordEncoder passwordEncoder,
            AuditService auditService) {
        this.userRepo = userRepo;
        this.sectionRepo = sectionRepo;
        this.assetRepo = assetRepo;
        this.inspectionRepo = inspectionRepo;
        this.taskRepo = taskRepo;
        this.incidentRepo = incidentRepo;
        this.configService = configService;
        this.simulationEngine = simulationEngine;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    @Override
    public void run(String... args) {
        seedUsers();
        seedConfig();
        seedSectionsAndAssets();
        seedInspectionsAndTasks();
        // Seed initial telemetry ticks so all charts and metrics populate immediately on first load
        if (simulationEngine.getTotalTicksExecuted() == 0) {
            simulationEngine.executeManualTick();
        }
    }

    private void seedUsers() {
        if (userRepo.count() > 0) return;
        userRepo.saveAll(List.of(
                new UserAccount("admin@railguard.io", "Aarav Mehta", passwordEncoder.encode("Admin@123"), Role.ADMIN, "Command Operations"),
                new UserAccount("engineer@railguard.io", "Priya Nair", passwordEncoder.encode("Engineer@123"), Role.SAFETY_ENGINEER, "Infrastructure Risk & ML"),
                new UserAccount("tech@railguard.io", "Rohan Sharma", passwordEncoder.encode("Tech@123"), Role.TECHNICIAN, "Field Maintenance Crew"),
                new UserAccount("viewer@railguard.io", "Kavya Iyer", passwordEncoder.encode("Viewer@123"), Role.VIEWER, "Academic Audit Observer")
        ));
    }

    private void seedConfig() {
        configService.getConfig();
    }

    private void seedSectionsAndAssets() {
        if (sectionRepo.count() > 0) return;

        List<RailwaySection> sections = List.of(
                new RailwaySection("SEC-NORTH", "Northern Alpine Corridor", "NAC-01", "North Highland", 64.5, 160, "High-elevation corridor with steep gradients and deep-cut tunnels."),
                new RailwaySection("SEC-METRO", "Metro Central Viaduct", "MCV-02", "Central Metro", 28.2, 130, "Elevated commuter viaduct, major central terminal, and interlocked junctions."),
                new RailwaySection("SEC-COAST", "Coastal Freight Link", "CFL-03", "Eastern Coast", 82.0, 110, "Heavy-axle freight route exposed to monsoon rainfall and saline winds."),
                new RailwaySection("SEC-EAST", "Eastern High-Speed Link", "EHSL-04", "Eastern Plains", 95.4, 200, "Continuous welded rail trunk line with automated signalling."),
                new RailwaySection("SEC-SOUTH", "Southern Junction Yard", "SJY-05", "South Basin", 41.8, 100, "Multi-track freight/passenger interchange and level crossings.")
        );
        sectionRepo.saveAll(sections);

        List<RailwayAsset> assets = List.of(
                createAsset("AST-TRK-101", "Mainline Track Alpha-1", AssetCategory.TRACK, "SEC-NORTH", "Northern Alpine Corridor", "KM 12.4 Highland Ridge", 12.4, 120, 95, "60kg/m CWR, Concrete Sleepers"),
                createAsset("AST-TUN-102", "Kestrel Ridge Tunnel", AssetCategory.TUNNEL, "SEC-NORTH", "Northern Alpine Corridor", "KM 24.8 North Portal", 24.8, 260, 95, "Twin-bore 2.4km lined tunnel"),
                createAsset("AST-SIG-103", "Alpine Interlock S-14", AssetCategory.SIGNAL, "SEC-NORTH", "Northern Alpine Corridor", "KM 39.2 Summit Block", 39.2, 410, 95, "Electronic LED 4-Aspect Interlock"),
                createAsset("AST-TRN-104", "Express Unit RG-04", AssetCategory.TRAIN, "SEC-NORTH", "Northern Alpine Corridor", "KM 45.0 Moving Telemetry", 45.0, 560, 95, "8-Car EMU Acoustic Bogie Monitor"),

                createAsset("AST-BRG-201", "Metro River Steel Viaduct", AssetCategory.BRIDGE, "SEC-METRO", "Metro Central Viaduct", "KM 6.5 River Span", 6.5, 220, 215, "Box-girder steel span, 420m"),
                createAsset("AST-STN-202", "Central Terminus Hub", AssetCategory.STATION, "SEC-METRO", "Metro Central Viaduct", "KM 14.0 Metro Core", 14.0, 410, 215, "12-Platform Intermodal Hub"),
                createAsset("AST-SIG-203", "Central Throat Signal S-22", AssetCategory.SIGNAL, "SEC-METRO", "Metro Central Viaduct", "KM 16.2 West Throat", 16.2, 590, 215, "CBTC Axle-Counter Block"),
                createAsset("AST-TRK-204", "Metro Loop Track B-4", AssetCategory.TRACK, "SEC-METRO", "Metro Central Viaduct", "KM 22.1 East Approach", 22.1, 760, 215, "Ballastless Slab Track"),

                createAsset("AST-BRG-301", "Estuary Trestle Bridge", AssetCategory.BRIDGE, "SEC-COAST", "Coastal Freight Link", "KM 18.7 Tidal Creek", 18.7, 170, 345, "Prestressed concrete 18-pier bridge"),
                createAsset("AST-LVX-302", "Harbor Gate Crossing LX-09", AssetCategory.LEVEL_CROSSING, "SEC-COAST", "Coastal Freight Link", "KM 33.4 Port Road", 33.4, 360, 345, "Automated barrier + radar obstacle unit"),
                createAsset("AST-TRK-303", "Coastal Heavy Haul Track C-2", AssetCategory.TRACK, "SEC-COAST", "Coastal Freight Link", "KM 54.0 Sea Wall", 54.0, 560, 345, "Head-hardened rail, 25T axle load"),
                createAsset("AST-TRN-304", "Freight Consist FC-19", AssetCategory.TRAIN, "SEC-COAST", "Coastal Freight Link", "KM 68.5 Coastal Mile", 68.5, 740, 345, "Locomotive bogie vibration telemetry"),

                createAsset("AST-TRK-401", "High-Speed Spine E-1", AssetCategory.TRACK, "SEC-EAST", "Eastern High-Speed Link", "KM 19.0 Plains Straight", 19.0, 640, 120, "UIC-60 High-Speed CWR"),
                createAsset("AST-TUN-402", "Granite Cut Underpass", AssetCategory.TUNNEL, "SEC-EAST", "Eastern High-Speed Link", "KM 48.3 East Basin", 48.3, 810, 120, "Cut-and-cover 900m box tunnel"),
                createAsset("AST-STN-403", "Eastern Valley Station", AssetCategory.STATION, "SEC-EAST", "Eastern High-Speed Link", "KM 77.6 Valley Concourse", 77.6, 860, 250, "4-Track High-Speed Passing Station"),

                createAsset("AST-LVX-501", "Industrial Park Crossing LX-14", AssetCategory.LEVEL_CROSSING, "SEC-SOUTH", "Southern Junction Yard", "KM 8.4 Freight Gate", 8.4, 240, 460, "Dual-boom laser intrusion crossing"),
                createAsset("AST-BRG-502", "South Canal Arch Bridge", AssetCategory.BRIDGE, "SEC-SOUTH", "Southern Junction Yard", "KM 21.3 Canal Lock", 21.3, 470, 460, "Composite steel-arch 180m"),
                createAsset("AST-SIG-503", "Yard Entry Signal S-88", AssetCategory.SIGNAL, "SEC-SOUTH", "Southern Junction Yard", "KM 34.9 South Switch", 34.9, 690, 460, "Route relay interlocking panel")
        );
        assetRepo.saveAll(assets);
    }

    private RailwayAsset createAsset(String id, String name, AssetCategory category, String sectionId,
                                     String sectionName, String location, double km, double x, double y, String specs) {
        RailwayAsset a = new RailwayAsset();
        a.setId(id);
        a.setName(name);
        a.setCategory(category);
        a.setSectionId(sectionId);
        a.setSectionName(sectionName);
        a.setLocation(location);
        a.setKilometerPost(km);
        a.setMapX(x);
        a.setMapY(y);
        a.setLastInspectionDate(LocalDate.now().minusDays(Math.abs(id.hashCode()) % 25 + 3));
        a.setSpecifications(specs);
        a.setOperationalStatus(OperationalStatus.OPERATIONAL);
        return a;
    }

    private void seedInspectionsAndTasks() {
        if (inspectionRepo.count() == 0) {
            inspectionRepo.saveAll(List.of(
                    new InspectionRecord("AST-BRG-201", "Priya Nair", LocalDate.now().minusDays(6), 88.5, "GOOD", "Pier bearing expansion plates within nominal tolerance."),
                    new InspectionRecord("AST-TRK-101", "Rohan Sharma", LocalDate.now().minusDays(10), 91.0, "EXCELLENT", "Ultrasonic flaw scan clear; fastener torque verified."),
                    new InspectionRecord("AST-BRG-301", "Priya Nair", LocalDate.now().minusDays(4), 81.2, "GOOD", "Minor salt crust on pier #4; scheduled washdown."),
                    new InspectionRecord("AST-LVX-302", "Rohan Sharma", LocalDate.now().minusDays(8), 86.0, "GOOD", "Obstacle radar calibration verified."),
                    new InspectionRecord("AST-TUN-102", "Aarav Mehta", LocalDate.now().minusDays(12), 89.4, "EXCELLENT", "Drainage sump pumps & ventilation sensors nominal.")
            ));
        }

        if (taskRepo.count() == 0) {
            MaintenanceTask t1 = new MaintenanceTask();
            t1.setId("MNT-1001");
            t1.setTitle("Pier Bearing Torque & Washdown");
            t1.setDescription("Routine tidal corrosion inspection on Estuary Trestle Bridge piers.");
            t1.setAssetId("AST-BRG-301");
            t1.setAssetName("Estuary Trestle Bridge");
            t1.setSectionId("SEC-COAST");
            t1.setCategory("STRUCTURAL_BRIDGE_AUDIT");
            t1.setPriority(MaintenancePriority.MEDIUM);
            t1.setStatus(MaintenanceStatus.IN_PROGRESS);
            t1.setAssignedTechnician("Rohan Sharma");
            t1.setDueDate(LocalDate.now().plusDays(3));
            t1.setChecklistJson("[{\"item\":\"Inspect pier concrete spalling\",\"done\":true},{\"item\":\"Check elastomeric bearing pads\",\"done\":true},{\"item\":\"Verify vibration sensor mount\",\"done\":false}]");
            t1.setMaintenanceNotes("Piers 1-6 cleared; completing sensor calibration.");

            MaintenanceTask t2 = new MaintenanceTask();
            t2.setId("MNT-1002");
            t2.setTitle("Laser Alignment Verification — Track Alpha-1");
            t2.setDescription("Scheduled geometry verification ahead of seasonal temperature swing.");
            t2.setAssetId("AST-TRK-101");
            t2.setAssetName("Mainline Track Alpha-1");
            t2.setSectionId("SEC-NORTH");
            t2.setCategory("TRACK_GEOMETRY_REALIGNMENT");
            t2.setPriority(MaintenancePriority.LOW);
            t2.setStatus(MaintenanceStatus.ASSIGNED);
            t2.setAssignedTechnician("Vikram Das");
            t2.setDueDate(LocalDate.now().plusDays(7));
            t2.setChecklistJson("[{\"item\":\"Run track gauge trolley check\",\"done\":false},{\"item\":\"Inspect sleeper clips\",\"done\":false}]");

            MaintenanceTask t3 = new MaintenanceTask();
            t3.setId("MNT-1003");
            t3.setTitle("Signal Relay Optical Cleaning");
            t3.setDescription("Completed preventive optical cleaning & interlock voltage test.");
            t3.setAssetId("AST-SIG-203");
            t3.setAssetName("Central Throat Signal S-22");
            t3.setSectionId("SEC-METRO");
            t3.setCategory("SIGNAL_INTERLOCK_DIAGNOSTICS");
            t3.setPriority(MaintenancePriority.HIGH);
            t3.setStatus(MaintenanceStatus.COMPLETED);
            t3.setAssignedTechnician("Rohan Sharma");
            t3.setDueDate(LocalDate.now().minusDays(1));
            t3.setCompletedAt(Instant.now().minusSeconds(43200));
            t3.setChecklistJson("[{\"item\":\"Clean signal aspect lenses\",\"done\":true},{\"item\":\"Verify fail-safe relay drop-out\",\"done\":true}]");
            t3.setCompletionRecord("All 4 aspects verified at 100% luminosity and fail-safe latency <12ms.");

            taskRepo.saveAll(List.of(t1, t2, t3));
        }

        if (incidentRepo.count() == 0) {
            Incident inc = new Incident();
            inc.setId("INC-202601");
            inc.setTitle("Historical Monsoon Crosswind Advisory");
            inc.setDescription("Coastal Freight Link experienced 62 km/h wind gusts during coastal squall.");
            inc.setAssetId("AST-TRK-303");
            inc.setAssetName("Coastal Heavy Haul Track C-2");
            inc.setSectionId("SEC-COAST");
            inc.setSeverity(AlertSeverity.WARNING);
            inc.setStatus(IncidentStatus.RESOLVED);
            inc.setAssignedInvestigator("Priya Nair");
            inc.setInvestigationNotes("Monitored anemometer telemetry over 2-hour squall window.");
            inc.setResolutionNotes("Wind speed normalized below 30 km/h; track clear.");
            inc.setResolvedAt(Instant.now().minusSeconds(86400));
            incidentRepo.save(inc);
        }

        auditService.logAs("SYSTEM", "SYSTEM_BOOT", "PLATFORM", "RAILGUARD 2.0 initialized with persistent H2 storage and synthetic telemetry.");
    }
}
