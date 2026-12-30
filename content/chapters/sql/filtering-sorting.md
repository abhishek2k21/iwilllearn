---
title: "Filtering aur sorting"
slug: filtering-sorting
section: sql
description: "WHERE woh rows rakhta hai jo test pass karein, aur ORDER BY print order set karta hai."
tags: ["sql","where","order-by","like"]
code: none
interview:
  prompt: "A query with WHERE city NOT IN (SELECT city FROM blocked) returns 0 rows, and page 2 order keeps changing. In 90 seconds: explain both bugs and fix them."
  junior: "NOT IN should work, maybe data is empty. For paging I will add ORDER BY price and use LIMIT, then order will be fixed."
  senior: "If the subquery yields even 1 NULL, x NOT IN (...) becomes UNKNOWN for every row under three-valued logic, so use NOT EXISTS or filter IS NOT NULL; likewise = NULL never matches, IS NULL does. ORDER BY price alone still ties, so add a unique tiebreaker like id for stable pages. Trade-off: NOT EXISTS is safer but check EXPLAIN on large lists; guard with a test row containing NULL so the trap cannot return silently."
---

## Why it matters

Aata chhaanne wali chhalni yaad karo: mota hissa upar ruk jaata hai, sirf bareek aata neeche girta hai. Phir aap use ek order mein sajate ho taaki chahiye wala hissa turant mile. SQL mein `WHERE` wahi chhalni hai jo shart pass karne wali rows rakhta hai, aur `ORDER BY` unhe chaahe gaye kram mein laga deta hai.

Jab table kuch rows se badi ho jaati hai, to aapko sirf woh rows nikaalni hoti hain jo kisi condition ko pass karein, aur unhe ek fix order mein dikhana hota hai. `WHERE` rows ko filter karta hai aur `ORDER BY` bachi hui rows ko sort karta hai. Real-world job mein aapko ek city ki dishes chahiye hoti hain—sabse sasti pehle—na ki poora menu. Interviews mein aksar poochha jaata hai ki kaun si row test mein fail hui aur `'Dosa'` aur `'dosa'` har database engine par ek jaise kyun nahi behave karte.

## Definition

Filter kisi row ko tabhi rakhta hai jab uski `WHERE` condition `TRUE` ho (`FALSE` ya `UNKNOWN` dene wali rows drop ho jaati hain). `AND` dono sides ke true hone par pass karta hai, jabki `OR` kisi ek side ke true hone par bhi pass kar deta hai. Pehli query `IN ('Chennai', 'Pune')` aur `BETWEEN 30 AND 45` (dono endpoints inclusive) ko `AND` se jodti hai, phir `ORDER BY price DESC, name` se sabse mehngi dish pehle rakhti hai (tie hone par `name` se), aur `LIMIT 2` se sirf top 2 rows print karti hai.

Missing values ke liye `NULL` hota hai, jo koi normal value nahi hai—isliye `= NULL` hamesha `UNKNOWN` deta hai. Query 2 `IS NULL` se `upma` nikaalti hai. Query 3 `IS NOT NULL` ke saath `DISTINCT` laga kar har city ek baar laati hai. Query 4 `NOT IN` + `NULL` trap dikhati hai: `city NOT IN ('Chennai', NULL)` ka matlab `city != 'Chennai' AND city != NULL` hota hai, jisme `'Chennai'` rows ke liye `FALSE AND UNKNOWN = FALSE` aur baaki rows ke liye `TRUE AND UNKNOWN = UNKNOWN` aata hai—isliye koi bhi row `TRUE` nahi hoti aur 0 rows milti hain (`NOT EXISTS` zyada safe hai).

Engines ke beech text pattern matching (`LIKE`, jahan `%` zero ya zyada characters match karta hai aur `_` ek single character match karta hai) bhi alag hai: SQLite ka ASCII `LIKE` aur MySQL ki default `utf8mb4` collation case-insensitive hain, jabki PostgreSQL `LIKE` case-sensitive hai (`ILIKE` case-insensitive hai). Seedha `=` SQLite aur PostgreSQL mein case-sensitive hai, par MySQL mein column collation follow karta hai.

