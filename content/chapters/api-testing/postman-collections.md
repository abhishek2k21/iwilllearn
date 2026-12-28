---
title: "Postman Collections"
slug: postman-collections
section: api-testing
description: "Collection requests ki named list hai. Folder ek job ko group karta hai, aur uska order default run order hai."
tags: ["postman", "collection"]
code: java
template: concept
interview:
  prompt: "A teammate cannot run your Postman requests in the right order. In 90 seconds: how do you structure a collection so login, create, and verify run repeatably for anyone?"
  junior: "I will save all requests in one collection and share it. They can run requests one by one in the order I tell them on call."
  senior: "I group by job into folders, because folder order is the default run order: auth first, then create, then read-back, with ids passed through collection or environment variables instead of copy-paste. Each request carries its own tests so a green run means assertions passed, not just calls sent. Secrets stay out of the collection JSON and out of exported environment initial values, because either file can leak a token when shared."
---

## Why it matters

Teen requests alag files mein gum ho jaati hain jab unka ek shared naam na ho. Create, read, aur delete ek hi card job hain, phir bhi order likhe bina delete pehle chal sakta hai. Collection us list ka naam hai, aur folder us ek job ko ek saath rakhta hai. Folder ka order default run order hai, kyunki runner upar se neeche chalta hai, jab tak aap runner mein order badlo ya script se agli request chuno. Asli job mein delete create se pehle aa jaaye to hatane ke liye card hota hi nahi, isliye check reject kehta hai.

## Definition

Collection requests ki named list hai. English mein ise collection kehte hain. Folder us list ke andar ek job ka group hai. Is page pe collection ka naam desk-cards hai, aur folder ka naam cards hai. Us folder mein teen requests hain: create, read, phir delete. Order wahi hai jo default mein chalta hai. Delete create se pehle ho to result reject hai, kyunki card abhi bana hi nahi. Chhota example: pehli line create hai, doosri read hai, teesri delete hai. Doosra program delete ko pehle rakh kar reject print karta hai. Yeh list ek model hai. Postman ki window yahan nahi khulti.

## How it works

### Naam list ko ghar deta hai

Bina naam ke teen requests teen alag notes hain. Koi doosra tester nahi jaanta ki yeh ek job hai. Collection ka naam desk-cards unhe ek list mein baandhta hai. Naam behaviour se aata hai, request1 se nahi, kyunki request1 yeh nahi kehta ki card banta hai ya hataata hai. Create card banata hai. Read usi card ko padhta hai. Delete usi card ko hataata hai. Teen naam ek folder mein hain, kyunki teenon ek job hain. Doosra job, jaise login, alag folder maangta hai. Ek folder mein do jobs mila doge to order ka matlab khatam ho jaata hai. Reader ko pata nahi chalta kaun si line kis kaam ki hai.

Collection test plan nahi hai. Plan yeh kehta hai ki is round mein kaun sa folder chalega. Collection woh requests hain. Dono ko ek shabd mat do. Plan mein poori JSON mat chipkao. Naam kaafi hai. JSON shape neeche example hai, run nahi.

### Folder ka order default run order hai

Runner folder ko default mein upar se neeche padhta hai. Koi hidden sort nahi hai, par runner mein aap order badal sakte ho aur script `pm.execution.setNextRequest` se agli request chun sakti hai. Array mein pehla naam pehle chalta hai. Isliye create, read, delete likhna hi order likhna hai. Read create ke baad hai, kyunki id create se aati hai. Delete aakhir mein hai, kyunki card pehle banna chahiye, phir hatna. Delete ko upar khinch doge to agli run pehle delete karegi. Hatane ke liye card nahi hai. Check do naam dekhta hai. Pehla delete ho aur doosra create ho to method reject lautaata hai. Yeh network ka jawab nahi hai. Yeh order ka faisla hai, jo har machine pe same rehta hai.

