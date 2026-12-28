---
title: "Forms and actions"
slug: forms-and-actions
section: nextjs
code: js
description: "A server action runs on the server when the form submits. Name and amount are validated there. pending stops a double click. Success goes to a receipt."
tags: [nextjs, server-action, form, pending]
interview:
  prompt: "A checkout form uses a server action, but double-clicks create two orders and invalid amounts reach the database. In 90 seconds: where do validation, pending state, and idempotency live?"
  junior: "Server action runs on server when form submits. We validate name and amount there, and disable button while pending so double click is prevented."
  senior: "The action re-validates everything server-side because client checks are only UX; amounts are parsed and range-checked before any write. Pending state disables resubmit, but that is not a guarantee, so the order write carries an idempotency key to make retries safe. Errors return as field-level state, not thrown pages. Trade-off: server actions simplify wiring but blur the API boundary, so auth checks must be inside every action."
---

## Introduction

Start with the definition, then place it on a real screen. This definition is A server action. A server action is a function that runs on the server when a form is submitted, so the secret stays off the client and the input is checked again. A Razorpay form prints empty:name, empty:amount for 0, and ok:Asha:50 when both fields are usable. A browser required attribute is not enough. The action trims and rejects empty or non-positive amounts. While it runs, show pending and disable the button. On ok, go to a receipt so refresh does not pay twice. The js files below are concept models; the tsx files are real Next.js code. When you speak, keep the action separate from the browser check.

In review, hunt for this pattern first. The payment key is imported into the client form so it can call the bank directly. Anyone who loads the page can read the client bundle. Post the form to a server action that holds the key. Razorpay's sample returns ok or empty without putting a key in the browser. The form posts to a server action. The secret stays on the server.

## 1. Check on the server

### 1.1 Trim and amount

Validate again is the idea to name first. Read the form fields on the server, trim strings, and reject a missing name or an amount that is not a positive number. Razorpay prints empty:name, empty:amount, and ok:Asha:50. Spaces around Asha are trimmed before ok. Zero is not a payment. Return a small result the form can show. Do not throw for a blank name. When you speak, keep empty separate from ok.

Retire this slip before it becomes a habit. The action trusts the client and charges whatever string arrives. A request can skip the browser checks. Repeat the checks in the action. A Razorpay post of amount 0 should be empty:amount even if the button was forced. The server action validates again. The browser check is only early help.

This file is a concept model, not the real React or Next runtime. The server action trims name and amount and returns empty or ok. Read the print as a stand-in for the screen, because CI does not start the framework.

```js PayAction.js run
"use strict";
// concept-model: Node stand-in for a framework idea. This file is not the real React or Next runtime.
function pay(form) {
  const name = String(form.get("name") || "").trim();
  const amount = String(form.get("amount") || "").trim();
  if (!name) return "empty:name";
  if (!amount || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return "empty:amount";
  return "ok:" + name + ":" + amount;
}
console.log(pay(new Map()));
console.log(pay(new Map([["name", "Asha"], ["amount", "0"]])));
console.log(pay(new Map([["name", " Asha "], ["amount", "50"]])));
```

**Expected output**

```output
empty:name
empty:amount
ok:Asha:50
```

The tsx fences in this chapter are real Next.js App Router code for your own project, but CI here does not run Next, so they are not executed or verified by the build. The js fences are the runnable concept models, and their printed output is checked. The real action receives FormData, validates by hand (no schema library), returns an error state the form can show, and on success revalidates /orders and redirects to the receipt.

```tsx app/checkout/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export type PayState = { error: string | null };

export async function pay(
  _prevState: PayState,
  formData: FormData,
): Promise<PayState> {
  // Check the session and order ownership here, before charging.
  const rawName = formData.get("name");
  const rawAmount = formData.get("amount");
  const name = typeof rawName === "string" ? rawName.trim() : "";
  const amount = typeof rawAmount === "string" ? Number(rawAmount) : NaN;

  // Manual validation on the server; browser checks are only UX.
  if (!name) return { error: "Name is required." };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: "Amount must be a positive number." };
  }

  const res = await fetch("https://api.example.com/payments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // PAY_KEY has no NEXT_PUBLIC_ prefix, so it stays on the server.
      Authorization: `Bearer ${process.env.PAY_KEY}`,
    },
    body: JSON.stringify({ name, amount }),
  });
  if (!res.ok) return { error: "Payment failed. Please retry." };

  revalidatePath("/orders");
  redirect("/receipt");
}
```

### 1.2 The secret stays here

