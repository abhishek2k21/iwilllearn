---
title: "Everyday patterns"
slug: everyday-patterns
section: typescript
code: js
description: "A result union, a type guard, a copy, optional chaining, and a literal list. A normal decline is not a throw."
tags: [typescript, result, type-guard, readonly]
interview:
  prompt: "Payment code throws exceptions for normal card declines and copy-pastes type checks everywhere. In 90 seconds: how do result unions, type guards, and literal lists model everyday outcomes cleanly?"
  junior: "We can return object with ok true or false instead of throwing. Type guard function checks value, and optional chaining avoids null errors."
  senior: "A discriminated result union, ok with value or error with reason, makes decline a normal typed outcome the caller must handle, while throw stays for truly exceptional failures. Reusable type guards centralize narrowing, and a literal list with as const gives one source for both runtime values and the union type. Trade-off: callers write a branch every time, which is exactly the point; ignored errors become compile errors."
---

## Introduction

A bank counter hands back either a receipt or a decline slip; both are normal paper, not a fire alarm. A result union does that in code, returning success or failure as data instead of throwing.

A result union is a success shape or a failure shape, so a normal decline is data instead of a thrown exception. A Razorpay response can be ok with pay_1 or an error with the message declined, and the sample prints both narrowed lines. If the page crashes on a decline, the code threw. If it shows a message, it handled a result. The ok flag is the discriminant. Reading id is safe only on the true branch, which is compile-time narrowing plus a runtime test.

Every failure, including a bank decline, is thrown and caught at the top of the page. A catch that was meant for bugs also swallows expected declines, so the user sees a generic crash. Return a result for expected cases, and throw only for a broken program. A declined Razorpay payment should show the bank message, not a blank error page. Expected failures are results. Throws are for broken assumptions.

## 1. A result

### 1.1 ok and error

Two shapes is the idea to name first. One shape has ok true and an id. The other has ok false and a message. A value is only one of them. The Razorpay sample prints narrowed:ok:pay_1, narrowed:error:declined, and rejected when ok is true but the id is missing. Read id only after ok is true and the id is a string. The third call shows why both checks matter. This is a discriminated union. The checker can narrow on ok at compile time, and the if does the same job at runtime. When you speak, keep success separate from a decline.

Retire this slip before it becomes a habit. ok true is trusted even when id is missing, so the receipt prints undefined. The flag and the payload drifted apart, and one check was treated as both. Require the flag and the field together before you enter the success branch. A Razorpay receipt with no payment id is not a success, even if a sloppy flag says ok. Success needs ok true and a string id. One without the other is rejected.

This file is real TypeScript. Result is a discriminated union on ok, parseResult narrows unknown into that union, and Pick with satisfies checks the summary without widening it. ok true with a string id is the success branch, and a decline is a different branch.

```ts PayResult.ts run
"use strict";
// Result is a discriminated union on ok. Pick keeps only id and status, and satisfies checks the summary without widening it.
interface Payment {
  id: string;
  amount: number;
  status: "paid" | "failed" | "pending";
  note: string;
}
type PaymentSummary = Pick<Payment, "id" | "status">;
type Result = { ok: true; id: string } | { ok: false; message: string };
function parseResult(value: unknown): Result | null {
  if (typeof value !== "object" || value === null) return null;
  if ("ok" in value && value.ok === true && "id" in value && typeof value.id === "string") {
    return { ok: true, id: value.id };
  }
  if ("ok" in value && value.ok === false && "message" in value && typeof value.message === "string") {
    return { ok: false, message: value.message };
  }
  return null;
}
function describe(result: Result): string {
  return result.ok ? "narrowed:ok:" + result.id : "narrowed:error:" + result.message;
}
function take(value: unknown): string {
  const result: Result | null = parseResult(value);
  return result === null ? "rejected" : describe(result);
}
const summary = { id: "pay_1", status: "paid" } satisfies PaymentSummary;
console.log(take({ ok: true, id: summary.id }));
console.log(take({ ok: false, message: "declined" }));
console.log(take({ ok: true }));
```

**Expected output**

```output
narrowed:ok:pay_1
narrowed:error:declined
rejected
```

### 1.2 Not a throw

Give the picture a name before you touch the tools. The name is Expected failure. An expected failure is part of the happy design. The user can read it. A throw is for a state you believed was impossible. A Razorpay decline with a bank message belongs on the checkout page, beside a button to try another method. Ask whether support would call this a bug. If they would call it a decline, return a result. The sample never throws. It prints a branch name, which is the same idea as a screen that stays up. When you speak, keep a result separate from an exception.

Say the trap out loud so you can hear it. The catch block shows a generic something went wrong for both bugs and declines. The two causes were merged, so the user cannot tell a bank no from a broken page. Handle the result near the button, and let an unexpected throw reach a real error boundary. A Razorpay button can show declined under the form, while a null crash still takes the error screen. I return declines. I throw only when the program is broken.

