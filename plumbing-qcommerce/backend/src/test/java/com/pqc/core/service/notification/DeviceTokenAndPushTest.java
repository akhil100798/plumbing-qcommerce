package com.pqc.core.service.notification;

import com.pqc.core.controller.DeviceTokenController;
import com.pqc.core.entity.DeviceToken;
import com.pqc.core.entity.Role;
import com.pqc.core.entity.User;
import com.pqc.core.repository.DeviceTokenRepository;
import com.pqc.core.security.CurrentUser;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DeviceTokenAndPushTest {

    @Test
    void register_persistsNormalizedTokenForCurrentUser() {
        DeviceTokenRepository repo = mock(DeviceTokenRepository.class);
        CurrentUser currentUser = mock(CurrentUser.class);
        User user = User.builder().id(42L).role(Role.PLUMBER).email("p@test.com").build();
        when(currentUser.require()).thenReturn(user);
        when(repo.findByToken("ExponentPushToken[abc123]")).thenReturn(Optional.empty());
        when(repo.save(any(DeviceToken.class))).thenAnswer(inv -> {
            DeviceToken dt = inv.getArgument(0);
            dt.setId(9L);
            return dt;
        });

        DeviceTokenController controller = new DeviceTokenController(repo, currentUser);
        ResponseEntity<?> resp = controller.register(
                new DeviceTokenController.RegisterDeviceRequest("ExponentPushToken[abc123]", "android", "partner"));

        assertEquals(HttpStatus.OK, resp.getStatusCode());
        verify(repo).save(argThat(dt ->
                dt.getUserId().equals(42L)
                        && "ANDROID".equals(dt.getPlatform())
                        && "PARTNER".equals(dt.getAppType())
                        && Boolean.TRUE.equals(dt.getActive())));
    }

    @Test
    void unregister_blocksDeactivatingAnotherUsersToken() {
        DeviceTokenRepository repo = mock(DeviceTokenRepository.class);
        CurrentUser currentUser = mock(CurrentUser.class);
        User attacker = User.builder().id(99L).role(Role.CUSTOMER).build();
        DeviceToken victim = DeviceToken.builder().id(5L).userId(42L).token("ExponentPushToken[xyz]").active(true).build();
        when(currentUser.require()).thenReturn(attacker);
        when(repo.findByToken("ExponentPushToken[xyz]")).thenReturn(Optional.of(victim));

        DeviceTokenController controller = new DeviceTokenController(repo, currentUser);
        ResponseEntity<?> resp = controller.unregister(
                new DeviceTokenController.UnregisterDeviceRequest("ExponentPushToken[xyz]"));

        assertEquals(HttpStatus.FORBIDDEN, resp.getStatusCode());
        verify(repo, never()).save(any());
    }

    @Test
    @SuppressWarnings("unchecked")
    void sendUrgentPushToUsers_postsHighPriorityExpoPayload() throws Exception {
        DeviceTokenRepository repo = mock(DeviceTokenRepository.class);
        HttpClient httpClient = mock(HttpClient.class);
        HttpResponse<String> httpResponse = mock(HttpResponse.class);

        when(repo.findByUserIdInAndActiveTrue(List.of(42L))).thenReturn(List.of(
                DeviceToken.builder().userId(42L).token("ExponentPushToken[partner42]").active(true).build(),
                DeviceToken.builder().userId(42L).token("non-expo-ignored").active(true).build()
        ));
        when(httpResponse.statusCode()).thenReturn(200);
        when(httpResponse.body()).thenReturn("{\"data\":[{\"status\":\"ok\"}]}");
        when(httpClient.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(httpResponse);

        PushNotificationService svc = new PushNotificationService(repo, httpClient, null);
        int sent = svc.sendUrgentPushToUser(42L, "New Job!", "Tap to accept", "urgent-jobs", Map.of("jobId", 77));

        assertEquals(1, sent);
        verify(httpClient).send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class));
    }
}