:::check
Q: 6-row `dish` table (`Bengaluru, Chennai, Chennai, Pune, Delhi, NULL`) par `SELECT name FROM dish WHERE city NOT IN ('Chennai', NULL);` kitni rows lautaata hai?
- [ ] 4 rows (`Bengaluru`, `Pune`, `Delhi`, aur `NULL` wali rows)
- [ ] 3 rows (`Bengaluru`, `Pune`, aur `Delhi` wali rows)
- [x] 0 rows
Why: `city NOT IN ('Chennai', NULL)` ka matlab `city != 'Chennai' AND city != NULL` hai; `city != NULL` hamesha `UNKNOWN` hota hai, isliye koi bhi row `TRUE` nahi hoti.
:::

## Example

Neeche 6-row ka sample `dish` table hai jisme ek row (`upma`) ki `city` missing (`NULL`) hai:

| id | name | price | city |
| --- | --- | --- | --- |
| 1 | dosa | 120 | Bengaluru |
| 2 | idli | 40 | Chennai |
| 3 | vada | 30 | Chennai |
| 4 | poha | 45 | Pune |
| 5 | paratha | 90 | Delhi |
| 6 | upma | 55 | NULL |

**Dialect: SQLite** (DDL setup + Query 1: `IN`, `BETWEEN`, `ORDER BY ... DESC`, aur `LIMIT`)

```sql
-- Dialect: SQLite (PostgreSQL: GENERATED ALWAYS AS IDENTITY, MySQL: AUTO_INCREMENT)
CREATE TABLE dish (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  city TEXT
);

INSERT INTO dish (id, name, price, city) VALUES
  (1, 'dosa', 120, 'Bengaluru'),
  (2, 'idli', 40, 'Chennai'),
  (3, 'vada', 30, 'Chennai'),
  (4, 'poha', 45, 'Pune'),
  (5, 'paratha', 90, 'Delhi'),
  (6, 'upma', 55, NULL);

SELECT name, price, city
FROM dish
WHERE city IN ('Chennai', 'Pune') AND price BETWEEN 30 AND 45
ORDER BY price DESC, name
LIMIT 2;
```

**Expected output**

```output
name|price|city
poha|45|Pune
idli|40|Chennai
```

`dish` ke `city` values:

| id | name | city |
| --- | --- | --- |
| 1 | dosa | Bengaluru |
| 2 | idli | Chennai |
| 3 | vada | Chennai |
| 4 | poha | Pune |
| 5 | paratha | Delhi |
| 6 | upma | NULL |

**Dialect: SQLite** (Query 2: `IS NULL` — missing `city` wali rows dhoondhna; `= NULL` kaam nahi karta)

```sql
CREATE TABLE dish (id INTEGER PRIMARY KEY, name TEXT NOT NULL, price INTEGER NOT NULL, city TEXT);
INSERT INTO dish VALUES (1, 'dosa', 120, 'Bengaluru'), (2, 'idli', 40, 'Chennai'), (3, 'vada', 30, 'Chennai'), (4, 'poha', 45, 'Pune'), (5, 'paratha', 90, 'Delhi'), (6, 'upma', 55, NULL);

SELECT id, name, price, city
FROM dish
WHERE city IS NULL;
```

**Expected output**

```output
id|name|price|city
6|upma|55|NULL
```

`DISTINCT` ke liye input `city` column:

| id | city |
| --- | --- |
| 1 | Bengaluru |
| 2 | Chennai |
| 3 | Chennai |
| 4 | Pune |
| 5 | Delhi |
| 6 | NULL |

**Dialect: SQLite** (Query 3: `DISTINCT` — unique non-null cities alphabetical order mein)

```sql
CREATE TABLE dish (id INTEGER PRIMARY KEY, name TEXT NOT NULL, price INTEGER NOT NULL, city TEXT);
INSERT INTO dish VALUES (1, 'dosa', 120, 'Bengaluru'), (2, 'idli', 40, 'Chennai'), (3, 'vada', 30, 'Chennai'), (4, 'poha', 45, 'Pune'), (5, 'paratha', 90, 'Delhi'), (6, 'upma', 55, NULL);

SELECT DISTINCT city
FROM dish
WHERE city IS NOT NULL
ORDER BY city;
```

**Expected output**

```output
city
Bengaluru
Chennai
Delhi
Pune
```

`NOT IN` test ke liye input `dish` rows:

| name | city |
| --- | --- |
| dosa | Bengaluru |
| idli | Chennai |
| vada | Chennai |
| poha | Pune |
| paratha | Delhi |
| upma | NULL |

**Dialect: SQLite** (Query 4: `NOT IN` + `NULL` trap — jab list mein `NULL` ho to 0 rows aati hain)

