# Database migration and circulation invariants

Phase 2 requires a MongoDB replica set (or transaction-capable sharded cluster). CI uses a fresh isolated single-node replica set. Back up existing databases and stop old application writers before migrating. Do not automatically delete historical records.

- Active loans: at most one per user/book.
- Pending requests: at most one per user/book/type.
- Available copies = total copies minus active loans, with no negative quantities.
- Removing a book archives it; the catalog hides it but historical loan references and ISBN remain reserved.
- User removal is blocked for accounts with circulation history or pending requests, preserving references.
- Startup waits for unique indexes. Existing duplicate active loans or pending requests must be reviewed and resolved before startup. Do not drop indexes or silently delete duplicates.
- Existing orphaned references and inconsistent physical stock require manual review. Run the read-only inventory audit with writers stopped: `node scripts/audit-inventory.mjs`. Exit code 2 indicates issues that require review. The audit performs no writes and disables automatic collection/index creation. Resolve discrepancies against physical stock and real loan history before restart; ordinary circulation and catalog quantity changes reconcile stock transactionally. No existing user database has been modified.

Phase 8.1 adds decision metadata, optional title snapshots and supporting nonunique indexes to the existing request collection. Existing pending rows remain valid. Previously deleted requests cannot be reconstructed; do not fabricate actor/time data for older records. Terminal records do not affect the partial unique pending index. Stop old writers before rollout because old code deletes processed requests. Preserve decision-actor references. No live migration performed.