Sahi order pe method ok lauta sakta hai. Program woh line print nahi karta, kyunki sawal galat order ka hai. Aap ok tab expect karo jab create pehle ho. Reject tab expect karo jab delete pehle ho. Dono results ek hi method mein hain, taaki rule ek jagah rahe. Output mein sirf reject hai, kyunki wahi case chalaya gaya hai.

### JSON shape example hai, call nahi

Neeche ki JSON collection ka chhota shape hai. `info.name` list ka naam hai aur `info.schema` format ka version batata hai, jo import ke liye chahiye. Bahar wala `item` folder hai. Andar wale teen items requests hain, kyunki har ek ke paas `request` hai; sirf `name` wala item request nahi banta. Yahi order file mein likha hai. Postman is file ko yahan import nahi karti. Shape isliye dikhai hai taaki aap naam aur order ko file mein dekh sako, sirf Java array mein nahi. Response ka check agle chapter mein aayega. Yahan ghar hai, check nahi.

Ek akeli saved request order yaad nahi rakhti. Create ko alag save karo, read ko alag, aur delete ko alag, to agli baar koi bhi pehle chal sakta hai. Folder isliye hai kyunki teen calls ka sequence ek jagah likha rehta hai. Sequence tootne pe doosra case pehle case ka card nahi dekh pata. Yahi wajah hai ki delete pehle reject hai. Collection ka naam desk-cards sirf list ko bulata hai. Woh yeh nahi kehta ki card bana ya nahi. Naam dhoondhne ke liye hai. Order chalane ke liye hai. Dono ko ek line mein mat likho, warna reader naam ko result samajh baithta hai.

```json
{
  "info": {
    "name": "desk-cards",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "cards",
      "item": [
        { "name": "create", "request": { "method": "POST", "header": [], "url": { "raw": "https://example.com/cards", "protocol": "https", "host": ["example", "com"], "path": ["cards"] } } },
        { "name": "read", "request": { "method": "GET", "header": [], "url": { "raw": "https://example.com/cards/1", "protocol": "https", "host": ["example", "com"], "path": ["cards", "1"] } } },
        { "name": "delete", "request": { "method": "DELETE", "header": [], "url": { "raw": "https://example.com/cards/1", "protocol": "https", "host": ["example", "com"], "path": ["cards", "1"] } } }
      ]
    }
  ]
}
```

Read request ka shape alag hai. Method GET hai aur url card 1 hai.

```json
{
  "name": "read",
  "request": {
    "method": "GET",
    "header": [],
    "url": {
      "raw": "https://example.com/cards/1",
      "protocol": "https",
      "host": ["example", "com"],
      "path": ["cards", "1"]
    }
  }
}
```

| | Collection | Folder |
| --- | --- | --- |
| Kya hai | Requests ki named list | Ek job ke requests ka group |
| Syntax | `info.name` desk-cards | Andar create, read, delete |
| Kab use karo | Jab poori list ka naam chahiye | Jab ek job ka order chalana ho |
| Speed ya memory | Ek chhoti JSON file | Teen naam, order likha hua |
| Common pitfall | Naam ko check samajh lena | Delete ko create se pehle rakhna |

Order ke liye folder chuno, kyunki folder ka order hi default run order hai. Collection us list ka naam hai, check nahi.

## Example

Pehla program folder ke teen naam print karta hai. Output se pehle guess karo: kaun sa naam pehle aayega, aur kaun sa aakhir mein.

```java RequestNames.java run
public class RequestNames {
    public static void main(String[] args) {
        // a folder runs create, then read, then delete
        String[] names = {"create", "read", "delete"};
        for (String name : names) {
            System.out.println(name);
        }
    }
}
```

**Expected output**

```output
create
read
delete
```

Pehli line create hai, kyunki card pehle banta hai. Doosri read hai, kyunki id create ke baad aati hai. Teesri delete hai, kyunki card baad mein hataata hai. Array ka order hi default run order hai.

Doosra program delete ko create se pehle rakhta hai. Output se pehle guess karo: ok aayega ya reject.