Give the picture a name before you touch the tools. The name is Keep the key. The action can use a server-only key. The form posts fields, not the key. Razorpay ok:Asha:50 does not include a secret in the printed result. If the key appears in the client bundle, a plain server module — not a 'use server' action file — was imported by a client component. Mark server-only modules so a client import fails the build. When you speak, keep the key separate from the fields.

Say the trap out loud so you can hear it. A plain server module with the key is imported into a use client button for convenience. That does pull server code toward the browser and can leak or break the build. Importing a use server action file into a client component is different and supported: the client gets a reference, and the action body and its key stay on the server. A Razorpay button should submit fields, not bundle the key. The secret stays inside the server action. The form only posts fields.

## 2. Pending

### 2.1 Three statuses

One case you can retell is enough to show that you understand Pending. While the action runs, the status is pending and the submit button is disabled. Error and ok are the endings. Razorpay prints pending, error:retry, and ok. Clear pending on both endings or the button stays dead. A client hook can read the form status. The action itself still returns the result. When you speak, keep pending separate from the ending.

Write the wrong move down, then replace it. The button stays enabled, so two clicks send two charges. The first request is still running when the second submit happens. Disable submit while pending. A Razorpay pay button should not charge 50 twice because it was double-clicked. I disable the button while the action is pending.

This file is a concept model, not the real React or Next runtime. An action can be pending, error, or ok, and the three are different. Read the print as a stand-in for the screen, because CI does not start the framework.

```js ActionStatus.js run
"use strict";
// concept-model: Node stand-in for a framework idea. This file is not the real React or Next runtime.
function label(status) {
  if (status === "pending") return "pending";
  if (status === "error") return "error:retry";
  if (status === "ok") return "ok";
  return "rejected";
}
console.log(label("pending"));
console.log(label("error"));
console.log(label("ok"));
```

**Expected output**

```output
pending
error:retry
ok
```

On the client, useActionState holds that error state and useFormStatus reads pending from inside the form, so only the submit button disables.

```tsx app/checkout/PayForm.tsx
"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { pay, type PayState } from "./actions";

const initialState: PayState = { error: null };

// useFormStatus must run in a child of the form it reads.
function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      {pending ? "Paying..." : "Pay"}
    </button>
  );
}

export function PayForm() {
  const [state, formAction] = useActionState(pay, initialState);
  return (
    <form action={formAction}>
      <label htmlFor="name">Name</label>
      <input id="name" name="name" required />
      <label htmlFor="amount">Amount</label>
      <input
        id="amount"
        name="amount"
        type="number"
        min="1"
        step="any"
        inputMode="decimal"
        required
      />
      {state.error ? <p role="alert">{state.error}</p> : null}
      <SubmitButton />
    </form>
  );
}
```

### 2.2 A receipt

Start with the definition, then place it on a real screen. This definition is Redirect after ok. After ok, redirect to a receipt page that is a GET, so refresh does not resubmit the payment. Razorpay ok:Asha:50 can become a receipt URL, not another post. On error, stay on the form and show error:retry so the user can fix the amount. This is the post-redirect-get pattern. The action posts. The receipt is a normal page. When you speak, keep the post separate from the receipt.

In review, hunt for this pattern first. Success leaves the form in place, and refresh pays again. The browser may repeat the last POST. Redirect to a GET receipt after ok. A Razorpay user who refreshes the receipt should see the same payment, not a new one. After ok I redirect to a receipt. After error I stay on the form.

## 3. A hidden id

### 3.1 The field is not a secret

Hidden field is the idea to name first. A hidden field carries an id the user did not type. It is not a secret. The server must check that this user may pay that id. A Razorpay form can post amount 50 and an order id, and the action looks up the order before charging. Never treat type=hidden as authorisation. The visible amount is still validated. A hidden id does not skip the empty checks. When you speak, keep a hidden id separate from a secret.

Retire this slip before it becomes a habit. The action charges the hidden order id without checking ownership. The user can edit the field in the request. Load the order on the server and confirm it belongs to this session. A Razorpay charge should not pay someone else's order because the hidden field said so. A hidden field is not a secret. I check the id on the server.

### 3.2 How to say it

Give the picture a name before you touch the tools. The name is The sentence. The form posts to a server action, the action validates, pending blocks a second click, and ok redirects to a receipt. Razorpay's two js model files show the field checks and the three statuses. Mention that the key stays on the server. Mention a hidden id is checked, not trusted. When you speak, keep the action separate from the receipt.

