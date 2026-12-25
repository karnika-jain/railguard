package com.railguard.service;

import com.railguard.model.SystemConfig;
import com.railguard.repository.SystemConfigRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class SystemConfigService {

    private final SystemConfigRepository configRepo;

    public SystemConfigService(SystemConfigRepository configRepo) {
        this.configRepo = configRepo;
    }

    @Transactional
    public SystemConfig getConfig() {
        return configRepo.findById(1L).orElseGet(() -> {
            SystemConfig cfg = new SystemConfig();
            cfg.setId(1L);
            return configRepo.save(cfg);
        });
    }

    @Transactional
    public SystemConfig save(SystemConfig cfg) {
        cfg.setId(1L);
        cfg.setUpdatedAt(Instant.now());
        return configRepo.save(cfg);
    }
}
