# Lab 02: N+1 Queries in Spring Data JPA

## Scenario

`GET /orders` loads 10 `CustomerOrder` rows using `findAllOrders()` and iterates over each order's `LAZY` `items` collection. Hibernate executes `1` query for the orders plus `10` extra `SELECT` queries — `11` SQL statements for a single API request.

## Run the lab

```sh
docker compose -f docker-compose.lab.yml up --build -d
./verify.sh
```

## Failure to observe

- `./load.sh` reports `sqlQueries=11` for 10 orders (`1 + N`).
- Hibernate SQL logs show 10 repeated `select ... from order_item where order_id=?` statements per request.

<details>
<summary>Hint 1: Why does Hibernate fire extra queries inside the controller?</summary>
<code>CustomerOrder.items</code> is <code>FetchType.LAZY</code>. The controller reads <code>o.getItems().size()</code> inside <code>@Transactional(readOnly = true)</code>, triggering one lazy-load query per order.
</details>

<details>
<summary>Hint 2: How does Hibernate statistics expose this?</summary>
<code>hibernate.generate_statistics: true</code> tracks <code>getPrepareStatementCount()</code> per request, returning <code>sqlQueries: 11</code> in the JSON response.
</details>

<details>
<summary>Hint 3: How to fetch parent + child in one SQL query</summary>
Add <code>@EntityGraph(attributePaths = "items")</code> (or <code>JOIN FETCH</code>) on <code>OrderRepo.findAllOrders()</code>.
</details>

<details>
<summary>2-Line Fix (fix.patch)</summary>

```diff
+import org.springframework.data.jpa.repository.EntityGraph;
...
 interface OrderRepo extends JpaRepository<CustomerOrder, Long> {
     @Query("SELECT o FROM CustomerOrder o")
+    @EntityGraph(attributePaths = "items")
     List<CustomerOrder> findAllOrders();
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

`./verify.sh` returns `FAIL` (`sqlQueries=11`, exit `1`) on the broken code and `PASS` (`sqlQueries=1`, exit `0`) after applying `fix.patch`.

## Related chapters

- [H2 and PostgreSQL](../../course/spring/h2-and-postgres/)
- [Data JPA](../../course/spring/data-jpa/)
