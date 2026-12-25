package com.railguard.service;

import com.railguard.model.AuditLog;
import com.railguard.repository.AuditLogRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class AuditService {

    private final AuditLogRepository auditRepo;

    public AuditService(AuditLogRepository auditRepo) {
        this.auditRepo = auditRepo;
    }

    public void log(String actionType, String module, String details) {
        String actor = resolveActor();
        auditRepo.save(new AuditLog(actor, actionType, module, details));
    }

    public void logAs(String actor, String actionType, String module, String details) {
        auditRepo.save(new AuditLog(actor, actionType, module, details));
    }

    public List<AuditLog> getRecent(int limit) {
        return auditRepo.findByOrderByCreatedAtDesc(PageRequest.of(0, Math.min(Math.max(limit, 1), 200)));
    }

    private String resolveActor() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof com.railguard.model.UserAccount u) {
            return u.getEmail();
        }
        return "SYSTEM_ENGINE";
    }
}
