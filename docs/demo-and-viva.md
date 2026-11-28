# NEXLIVO ? Viva Defense & Demo Script
- **Differentiation vs Foodpanda/Pathao**: Hyperlocal campus/neighborhood focus, lower commissions (10-15%), unified Food + Grocery + Parcel schema, and transparent COD rider cash reconciliation.
- **Integer Poisha**: Avoids IEEE-754 floating-point rounding drift in commissions and ledger sums.
- **Concurrency Safety**: Atomic `updateMany` (`stockQty >= needed`) inside Prisma `$transaction` plus unique `idempotencyKey`.