```java DeleteFirst.java run
public class DeleteFirst {
    static String check(String first, String second) {
        if (first.equals("delete") && second.equals("create")) {
            return "reject";
        }
        return "ok";
    }

    public static void main(String[] args) {
        // delete before create has no card to remove
        System.out.println(check("delete", "create"));
    }
}
```

**Expected output**

```output
reject
```

Pehla naam delete hai aur doosra create hai, isliye method reject lautaata hai. Hatane ke liye card abhi nahi bana. Sahi order create phir delete hota, aur woh call yahan nahi hai. Postman ki window nahi khuli.

Khud try karo. Folder ka order delete, phir create ho. Check kya print karega, aur create pehle ho to rule kya kehta hai?

:::answer
Delete pehle ho to print reject hai, kyunki card bana hi nahi. Create pehle ho to wahi method ok lautaata hai, kyunki delete ke paas hatane ke liye card hota hai. Program sirf reject wala call chalata hai.
:::

## Common mistakes

- Collection ke naam ko test maan lena. Naam list hai, status ka check nahi.
- Delete ko folder ke upar rakhna, phir bhi pass expect karna.
- Requests ko request1, request2 naam dena, kyunki naam kaam nahi batata.
- JSON ko live run samajhna. Yeh shape hai. Postman yahan nahi chalti.
- Do jobs ko ek folder mein mila dena, taaki order ka matlab khatam ho jaaye.

## Summary

- **Collection.** Yeh requests ki named list hai. Is page pe naam desk-cards hai.
- **Folder.** Folder ek job ko group karta hai. Cards job mein teen requests hain.
- **Order.** Folder ka order default run order hai. Create, phir read, phir delete.
- **Reject.** Delete create se pehle ho to card nahi hota, isliye check reject kehta hai.
- **Shape.** Chhoti JSON naam aur order dikhati hai.

Agla chapter Postman Tests hai. Wahan request pe status aur name ka script check aata hai.

## Practice

1. Folder ke teen naam kis order mein print hote hain, aur read beech mein kyun hai?

:::answer
Order create, read, delete hai. Create card banata hai. Read usi card ko padhta hai, isliye beech mein hai. Delete aakhir mein hai, kyunki card pehle banna chahiye. Array ka order hi default run order hai.
:::

2. Delete create se pehle ho to kya print hota hai, aur wajah kya hai?

:::answer
Print reject hai. Delete ko hatane ke liye card chahiye, aur create abhi chala hi nahi. Method do naam compare karti hai. Yeh server ka jawab nahi hai.
:::

## Interview Q&A

:::qa
Postman collection kya hai?
---
Collection requests ki named list hai. Is page pe naam desk-cards hai. Yeh test plan nahi hai, aur yeh status ka check bhi nahi hai. Plan yeh kehta hai ki kaun sa folder chalega. Collection woh requests rakhti hai jinhe aap ek naam se bulata ho.
:::

:::qa
Folder ek job ko kaise group karta hai?
---
Folder ek job ke requests ko ek saath rakhta hai. Cards folder mein create, read, aur delete hain. Doosra job alag folder maangta hai. Ek folder mein do jobs mila doge to order ka matlab khatam ho jaata hai, kyunki reader ko pata nahi chalta kaun si line kis kaam ki hai.
:::

:::qa
Folder ka order default run order kyun hai?
---
Runner list ko default mein upar se neeche padhta hai. Koi hidden sort nahi hai, par runner mein order badal sakta hai aur script agli request chun sakti hai. Create pehle hai kyunki card banta hai. Read baad mein hai kyunki id create se aati hai. Delete aakhir mein hai kyunki card pehle banna chahiye. Delete upar ho to agli run pehle delete karti hai.
:::

:::qa
Request JSON mein method aur url kyun likhte ho?
---
Folder ka naam list ko bulata hai. Woh yeh nahi kehta ki call GET hai ya path `/cards/1` hai. Request ke andar method aur url likhe rehte hain, isliye doosra insaan wahi card padh sakta hai. Sirf naam read kaafi nahi hai, kyunki naam behaviour nahi batata.
:::