## 2. A guard and a copy

### 2.1 A type guard

One case you can retell is enough to show that you understand A type guard. A type guard is a function whose true result tells the checker that the value matches a narrower shape. isPaid prints narrowed:pay_9 for a paid object and rejected for a bank decline in the Razorpay sample. After the if (isPaid(value)) block, id is safe. Before that if, id might not exist. In the sample the guard is typed isPaid(value: unknown): value is Paid, so after true the checker narrows too and the runtime test proves the same shape. When you speak, keep the boolean separate from the narrower shape.

Write the wrong move down, then replace it. The guard returns true whenever the value is an object, and the id is read anyway. A wide true does not prove ok or a string id, so the narrow is a lie. Check ok true and typeof id string inside the guard, and nothing weaker. A decline object is an object too, and the sample correctly rejects it. A guard must prove the shape I am about to use, not merely that something arrived.

This file is real TypeScript. isPaid is a type predicate guard, STATUSES uses as const, and Partial, Omit, Record and Readonly derive shapes from Payment. The copy does not change the old readonly list.

```ts GuardCopy.ts run
"use strict";
// as const fixes the status literals. Partial, Omit, Record and Readonly derive shapes from Payment instead of retyping them.
const STATUSES = ["paid", "failed", "pending"] as const;
type Status = (typeof STATUSES)[number];
interface Payment {
  id: string;
  status: Status;
  amount: number;
  note: string;
}
type PublicPayment = Omit<Payment, "note">;
type PaymentPatch = Partial<Pick<Payment, "status" | "amount">>;
const statusLabels: Record<Status, string> = {
  paid: "Paid",
  failed: "Failed",
  pending: "Pending",
};
type Paid = { ok: true; id: string };
type Result = Paid | { ok: false; message: string };
function isPaid(value: unknown): value is Paid {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    value.ok === true &&
    "id" in value &&
    typeof value.id === "string"
  );
}
function copyItems(items: readonly string[], extra: string): string[] {
  return items.concat([extra]);
}
const payment: Readonly<PublicPayment> = { id: "pay_9", status: "paid", amount: 100 };
const patch: PaymentPatch = { status: payment.status };
const paidInput: unknown = { ok: true, id: payment.id };
const declined: Result = { ok: false, message: "bank" };
console.log(isPaid(paidInput) ? "narrowed:" + paidInput.id : "rejected");
console.log(isPaid(declined) ? "narrowed" : "rejected");
const before: readonly string[] = ["a"];
const label: string = statusLabels[patch.status ?? "pending"];
const after: string[] = copyItems(before, label === "Paid" ? "b" : "x");
console.log(before.join(","));
console.log(after.join(","));
```

**Expected output**

```output
narrowed:pay_9
rejected
a
a,b
```

### 2.2 A new list

Start with the definition, then place it on a real screen. This definition is A copy. A copy update returns a new array and leaves the previous array unchanged, which is the practical meaning of readonly here. The Razorpay sample prints a for the old list and a,b for the new one after concat. If both prints change, you mutated. If only the second changes, you copied. readonly in TypeScript is a compile-time ban on push. concat is the runtime habit that matches it. When you speak, keep the old list separate from the new list.

In review, hunt for this pattern first. The code calls push on a list that was handed to a receipt component. The receipt and the cart then share one array, so a later render sees a surprise item. Build the next list with concat or spread, and pass that new list down. A Razorpay line item added with concat shows up in the new total without rewriting the paid snapshot. I copy a list when I add an item. I do not push into a list another screen still holds.

## 3. Small habits

### 3.1 Optional chaining

Optional chaining is the idea to name first. Optional chaining reads a field only when the object is present, and it yields undefined instead of throwing. A Razorpay receipt can ask for customer name only when customer exists, and otherwise show a placeholder. If you still need a string afterwards, narrow the undefined away before you render it. The question mark in customer?.name is a runtime check written in a short form. It is not a type assertion. When you speak, keep a short check separate from a type assertion.

Retire this slip before it becomes a habit. A long chain hides which step was missing, so a bug in message looks like a missing customer. Every step returns undefined for a different reason, and the final undefined erases the reason. Chain one step, then handle that undefined, instead of chaining through the whole receipt. A missing Razorpay customer and a missing decline message should not share one silent undefined. Optional chaining stops a throw. I still handle the undefined it returns.

### 3.2 A record and literals

Give the picture a name before you touch the tools. The name is A record. A record type maps a key to a value, and you still narrow a missing key before you treat the value as present; note the type alone may not include undefined for a missing key unless noUncheckedIndexedAccess is on, so the runtime check is doing real work. A Razorpay map from payment id to status can miss a key, and the screen should say unknown rather than crash. as const on the sample STATUSES list keeps paid, failed, and pending as exact strings instead of widening them to string, and statusLabels: Record<Status, string> demands a label for every status. The list is a readonly tuple at runtime and a source of literal types at compile time. A runtime lookup still checks that the key exists. When you speak, keep the key separate from the literal.

