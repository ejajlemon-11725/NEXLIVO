# NEXLIVO ? Software Requirements Specification (SRS)
- **FR-01 Unified Order Model**: Single `Order` entity (`FOOD | GROCERY | PARCEL`) with nullable `storeId`.
- **FR-02 Price & Name Snapshotting**: Immutable `OrderItem` snapshots at purchase time.
- **FR-03 Atomic Stock & Idempotency**: Transactional stock decrement + unique `idempotencyKey`.
- **FR-04 Role-Guarded State Machines**: Strict transition tables per role (`CUSTOMER`, `SELLER`, `RIDER`, `ADMIN`).
- **FR-05 COD Cash & Commission Ledger**: Double-entry `LedgerEntry` tracking rider cash-in-hand and platform commission.
- **FR-06 Parcel Pricing & OTP Proof of Delivery**: Distance/weight/size fee calculation + 4-digit `deliveryOtp`.
- **NFR-01 Integer Poisha Accounting**: All monetary values stored in integer poisha (`1 BDT = 100 poisha`).
