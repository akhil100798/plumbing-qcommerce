package com.pqc.core.repository;

import com.pqc.core.entity.DeviceToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DeviceTokenRepository extends JpaRepository<DeviceToken, Long> {
    Optional<DeviceToken> findByToken(String token);
    List<DeviceToken> findByUserIdAndActiveTrue(Long userId);
    List<DeviceToken> findByUserIdInAndActiveTrue(List<Long> userIds);
}