Say the trap out loud so you can hear it. The code reads map[id].message without checking the lookup, because the record felt total. A string key can be absent. The result is undefined, and the next field read throws. Save the lookup in a const, test it, then read the message. A Razorpay status screen should show unknown for a new id, not throw on message. A record does not promise every key. I narrow the lookup, and I keep status literals exact.

## 4. In one line

### 4.1 Three names

One case you can retell is enough to show that you understand Three names. In an interview you can name a result union, a type guard, and a copy, and each one answers a different bug. A Razorpay story is: decline is data, isPaid proves the id, and concat keeps the old list. If you only say try catch, you have not said these three names yet. The samples print the proof: narrowed branches, rejected declines, and a, then a,b. When you speak, keep the names separate from the prints.

Write the wrong move down, then replace it. The answer says we use any for the payment because the API changes. A changing API is a reason for a result and a guard, not a reason to turn the checker off. Keep unknown at the door, narrow into the result union, and leave any out. A new Razorpay field can be ignored until it is on the shape, while ok and id stay required for success. I model expected results, I guard them, and I copy when I update a list.

### 4.2 The checker and the run

Start with the definition, then place it on a real screen. This definition is Both clocks. Everyday TypeScript still has two clocks: the checker narrows the source, and the if narrows the value that actually arrived. A Razorpay payload annotated as a result is still tested in the sample, because the network is not the checker. If you delete the if and trust only the annotation, a bad payload prints nothing useful and may throw later. Keep both. The annotation helps the editor. The guard helps the running page. When you speak, keep the editor separate from the running page.

In review, hunt for this pattern first. The team deletes runtime checks because TypeScript is on, and the first bad webhook crashes production. The checker never saw that webhook. Erasure removed the annotations before the request arrived. Leave the guard at the boundary even in a fully typed project. A Razorpay webhook should pass isPaid or the result test before any receipt is written. TypeScript checks the source. I still narrow data that arrives at runtime.

## Speak it

Shadowing means you hear a line and speak with it, a little behind the voice. Do not wait for the whole paragraph. Five to ten lines is one sitting. Say them at 0.75× first if you freeze, then at 1×.

:::speak
voice: en-US
line: A normal decline is data, not a throw. | The user should see a message, not a crash.
line: Success needs ok true and a string id. | A flag without an id is not enough.
line: A type guard has to prove the shape I will use. | Being an object is not the same as being paid.
line: I copy a list instead of pushing into a shared one. | The old list stays a.
line: Optional chaining stops a throw, and I still handle undefined. | A missing customer needs a placeholder.
line: The checker and the runtime guard do different jobs. | The annotation never saw the webhook.
:::

Checklist for this drill: pace (not a race), a pause at the comma, stress on the important word, no long umm, and the sound you usually swap. One note on the phone is enough. Then stop.

## Summary

- **1. A result.** Two shapes is the idea to name first. One shape has ok true and an id. The other has ok false and a message. A value is only one of them. The Razorpay sample prints narrowed:ok:pay_1, narrowed:error:declined, and rejected when ok is true but the id is missing. Read id only after ok is true and the id is a string. The third call shows why both checks matter. This is a discriminated union. The checker can narrow on ok at compile time, and the if does the same job at runtime. When you speak, keep success separate from a decline.
- **2. A guard and a copy.** One case you can retell is enough to show that you understand A type guard. A type guard is a function whose true result tells the checker that the value matches a narrower shape. isPaid prints narrowed:pay_9 for a paid object and rejected for a bank decline in the Razorpay sample. After the if (isPaid(value)) block, id is safe. Before that if, id might not exist. In the sample the guard is typed isPaid(value: unknown): value is Paid, so after true the checker narrows too and the runtime test proves the same shape. When you speak, keep the boolean separate from the narrower shape.
- **3. Small habits.** Optional chaining is the idea to name first. Optional chaining reads a field only when the object is present, and it yields undefined instead of throwing. A Razorpay receipt can ask for customer name only when customer exists, and otherwise show a placeholder. If you still need a string afterwards, narrow the undefined away before you render it. The question mark in customer?.name is a runtime check written in a short form. It is not a type assertion. When you speak, keep a short check separate from a type assertion.
- **4. In one line.** One case you can retell is enough to show that you understand Three names. In an interview you can name a result union, a type guard, and a copy, and each one answers a different bug. A Razorpay story is: decline is data, isPaid proves the id, and concat keeps the old list. If you only say try catch, you have not said these three names yet. The samples print the proof: narrowed branches, rejected declines, and a, then a,b. When you speak, keep the names separate from the prints.
- **5. Edge.** The UI often treats a throw as a crash.