```sql
CREATE TABLE dish (id INTEGER PRIMARY KEY, name TEXT NOT NULL, price INTEGER NOT NULL, city TEXT);
INSERT INTO dish VALUES (1, 'dosa', 120, 'Bengaluru'), (2, 'idli', 40, 'Chennai'), (3, 'vada', 30, 'Chennai'), (4, 'poha', 45, 'Pune'), (5, 'paratha', 90, 'Delhi'), (6, 'upma', 55, NULL);

SELECT name
FROM dish
WHERE city NOT IN ('Chennai', NULL);
```

**Expected output**

```output
name
```

`NOT IN ('Chennai', NULL)` ka matlab hai `city != 'Chennai' AND city != NULL`. SQL mein `city != NULL` hamesha `UNKNOWN` deta hai (`TRUE` kabhi nahi), isliye poori condition fail hoti hai aur **0 rows** return hoti hain!

## Dry run

1. Query 1 mein `city IN ('Chennai', 'Pune')` teen rows (`idli`, `vada`, `poha`) rakhta hai; `price BETWEEN 30 AND 45` (inclusive) teeno ko pass karta hai; `ORDER BY price DESC` unhe 45, 40, 30 par rakhta hai, aur `LIMIT 2` sirf `poha` aur `idli` print karta hai.
2. Query 2 `city IS NULL` se `upma` (`id = 6`) nikaalta hai; agar `city = NULL` likhte to 0 rows miltin.
3. Query 3 `city IS NOT NULL` ke baad `DISTINCT city` chalata hai, isliye `'Chennai'` do baar hone ke bawajood sirf ek baar print hota hai.
4. Query 4 `NOT IN ('Chennai', NULL)` ko `'Chennai'` rows ke liye `FALSE AND UNKNOWN = FALSE` aur baaki rows ke liye `TRUE AND UNKNOWN = UNKNOWN` evaluate karta hai, isliye koi row `TRUE` nahi hoti aur 0 rows print hoti hain.

:::check
Q: `dish` table mein Chennai (`idli` 40, `vada` 30) aur Pune (`poha` 45) rows hain; `WHERE city IN ('Chennai', 'Pune') AND price BETWEEN 30 AND 45 ORDER BY price DESC, name LIMIT 2` mein `vada` kyun nahi aata?
- [x] `vada` `WHERE` pass karta hai (`BETWEEN` inclusive hai), par `ORDER BY price DESC` mein teesre sthaan par aane se `LIMIT 2` use hata deta hai.
- [ ] SQL mein `BETWEEN 30 AND 45` endpoints exclude karta hai, isliye `price = 30` `WHERE` mein hi drop ho jaata hai.
- [ ] `IN ('Chennai', 'Pune')` har city se sirf ek sabse mehngi row rakhta hai.
Why: `BETWEEN 30 AND 45` mein `30` aur `45` dono shamil hain; teeno rows (`45, 40, 30`) filter pass karti hain aur `LIMIT 2` sirf top 2 (`45, 40`) rakhta hai.
:::

## Common mistakes

- `WHERE city = NULL` likhna; missing values ke liye hamesha `IS NULL` ya `IS NOT NULL` use karo.
- `NOT IN (subquery)` mein `NULL` values bhool jaana—agar list ya subquery mein ek bhi `NULL` aa gaya to `NOT IN` **0 rows** return karega (`NOT EXISTS` zyada safe hai).
- `BETWEEN 30 AND 45` ko exclusive samajhna; SQL mein `BETWEEN` dono endpoints (`30` aur `45`) ko include karta hai.
- `LIMIT` lagana bina `ORDER BY` ke—bina sort ke kaun si rows katengi yeh unpredictable hota hai.
- Postgres `LIKE` ko SQLite/MySQL ki tarah case-insensitive maan lena; Postgres `LIKE` case-sensitive hai (`ILIKE` case-insensitive hai).

## Summary

- **WHERE Operators.** `IN` list match karta hai, `BETWEEN` inclusive range check karta hai, aur `IS NULL` missing values dhoondhta hai.
- **NOT IN + NULL Trap.** Agar `NOT IN (...)` ki list mein `NULL` ho to query 0 rows return karti hai kyunki `x != NULL` `UNKNOWN` hota hai.
- **DISTINCT.** Duplicate values hata kar sirf unique values return karta hai.
- **ORDER BY & LIMIT.** `DESC` bade se chhota sort karta hai aur `LIMIT` top rows chhaant-ta hai.
- **LIKE across Engines.** SQLite ASCII `LIKE` aur MySQL default collation case-insensitive hain, jabki Postgres `LIKE` case-sensitive hai (`ILIKE` use karo).

