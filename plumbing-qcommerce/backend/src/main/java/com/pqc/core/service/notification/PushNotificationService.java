package com.pqc.core.service.notification;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pqc.core.entity.DeviceToken;
import com.pqc.core.repository.DeviceTokenRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

/**
 * High-priority push notification service targeting Expo Push API (FCM/APNs gateway).
 * Supports urgent job/order channels with sound and priority="high" for backgrounded apps.
 */
@Service
@Slf4j
public class PushNotificationService {

    private static final String EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

    private final DeviceTokenRepository deviceTokenRepository;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    @Value("${app.push.enabled:true}")
    private boolean pushEnabled = true;

    @Value("${app.push.expo-access-token:${EXPO_ACCESS_TOKEN:}}")
    private String expoAccessToken = "";

    @Autowired
    public PushNotificationService(DeviceTokenRepository deviceTokenRepository) {
        this(deviceTokenRepository, null, null);
    }

    public PushNotificationService(
            DeviceTokenRepository deviceTokenRepository,
            HttpClient httpClient,
            ObjectMapper objectMapper) {
        this.deviceTokenRepository = deviceTokenRepository;
        this.httpClient = (httpClient != null) ? httpClient : HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
        this.objectMapper = (objectMapper != null) ? objectMapper : new ObjectMapper();
    }

    public int sendUrgentPushToUser(Long userId, String title, String body, String channelId, Map<String, Object> data) {
        if (userId == null) {
            return 0;
        }
        return sendUrgentPushToUsers(List.of(userId), title, body, channelId, data);
    }

    public int sendUrgentPushToUsers(List<Long> userIds, String title, String body, String channelId, Map<String, Object> data) {
        if (!pushEnabled || userIds == null || userIds.isEmpty()) {
            return 0;
        }

        List<DeviceToken> tokens = deviceTokenRepository.findByUserIdInAndActiveTrue(userIds);
        List<Map<String, Object>> messages = new ArrayList<>();
        String explicitChannel = (channelId != null && !channelId.isBlank()) ? channelId.trim() : null;

        for (DeviceToken dt : tokens) {
            if (dt.getToken() == null || !dt.getToken().startsWith("ExponentPushToken[")) {
                continue;
            }
            String effectiveChannel = explicitChannel != null ? explicitChannel : resolveChannelId(dt.getAppType());
            Map<String, Object> msg = new LinkedHashMap<>();
            msg.put("to", dt.getToken());
            msg.put("title", title);
            msg.put("body", body);
            msg.put("sound", "default");
            msg.put("priority", "high");
            msg.put("channelId", effectiveChannel);
            if (data != null && !data.isEmpty()) {
                msg.put("data", data);
            }
            messages.add(msg);
        }

        if (messages.isEmpty()) {
            log.debug("[PUSH] No active Expo push tokens for users {}", userIds);
            return 0;
        }

        try {
            String json = objectMapper.writeValueAsString(messages);
            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(EXPO_PUSH_URL))
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .timeout(Duration.ofSeconds(10))
                    .POST(HttpRequest.BodyPublishers.ofString(json));

            if (expoAccessToken != null && !expoAccessToken.isBlank()) {
                reqBuilder.header("Authorization", "Bearer " + expoAccessToken.trim());
            }

            HttpResponse<String> resp = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                log.info("[PUSH] Sent {} urgent push notification(s) via Expo Push API", messages.size());
                return messages.size();
            }
            log.warn("[PUSH] Expo Push API returned HTTP {}: {}", resp.statusCode(), resp.body());
            return 0;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("[PUSH] Push notification send interrupted: {}", e.getMessage());
            return 0;
        } catch (Exception e) {
            log.warn("[PUSH] Failed to send Expo push notification: {}", e.getMessage());
            return 0;
        }
    }

    public static String resolveChannelId(String appType) {
        if (appType == null) return "default";
        return switch (appType.trim().toUpperCase()) {
            case "STORE", "STORE_MANAGER" -> "urgent-store-orders";
            case "PARTNER", "PLUMBER", "DELIVERY_PARTNER" -> "urgent-jobs";
            default -> "default";
        };
    }

    public void setPushEnabled(boolean pushEnabled) {
        this.pushEnabled = pushEnabled;
    }
}
