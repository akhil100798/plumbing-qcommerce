package com.pqc.core.service;

import com.pqc.core.config.DeliveryOtpProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DeliveryOtpServiceP0RegressionTest {

    @Mock private StringRedisTemplate redis;
    @Mock private ValueOperations<String, String> valueOps;

    private DeliveryOtpService service;

    @BeforeEach
    void setUp() {
        DeliveryOtpProperties props = new DeliveryOtpProperties();
        props.setLength(6);
        props.setExpirySeconds(300);
        props.setCooldownSeconds(60);
        props.setMaxAttempts(5);
        props.setHashSecret("unit-test-hash-secret-32-chars-minimum!");
        when(redis.opsForValue()).thenReturn(valueOps);
        service = new DeliveryOtpService(redis, props);
    }

    @Test
    void generateOtp_usesAtomicSetIfAbsent_andRejectsWhenCooldownAlreadyHeld() {
        when(valueOps.setIfAbsent("delivery-otp:10:20:cooldown", "active", 60L, TimeUnit.SECONDS))
                .thenReturn(false);

        assertThrows(IllegalStateException.class, () -> service.generateOtp(10L, 20L));
        verify(valueOps, never()).set(contains(":hash"), anyString(), anyLong(), any());
    }

    @Test
    void generateOtp_succeedsAtomicallyWhenLockAcquired() {
        when(valueOps.setIfAbsent("delivery-otp:10:20:cooldown", "active", 60L, TimeUnit.SECONDS))
                .thenReturn(true);

        String otp = service.generateOtp(10L, 20L);
        assertEquals(6, otp.length());
        verify(valueOps).set(eq("delivery-otp:10:20:hash"), anyString(), eq(300L), eq(TimeUnit.SECONDS));
        verify(redis).delete("delivery-otp:10:20:attempts");
    }

    @Test
    void generateOtp_releasesCooldownLockIfWriteFails() {
        when(valueOps.setIfAbsent("delivery-otp:10:20:cooldown", "active", 60L, TimeUnit.SECONDS))
                .thenReturn(true);
        doThrow(new RuntimeException("Redis down"))
                .when(valueOps).set(eq("delivery-otp:10:20:hash"), anyString(), eq(300L), eq(TimeUnit.SECONDS));

        assertThrows(RuntimeException.class, () -> service.generateOtp(10L, 20L));
        verify(redis).delete("delivery-otp:10:20:cooldown");
    }
}