Say the trap out loud so you can hear it. The answer says the HTML form is enough security. The browser can be skipped. The action is the check that matters. Say the server validates, then pending, then the receipt. A Razorpay button without a server check can be forced to send amount 0. I validate on the server, show pending, and redirect to a receipt after ok.

## 4. One charge

### 4.1 An idempotency key

One case you can retell is enough to show that you understand Idempotency. An idempotency key lets the server treat a repeated post as the same payment, so a retry does not charge twice. A Razorpay retry of ok:Asha:50 with the same key should return the first receipt, not create another 50. The key is for one attempt. A new payment the user asks for gets a new key. Pending plus a key is stronger than pending alone, because the network can retry after the button is enabled. When you speak, keep the same key separate from a new key.

Write the wrong move down, then replace it. The key is the user name, so two different payments for Asha collapse into one. The name is not unique to the attempt. Use a random id created when the form opened, stored with that attempt. Razorpay should not refuse a second 50 for Asha later in the day because the key was her name. The idempotency key is unique to the attempt, not the customer name.

### 4.2 The model

Start with the definition, then place it on a real screen. This definition is The stand-in. The stand-in uses a Map with get. A real server action receives FormData. The checks are the same. PayAction.js and ActionStatus.js print the Razorpay lesson results. CI does not charge a card. The prints are labels. In the app, return an error state the form can render, then redirect on ok. When you speak, keep the model separate from a live charge.

In review, hunt for this pattern first. ok:Asha:50 is described as a real Razorpay payment id. It is a lesson label built from the name and the amount. Say the action could return ok after checks. Do not invent a payment. Razorpay is the picture of a pay form, not a quoted charge. The prints are lesson results for validation and status, not a live payment.

## Speak it

Shadowing means you hear a line and speak with it, a little behind the voice. Do not wait for the whole paragraph. Five to ten lines is one sitting. Say them at 0.75× first if you freeze, then at 1×.

:::speak
voice: en-US
line: A server action runs when the form submits. | The secret is not in the client bundle.
line: I validate the name and the amount again on the server. | A browser check alone is not enough.
line: Pending disables the button so a second click does not pay twice. | On error the button should open again.
line: After ok I redirect to a receipt so refresh does not pay again. | The receipt is a GET page.
line: A hidden id is not a secret. I check it on the server. | The user can change the field in the request.
line: Zero is not a payment. Empty name is not ok. | They are two different empty results.
:::

Checklist for this drill: pace (not a race), a pause at the comma, stress on the important word, no long umm, and the sound you usually swap. One note on the phone is enough. Then stop.

## Summary

- **1. Check on the server.** Validate again is the idea to name first. Read the form fields on the server, trim strings, and reject a missing name or an amount that is not a positive number. Razorpay prints empty:name, empty:amount, and ok:Asha:50. Spaces around Asha are trimmed before ok. Zero is not a payment. Return a small result the form can show. Do not throw for a blank name. When you speak, keep empty separate from ok.
- **2. Pending.** One case you can retell is enough to show that you understand Pending. While the action runs, the status is pending and the submit button is disabled. Error and ok are the endings. Razorpay prints pending, error:retry, and ok. Clear pending on both endings or the button stays dead. A client hook can read the form status. The action itself still returns the result. When you speak, keep pending separate from the ending.
- **3. A hidden id.** Hidden field is the idea to name first. A hidden field carries an id the user did not type. It is not a secret. The server must check that this user may pay that id. A Razorpay form can post amount 50 and an order id, and the action looks up the order before charging. Never treat type=hidden as authorisation. The visible amount is still validated. A hidden id does not skip the empty checks. When you speak, keep a hidden id separate from a secret.
- **4. One charge.** One case you can retell is enough to show that you understand Idempotency. An idempotency key lets the server treat a repeated post as the same payment, so a retry does not charge twice. A Razorpay retry of ok:Asha:50 with the same key should return the first receipt, not create another 50. The key is for one attempt. A new payment the user asks for gets a new key. Pending plus a key is stronger than pending alone, because the network can retry after the button is enabled. When you speak, keep the same key separate from a new key.
- **5. Edge.** Do not keep the action in the client bundle with a secret.

## Practice Questions

1. What is a server action?

:::answer
**Answer:** A server action is a function that runs on the server when the form submits, so the browser does not need the secret.

1. An empty form is empty:name.
2. Amount 0 is empty:amount.
3. Asha and 50 are ok.

**Edges:** Do not keep the action in the client bundle with a secret.
:::

