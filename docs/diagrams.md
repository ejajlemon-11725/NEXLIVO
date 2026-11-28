# NEXLIVO ? ER & Sequence Diagrams
```mermaid
erDiagram
    User ||--o{ Store : owns
    User ||--o| RiderProfile : has
    User ||--o{ Order : places
    Store ||--o{ Product : sells
    Order ||--o{ OrderItem : contains
    Order ||--o{ LedgerEntry : records
```