## Practice Questions

1. Why not throw for a normal decline?

:::answer
**Answer:** A normal decline is an expected result, so an object with ok false is better than a throw.

1. pay_1 goes down the success branch.
2. declined goes down the error branch.
3. ok true without an id is rejected.

**Edges:** The UI often treats a throw as a crash.
:::

2. What does a type guard return?

:::answer
**Answer:** A type guard returns a boolean, and after true the checker treats the value as the paid shape.

1. pay_9 passes the guard.
2. A bank decline is rejected.
3. Read the id only after the guard.

**Edges:** A function that always returns true is not a guard.
:::

3. How is a copy different from a mutation?

:::answer
**Answer:** A copy builds a new list, the old list stays the same, and another screen is not surprised.

1. before still prints a.
2. after prints a,b.
3. concat does not change the old array.

**Edges:** push changes the old list itself.
:::

4. What does optional chaining do?

:::answer
**Answer:** Optional chaining stops on a missing object and returns undefined instead of throwing.

1. First see whether the object is there.
2. Then read the field.
3. Do not turn undefined into a name.

**Edges:** Chaining can also hide an error message you needed.
:::

5. When do you use a record type?

:::answer
**Answer:** A record is a map from a string key to a value, and a missing key can be undefined.

1. Keep the key as a string.
2. Keep the value as a status union.
3. Check that the key exists before you read it.

**Edges:** Any string can look like a valid key.
:::

6. How does as const make a literal?

:::answer
**Answer:** as const keeps values at their exact literals, so paid does not widen into a plain string.

1. Keep the list as paid, failed, and pending.
2. Let the function accept only those literals.
3. Add a new status in one place.

**Edges:** Without as const the array becomes an array of string.
:::

## Assignment

Write one small file yourself today and run it. Write a Result discriminated union and a take function that prints pay_1 as ok and a declined message as error. Match your output with the sample in this chapter. If a line differs, look at the check first and the value second. This is not an interview task from Razorpay. It is your practice, so do not invent a private number.

## Q&A

:::qa
How would you show a payment result as a union?
---
The direct answer is this. A normal decline is an expected result, so an object with ok false is better than a throw. pay_1 goes down the success branch. A small Razorpay scene makes the point concrete. declined goes down the error branch. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. The UI often treats a throw as a crash. It matters because a later review gets stuck on this part. ok true without an id is rejected. If that part is missing, the happy path still sounds fine and the review fails later. When the bank declines, show the message and do not crash the page.
:::

:::qa
What does an isPaid guard tell the checker?
---
The direct answer is this. A type guard returns a boolean, and after true the checker treats the value as the paid shape. pay_9 passes the guard. A small Razorpay scene makes the point concrete. A bank decline is rejected. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. A function that always returns true is not a guard. It matters because a later review gets stuck on this part. Read the id only after the guard. If that part is missing, the happy path still sounds fine and the review fails later. Say success only when ok is true and the id is a string.
:::

:::qa
How do you update a list you want to treat as readonly?
---
The direct answer is this. A copy builds a new list, the old list stays the same, and another screen is not surprised. before still prints a. A small Razorpay scene makes the point concrete. after prints a,b. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. push changes the old list itself. It matters because a later review gets stuck on this part. concat does not change the old array. If that part is missing, the happy path still sounds fine and the review fails later. When you add an item, build a new list with concat or spread.
:::

:::qa
When is customer.name safe if customer may be missing?
---
The direct answer is this. Optional chaining stops on a missing object and returns undefined instead of throwing. First see whether the object is there. A small Razorpay scene makes the point concrete. Then read the field. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. Chaining can also hide an error message you needed. It matters because a later review gets stuck on this part. Do not turn undefined into a name. If that part is missing, the happy path still sounds fine and the review fails later. When the customer is missing, show a placeholder.
:::

:::qa
How do you safely keep a payment status under a string key?
---
The direct answer is this. A record is a map from a string key to a value, and a missing key can be undefined. Keep the key as a string. A small Razorpay scene makes the point concrete. Keep the value as a status union. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. Any string can look like a valid key. It matters because a later review gets stuck on this part. Check that the key exists before you read it. If that part is missing, the happy path still sounds fine and the review fails later. When the key is missing, show an unknown status.
:::

:::qa
How do you stop a status list from widening?
---
The direct answer is this. as const keeps values at their exact literals, so paid does not widen into a plain string. Keep the list as paid, failed, and pending. A small Razorpay scene makes the point concrete. Let the function accept only those literals. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. Without as const the array becomes an array of string. It matters because a later review gets stuck on this part. Add a new status in one place. If that part is missing, the happy path still sounds fine and the review fails later. When you add a status, update both the list and the switch.
:::