## Practice

1. Query 1 mein `vada` (price 30, Chennai) kyun print nahi hua?

:::answer
`vada` `IN ('Chennai', 'Pune')` aur `BETWEEN 30 AND 45` dono pass karta hai, lekin `ORDER BY price DESC` mein woh teesre number par aata hai (45, 40, 30), isliye `LIMIT 2` use kaat deta hai.
:::

2. `SELECT name FROM dish WHERE city NOT IN ('Chennai', NULL);` 0 rows kyun return karta hai?

:::answer
SQL `NOT IN ('Chennai', NULL)` ko `city != 'Chennai' AND city != NULL` ki tarah evaluate karta hai. Kyunki kisi bhi value ka `!= NULL` hamesha `UNKNOWN` hota hai, poori `WHERE` condition kabhi `TRUE` nahi hoti aur 0 rows milti hain.
:::

3. Agar `BETWEEN 30 AND 45` chalayein to kya price `30` aur `45` include honge?

:::answer
Haan. SQL mein `BETWEEN a AND b` inclusive hota hai (`price >= 30 AND price <= 45`), isliye `vada` (30) aur `poha` (45) dono range mein aate hain.
:::

## Interview Q&A

:::qa
`NOT IN` ke saath `NULL` aane par 0 rows kyun milti hain?
---
`x NOT IN (a, NULL)` ka matlab `x != a AND x != NULL` hota hai. SQL three-valued logic mein `x != NULL` hamesha `UNKNOWN` deta hai, isliye `AND` kabhi `TRUE` nahi hota aur query 0 rows return karti hai. Isse bachne ke liye `NOT EXISTS` ya `WHERE col IS NOT NULL` use karein.
:::

:::qa
`= NULL` aur `IS NULL` mein kya farak hai?
---
SQL mein `NULL` koi value nahi balki missing/unknown state hai, isliye `col = NULL` hamesha `UNKNOWN` deta hai aur 0 rows laata hai. Missing values check karne ke liye `IS NULL` ya `IS NOT NULL` hi sahi tareeka hai.
:::

:::qa
`BETWEEN`, `IN`, aur `DISTINCT` kya karte hain?
---
`IN` column ko values ki list se match karta hai (`city IN ('Chennai', 'Pune')`). `BETWEEN` inclusive range check karta hai (`price BETWEEN 30 AND 45`). `DISTINCT` result mein se duplicate values hata kar unique rows rakhta hai.
:::

:::qa
`LIKE` case-sensitivity par SQLite, MySQL, aur Postgres mein kya farak hai?
---
Postgres mein `LIKE` case-sensitive hai (`ILIKE` case-insensitive ke liye). SQLite mein ASCII `LIKE` case-insensitive hai, aur MySQL ki default `utf8mb4` collation bhi case-insensitive hoti hai.
:::

:::qa
`LIMIT` ke saath `ORDER BY` lagana kyun zaroori hai?
---
Bina `ORDER BY` ke database rows ko kisi bhi order mein lauta sakta hai, isliye `LIMIT 2` har baar alag rows de sakta hai. Hamesha `ORDER BY` se deterministic order set karne ke baad hi `LIMIT` lagayein.
:::

### Interview me ye bolo:

- "`NOT IN` list mein ek bhi `NULL` ho to poori query 0 rows return karti hai kyunki `x != NULL` `UNKNOWN` hota hai—isliye `NOT EXISTS` ya `IS NOT NULL` filter lagana zaroori hai."
- "`BETWEEN` endpoints ko include karta hai, missing values ke liye `IS NULL` use hota hai, aur `LIMIT` hamesha `ORDER BY` ke saath lagana chahiye."

## Problems

Ab yeh padho. Yeh WHERE, ORDER BY, aur har engine ke pattern matching ke official pages hain.

1. [PostgreSQL SELECT](https://www.postgresql.org/docs/current/sql-select.html)
2. [PostgreSQL pattern matching](https://www.postgresql.org/docs/current/functions-matching.html)
3. [PostgreSQL sorting](https://www.postgresql.org/docs/current/queries-order.html)
4. [MySQL pattern matching](https://dev.mysql.com/doc/refman/8.4/en/pattern-matching.html)
5. [MySQL SELECT](https://dev.mysql.com/doc/refman/8.4/en/select.html)
6. [SQLite expressions](https://www.sqlite.org/lang_expr.html)
7. [SQLite SELECT](https://www.sqlite.org/lang_select.html)
