package com.pqc.core.repository;

import com.pqc.core.entity.PartnerCashLedger;
import com.pqc.core.entity.PartnerCashLedgerStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PartnerCashLedgerRepository extends JpaRepository<PartnerCashLedger, Long> {
    Optional<PartnerCashLedger> findByServiceOrderId(Long serviceOrderId);
    boolean existsByServiceOrderId(Long serviceOrderId);
    List<PartnerCashLedger> findByStatusOrderByCollectedAtDesc(PartnerCashLedgerStatus status);
    List<PartnerCashLedger> findAllByOrderByCollectedAtDesc();
}
