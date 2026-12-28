# Lab 06: Database Deadlock from Inconsistent Lock Ordering

## Scenario

Two accounts, `1` and `2`, each with balance `1000`. `POST /transfer` runs
two opposite transfers at the same time: `1 -> 2` (100) and `2 -> 1` (100).
Each transaction locks both rows with `SELECT ... FOR UPDATE` — but in
caller order, so one locks row `1` then row `2`, the other locks row `2`
then row `1`. Each holds the row the other one wants. Neither can move:
a deadlock. Postgres detects the cycle, kills one transaction
(SQLState `40P01`, Spring's `DeadlockLoserDataAccessException`), and the
endpoint returns `{"deadlocks":1,"completed":1}`.

## Run the lab

```sh
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

App on port `8086`, Postgres 16 in the compose stack. Balances reset to
`1000`/`1000` at the start of every `POST /transfer`, so the lab is
repeatable. `GET /accounts` shows the balances after a run.

## Failure to observe

- `./load.sh` reports `deadlocks=1 completed=1` — one transfer was killed.
- The request takes about a second extra: Postgres waits `deadlock_timeout`
  (default `1s`) before checking for a cycle and aborting a victim.
- Postgres logs show `deadlock detected` with both transactions waiting on
  each other's row lock.
- `GET /accounts` shows `900`/`1100` (or the reverse): only one of the two
  transfers landed.

<details>
<summary>Hint 1: What exactly is each transaction waiting for?</summary>
Tx A holds the row lock on account <code>1</code> and waits for account
<code>2</code>. Tx B holds account <code>2</code> and waits for account
<code>1</code>. That is a circular wait — no timeout or retry inside the
transactions can break it; only Postgres aborting one victim does.
</details>

<details>
<summary>Hint 2: Where is the lock order decided?</summary>
<code>TransferController.lockOrder(from, to)</code> returns the ids in
caller order, and <code>transferInTx</code> locks them in that order.
Opposite transfers therefore lock in opposite order.
</details>

<details>
<summary>Hint 3: What order can never deadlock?</summary>
One global order that every transaction follows — for example always lock
the smaller account id first. If everyone queues for row <code>1</code>
before row <code>2</code>, a cycle is impossible: the second transaction
simply waits at the first lock, then proceeds.
</details>

<details>
<summary>1-Line Fix (fix.patch)</summary>

```diff
     private List<Long> lockOrder(long first, long second) {
         List<Long> ids = new ArrayList<>(List.of(first, second));
+        ids.sort(Long::compareTo);
         return ids;
     }
```

Apply and verify:

```sh
patch -p1 < fix.patch
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

</details>

## Verify

`./verify.sh` returns `FAIL` (`deadlocks=1 completed=1`, exit `1`) on the
broken code and `PASS` (`deadlocks=0 completed=2`, exit `0`) after applying
`fix.patch`. After the fix both transfers land, so balances end back at
`1000`/`1000`.

## Related chapters

- [Transactions and ACID](../../course/sql/transactions-acid/)
- [Spring Transactions](../../course/spring/transactions/)
