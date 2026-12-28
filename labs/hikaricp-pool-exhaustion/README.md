# Lab 01: HikariCP Pool Exhaustion

## Scenario

A Spring Boot checkout endpoint wraps an external payment wait (`1.8s`) inside `@Transactional` while HikariCP is configured with `maximum-pool-size: 2` and `connection-timeout: 1200`. When 8 users check out at the same time, connections sit idle waiting on the external sleep and the pool starves.

## Run the lab

```sh
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

## Failure to observe

- `./load.sh` reports `fail=6` (or similar) with HTTP `500` responses.
- App logs show `SQLTransientConnectionException: HikariPool-1 - Connection is not available, request timed out after 1200ms`.
- `/actuator/metrics/hikaricp.connections.pending` spikes while `/actuator/metrics/hikaricp.connections.active` stays pinned at `2`.

<details>
<summary>Hint 1: Where are connections being held?</summary>
Look at <code>HikariLabApplication.java</code> and <code>application.yml</code>. Each <code>/checkout</code> request acquires a connection for <code>1800ms</code>, which is longer than <code>connection-timeout: 1200</code>.
</details>

<details>
<summary>Hint 2: What is the pool capacity?</summary>
<code>maximum-pool-size: 2</code> only allows 2 concurrent transactions. Request #3 through #8 wait in the queue and time out at 1200ms.
</details>

<details>
<summary>Hint 3: How to fix in 2 config lines (plus the architectural rule)</summary>
Raise <code>maximum-pool-size</code> above concurrent demand and give <code>connection-timeout</code> headroom (and in production, move external HTTP calls outside <code>@Transactional</code>).
</details>

<details>
<summary>2-Line Fix (fix.patch)</summary>

```diff
-      maximum-pool-size: 2
-      connection-timeout: 1200
+      maximum-pool-size: 20
+      connection-timeout: 5000
```

Apply and verify:

```sh
patch -p1 < fix.patch
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

</details>

## Verify

`./verify.sh` returns `FAIL` (exit `1`) on the broken code and `PASS` (exit `0`) after applying `fix.patch`.

## Related chapters

- [H2 and PostgreSQL](../../course/spring/h2-and-postgres/)
- [Transactions](../../course/spring/transactions/)
