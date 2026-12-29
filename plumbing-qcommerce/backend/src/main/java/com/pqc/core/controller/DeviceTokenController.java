package com.pqc.core.controller;

import com.pqc.core.entity.DeviceToken;
import com.pqc.core.entity.User;
import com.pqc.core.repository.DeviceTokenRepository;
import com.pqc.core.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/devices")
@RequiredArgsConstructor
@Tag(name = "Device Push Tokens", description = "Register and manage Expo/FCM/APNs push notification tokens")
@Slf4j
public class DeviceTokenController {

    private static final Set<String> VALID_PLATFORMS = Set.of("IOS", "ANDROID", "WEB");
    private static final Set<String> VALID_APP_TYPES = Set.of("CUSTOMER", "PARTNER", "STORE");

    private final DeviceTokenRepository deviceTokenRepository;
    private final CurrentUser currentUser;

    public record RegisterDeviceRequest(
            @NotBlank @Size(max = 512) String token,
            @NotBlank @Size(max = 32) String platform,
            @NotBlank @Size(max = 32) String appType
    ) {}

    public record UnregisterDeviceRequest(
            @NotBlank @Size(max = 512) String token
    ) {}

    @PostMapping("/register")
    @PreAuthorize("isAuthenticated()")
    @Transactional
    @Operation(summary = "Register or refresh a push token for the authenticated user")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterDeviceRequest request) {
        User actor = currentUser.require();
        String platform = request.platform().trim().toUpperCase();
        String appType = request.appType().trim().toUpperCase();
        String token = request.token().trim();

        if (!VALID_PLATFORMS.contains(platform)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid platform. Allowed: IOS, ANDROID, WEB"));
        }
        if (!VALID_APP_TYPES.contains(appType)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid appType. Allowed: CUSTOMER, PARTNER, STORE"));
        }

        LocalDateTime now = LocalDateTime.now();
        DeviceToken entity = deviceTokenRepository.findByToken(token)
                .map(existing -> {
                    existing.setUserId(actor.getId());
                    existing.setPlatform(platform);
                    existing.setAppType(appType);
                    existing.setActive(true);
                    existing.setUpdatedAt(now);
                    existing.setLastSeenAt(now);
                    return existing;
                })
                .orElseGet(() -> DeviceToken.builder()
                        .userId(actor.getId())
                        .token(token)
                        .platform(platform)
                        .appType(appType)
                        .active(true)
                        .createdAt(now)
                        .updatedAt(now)
                        .lastSeenAt(now)
                        .build());

        DeviceToken saved = deviceTokenRepository.save(entity);
        log.info("[DEVICE] Registered push token id={} for user={} ({}/{})", saved.getId(), actor.getId(), appType, platform);
        return ResponseEntity.ok(Map.of(
                "id", saved.getId(),
                "platform", saved.getPlatform(),
                "appType", saved.getAppType(),
                "active", saved.getActive()
        ));
    }

    @DeleteMapping("/unregister")
    @PreAuthorize("isAuthenticated()")
    @Transactional
    @Operation(summary = "Deactivate a push token owned by the authenticated user")
    public ResponseEntity<?> unregister(@Valid @RequestBody UnregisterDeviceRequest request) {
        User actor = currentUser.require();
        String token = request.token().trim();

        return deviceTokenRepository.findByToken(token)
                .map(existing -> {
                    if (!existing.getUserId().equals(actor.getId())) {
                        return ResponseEntity.status(403).body(Map.of("error", "Cannot unregister another user's token"));
                    }
                    existing.setActive(false);
                    existing.setUpdatedAt(LocalDateTime.now());
                    deviceTokenRepository.save(existing);
                    return ResponseEntity.ok(Map.of("status", "unregistered"));
                })
                .orElseGet(() -> ResponseEntity.ok(Map.of("status", "not_found")));
    }

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "List active push tokens for the authenticated user")
    public ResponseEntity<List<Map<String, Object>>> myTokens() {
        User actor = currentUser.require();
        List<Map<String, Object>> result = deviceTokenRepository.findByUserIdAndActiveTrue(actor.getId())
                .stream()
                .map(dt -> Map.<String, Object>of(
                        "id", dt.getId(),
                        "platform", dt.getPlatform(),
                        "appType", dt.getAppType(),
                        "active", dt.getActive(),
                        "lastSeenAt", dt.getLastSeenAt().toString()
                ))
                .toList();
        return ResponseEntity.ok(result);
    }
}
