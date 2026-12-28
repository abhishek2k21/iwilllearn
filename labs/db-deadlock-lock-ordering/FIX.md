# Fix: lock rows in id order, deadlock → both complete

The whole fix is 1 line. (`ArrayList` and `List` are already imported in
`DeadlockLabApplication.java`, so nothing else has to change.)

## The diff

`src/main/java/com/iwilllearn/labs/deadlock/DeadlockLabApplication.java` —
sort the ids inside the `lockOrder` helper:

```diff
     private List<Long> lockOrder(long first, long second) {
         List<Long> ids = new ArrayList<>(List.of(first, second));
+        ids.sort(Long::compareTo);
         return ids;
     }
```

## Why it works

A deadlock needs a circular wait: A holds what B wants, B holds what A
wants. Sorting breaks the circle by giving every transaction the same
global lock order — smaller id first:

| Version | Tx `1 -> 2` locks | Tx `2 -> 1` locks | Result |
|---|---|---|---|
| Broken (caller order) | 1, then 2 | 2, then 1 | Each holds one row, waits for the other → Postgres kills one (`40P01`) |
| Fixed (id order) | 1, then 2 | 1, then 2 | Second tx waits at row 1, first commits, second proceeds → both complete |

The debit/credit direction does not change — only the order in which rows
are locked. After the fix both transfers of 100 land, so balances return
to `1000`/`1000` instead of `900`/`1100`.

This is the general rule, not a two-account trick: whenever one
transaction locks several rows (or tables, or any resources), acquire them
in one consistent global order everywhere in the codebase — sorted ids,
or a fixed table order — and circular waits cannot form.

## Verify

```sh
docker compose -f docker-compose.lab.yml up --build
curl -X POST http://localhost:8086/transfer   # {"deadlocks":0,"completed":2}
curl http://localhost:8086/accounts           # balances back to 1000/1000
./verify.sh                                   # PASS, exit 0
```

Before the fix `verify.sh` prints `deadlocks=1 completed=1` and exits 1.

## Alternatives and complements

- **Retry the whole transaction on `40P01`** with a small backoff. Still
  worth having in production: deadlocks can also come from index/FK locks
  you do not control. Retry the entire transaction, never just the failed
  statement — the victim was already rolled back.
- **`lock_timeout`** (`SET LOCAL lock_timeout = '2s'`): turns an endless
  wait into a fast, retryable error. It does not prevent deadlocks; it
  bounds how long you suffer from lock contention.
- **Lock less, later**: do validation and business logic before taking
  `FOR UPDATE` locks, and keep the locked section short. Fewer, shorter
  lock holds mean fewer chances to form a cycle (the `sleep` in this lab
  stands in for that gap).
- **One statement**: a single `UPDATE ... WHERE id IN (1, 2)` lets Postgres
  pick the row order itself, but you lose the read-check-then-write shape
  most transfer code needs, and ordering is still not guaranteed.

## Traps

- **Sorting in one place is not enough.** If another code path (a batch
  job, an admin endpoint, an ORM flush) locks the same rows in a different
  order, the cycle comes back. The order must be a codebase-wide rule.
- **ORMs lock in flush order, not your order.** With JPA, row locks from
  updates are taken in the order Hibernate flushes entities, which may not
  match your sorted ids. Explicit `SELECT ... FOR UPDATE` in sorted order
  first (as here) pins the order before the updates happen.
- **Foreign keys take locks too.** Inserting a child row locks the parent
  key (`FOR KEY SHARE`), which can deadlock against a parent update that
  locks children in another order. Same fix: consistent order.
- **`SERIALIZABLE` does not prevent deadlocks.** It adds serialization
  failures (`40001`) on top; lock ordering plus retry is still required.
- **Don't catch and continue.** After `40P01` the transaction is aborted;
  every later statement fails with `25P02` until rollback. Roll back and,
  if retrying, start a fresh transaction.