2. Why show a pending status?

:::answer
**Answer:** pending means the request is running, and the button should be off so a second click does not go out.

1. pending is the first line.
2. error:retry offers a retry.
3. ok is success.

**Edges:** Leaving pending forever traps the user.
:::

3. What is the idea of useFormStatus?

:::answer
**Answer:** Form status tells you that this submit is pending, so the button can disable itself.

1. When status is pending, the button is off.
2. On ok or error, the button opens.
3. This is a client hook, used with the server action.

**Edges:** Do not mark the whole page pending.
:::

4. Where does validation run?

:::answer
**Answer:** A browser check is early feedback. The server action still trims and checks the amount.

1. empty:name is the server result.
2. Amount 0 is rejected.
3. A client check can be bypassed.

**Edges:** Do not trust only the HTML required attribute.
:::

5. When do you redirect?

:::answer
**Answer:** After success, go to a receipt page so a refresh does not send a second payment.

1. ok:Asha:50 is success.
2. A refresh can run the post again.
3. A receipt GET page is a safe refresh.

**Edges:** A redirect on error can lose the message.
:::

6. What does a hidden field hold?

:::answer
**Answer:** A hidden field holds an id the user does not type, such as an order id, and the server checks it again.

1. The user types the amount.
2. The id travels with the form.
3. The server does not accept the id without checking it.

**Edges:** Do not treat a hidden field as a secret. The user can see it.
:::

## Assignment

Write one small file yourself today and run it. Write a pay function that turns a blank name into empty:name and Asha with 50 into ok:Asha:50. Match your output with the sample in this chapter. If a line differs, look at the check first and the value second. This is not an interview task from Razorpay. It is your practice, so do not invent a private number.

## Q&A

:::qa
How does a form post call a function on the server?
---
The direct answer is this. A server action is a function that runs on the server when the form submits, so the browser does not need the secret. An empty form is empty:name. A small Razorpay scene makes the point concrete. Amount 0 is empty:amount. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. Do not keep the action in the client bundle with a secret. It matters because a later review gets stuck on this part. Asha and 50 are ok. If that part is missing, the happy path still sounds fine and the review fails later. When the payment runs on the server, use a server action.
:::

:::qa
Why can a double click create two payments?
---
The direct answer is this. pending means the request is running, and the button should be off so a second click does not go out. pending is the first line. A small Razorpay scene makes the point concrete. error:retry offers a retry. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. Leaving pending forever traps the user. It matters because a later review gets stuck on this part. ok is success. If that part is missing, the happy path still sounds fine and the review fails later. While the action runs, show pending and clear it when finished.
:::

:::qa
How does the button know the form is pending?
---
The direct answer is this. Form status tells you that this submit is pending, so the button can disable itself. When status is pending, the button is off. A small Razorpay scene makes the point concrete. On ok or error, the button opens. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. Do not mark the whole page pending. It matters because a later review gets stuck on this part. This is a client hook, used with the server action. If that part is missing, the happy path still sounds fine and the review fails later. When only the pay button is busy, read that form's status.
:::

:::qa
Why is a browser check alone not enough?
---
The direct answer is this. A browser check is early feedback. The server action still trims and checks the amount. empty:name is the server result. A small Razorpay scene makes the point concrete. Amount 0 is rejected. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. Do not trust only the HTML required attribute. It matters because a later review gets stuck on this part. A client check can be bypassed. If that part is missing, the happy path still sounds fine and the review fails later. When you write the action, validate again on the server.
:::

:::qa
Why not leave the same form up after success?
---
The direct answer is this. After success, go to a receipt page so a refresh does not send a second payment. ok:Asha:50 is success. A small Razorpay scene makes the point concrete. A refresh can run the post again. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. A redirect on error can lose the message. It matters because a later review gets stuck on this part. A receipt GET page is a safe refresh. If that part is missing, the happy path still sounds fine and the review fails later. When the payment is ok, show a receipt. On error, stay on the form.
:::

:::qa
How does an order id travel in the form?
---
The direct answer is this. A hidden field holds an id the user does not type, such as an order id, and the server checks it again. The user types the amount. A small Razorpay scene makes the point concrete. The id travels with the form. Stop there if the interviewer nods, and add the scene only when they ask for a case.

Name the edge as well. Do not treat a hidden field as a secret. The user can see it. It matters because a later review gets stuck on this part. The server does not accept the id without checking it. If that part is missing, the happy path still sounds fine and the review fails later. When you send an order id, verify it again on the server.
:::

