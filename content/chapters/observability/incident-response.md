---
title: "Incident response"
slug: incident-response
section: observability
template: concept
code: java
description: "Severity levels, incident command roles, pehle mitigate karne ki discipline, aur communication cadence."
tags: [incident, severity, command, mitigate]
interview:
  prompt: "Checkout errors jump to 8 percent after a deploy and users are complaining. In 90 seconds: how do you run the first 15 minutes of this incident?"
  junior: "I will start debugging logs myself to find root cause quickly, then inform team once I know the fix."
  senior: "Declare early, set severity from measured user impact - 8 percent checkout errors is SEV2 in our policy, 40 percent SEV1 - name an incident commander to coordinate, not debug, and mitigate first with rollback while comms updates on a fixed cadence and a scribe keeps timeline. Trade-off: rollback may lose a feature but stops user harm before root cause is known. Guard: resolve only after error ratio stays healthy for a defined window, say 30 minutes."
---

## Why it matters

Jab checkout down ho toh ek chat mein paanch samajhdar logon ka paanch theories debug karna ek insaan ke coordinate karne se slow hota hai. Incident response woh discipline hai jo chaos ko roles, timeline aur pehle user recovery mein badalti hai. Asli job mein: aapka pehla SEV2, jahan jaldi declare karna aur root cause se pehle mitigate karna hi woh hai jo senior engineers asal mein judge karte hain.

## Definition

Ek analogy se shuru karte hain: aag lagne par ek commander hota hai, pehle log bahar nikale jaate hain, aag ki wajah baad mein dhoondhi jaati hai. Incident response bhi aisa hi hai: pehle mitigate karke users bachao, root cause uske baad.

**Incident** users ke liye ek unplanned disruption hai jise coordinated response chahiye. **Incident response** wahi coordination hai: declare karo, severity aur roles tay karo, mitigate karo, communicate karo, resolve karo, aur seekho. Example: checkout par error ratio 8% ho jata hai, aap SEV2 declare karte ho, deploy rollback karte ho, aur users recover ho jate hain isse pehle ki koi exact bug jaane.

## How it works

### Jaldi declare karo, severity impact se set karo

Declare karna sasta hai; der se declare karna mehnga hai. Severity user impact aur scope se set hoti hai, isse nahi ki bug kitna interesting hai, aur facts aane par use badhaya ya ghataaya ja sakta hai. Burn-rate page ek natural trigger hai: 99.9% SLO ke liye ek ghante tak 14.4× burn 30 din budget ka 2% kharch karta hai, jo incident ki jagah hai, jabki slow 3× burn impact badhne tak ticket hai. Jab do severities ke beech unsure ho toh zyada wali chuno; baad mein downgrade karne ki koi keemat nahi, lekin responders miss karne ki keemat minutes hai.

### Command roles

**Incident commander (IC)** coordination ka owner hota hai: severity, priorities, kaun kya karega, kab escalate karna hai, kab resolved declare karna hai. IC haathon se debug nahi karta; yahi alagav point hai. **Operations** responders technical kaam karte hain: mitigation, diagnosis, fixes. **Communications** users, support aur leadership ko fixed cadence par updates deta hai, taaki responders ko "koi update?" se roka na jaye. **Scribe** timeline rakhta hai: detection, declaration, har action aur har decision ke timestamps. Chhote incidents mein roles merge ho jate hain, lekin IC role phir bhi zor se named hona chahiye, aur lambe incidents mein IC ka handover summary ke saath explicit hota hai, chup-chaap gayab hona nahi.

### Pehle mitigate, root cause dusra

Goal ka order fixed hai: user harm roko, phir samjho. Rollback, traffic shift, feature-flag off, load shedding aur failover woh mitigations hain jinhe root cause nahi chahiye. Users ke budget jalte rehte hue debug karna samajhdar teams ki aam failure hai. Har action incident channel mein pehle ya hote hue announce hota hai, uske expected effect ke saath, taaki do log ulte fixes na lagayein. Resolution matlab user-facing metric recover hua aur tay window tak healthy raha, yeh nahi ki kisi ko lagta hai fix kaam kar gaya.

### Communication cadence

Updates clock par jate hain, achhi khabar hone par nahi. SEV1 har 30 minute mein internally aur status page par update kar sakta hai, SEV2 har ghante; exact cadence team policy hai, lekin chuppi kabhi policy nahi hai. Har update impact batata hai, kya kiya ja raha hai, aur agla update kab aayega. Jo pata hai woh kaho, jo nahi pata woh bhi, aur fix ka woh time promise mat karo jo tumhare control mein nahi hai. Resolution ke baad timeline aur decisions postmortem mein jate hain, isiliye scribe role matter karta hai.

### Trade-offs

| Row | SEV1 | SEV2 | SEV3 | SEV4 |
| --- | --- | --- | --- | --- |
| User impact | Core flow zyada users ke liye down | Major flow degraded ya partial outage | Minor flow ya chhota user group | Sirf cosmetic ya internal |
| Response | IC aur responders ko abhi page karo | Primary ko page karo, IC named | Working-hours response | Ticket queue |
| Comms | Status page, baar-baar updates | Internal updates, support ko pata ho | Team channel note | Ticket comment |
| Example | Checkout errors 40% par | Checkout errors 8% par | Ek report export fail ho raha hai | Admin page par galat label |
| Aam galti | Dhyaan se bachne ke liye der se declare karna | Chhota lagne par koi IC nahi | Use incident hi na samajhna | Chhoti baat par logon ko page karna |

Severity naape hue user impact se chuno; jab do levels ke beech atke ho toh zyada wala declare karo aur evidence se downgrade karo.

### Failure modes aur mitigations

**Koi declare nahi karta.** Har koi samajhta hai koi aur handle kar raha hai jabki impact badh raha hai. Mitigation: koi bhi declare kar sakta hai, declare karne ki tareef hoti hai, aur burn-rate pages khud incident channel kholte hain.

**IC haathon se debug karta hai.** Coordination ruk jata hai kyunki coordinator terminal mein hai. Mitigation: IC technical kaam delegate karta hai aur timeline, priorities aur comms chalata rehta hai.

**Root-cause ka khargosh-bil.** Ek ghante ki diagnosis jabki rollback minutes mein mitigate kar deta. Mitigation: runbook mein mitigation options pehle list hote hain, aur IC "harm kya rokega?" pehle poochta hai, "kyun toota?" baad mein.

**Chup comms.** Support aur users ko kuch sunai nahi deta aur woh responders ko bhar dete hain. Mitigation: named comms role, fixed update cadence, har message mein agle update ka time.

**Jaldi all-clear.** Metric ek baar girta hai aur incident band ho jata hai, phir errors wapas aa jate hain. Mitigation: resolution ke liye metric tay window tak healthy chahiye, saath mein watch period.

**Ulte fixes.** Do responders ek hi system ko ulti dishaon mein badalte hain. Mitigation: actions channel mein announce karo, IC wide-blast-radius changes approve karta hai.

## Example

Pehle outputs guess karo. Pehla program impact se severity classify karta hai; dusra incident clock padhta hai.

```java SeverityDemo.java run
// Severity from error ratio and share of users affected.
public class SeverityDemo {
    public static void main(String[] args) {
        double errorPercent = 8.0;
        double usersAffectedPercent = 60;
        String severity;
        if (errorPercent >= 25 && usersAffectedPercent >= 50) {
            severity = "SEV1";
        } else if (errorPercent >= 5) {
            severity = "SEV2";
        } else if (errorPercent >= 1) {
            severity = "SEV3";
        } else {
            severity = "SEV4";
        }
        System.out.printf("errors=%.1f%% users=%.0f%%%n",
            errorPercent, usersAffectedPercent);
        System.out.println("severity=" + severity);
        System.out.println("action=declare, name IC, mitigate first");
    }
}
```

**Expected output** (hand-traced; build is program ko chalata hai)

```output
errors=8.0% users=60%
severity=SEV2
action=declare, name IC, mitigate first
```

```java IncidentClockDemo.java run
// Detection, declaration, mitigation, resolution in minutes.
public class IncidentClockDemo {
    public static void main(String[] args) {
        int detectedAt = 12;    // minutes after impact began
        int declaredAt = 15;
        int mitigatedAt = 38;
        int resolvedAt = 55;
        System.out.println("time to detect=" + detectedAt + " min");
        System.out.println("detect to declare="
            + (declaredAt - detectedAt) + " min");
        System.out.println("declare to mitigate="
            + (mitigatedAt - declaredAt) + " min");
        System.out.println("total impact=" + resolvedAt + " min");
    }
}
```

**Expected output** (hand-traced; build is program ko chalata hai)

```output
time to detect=12 min
detect to declare=3 min
declare to mitigate=23 min
total impact=55 min
```

Dry run: 8% errors 25% SEV1 line se neeche hai lekin 5% SEV2 line se upar hai, isliye 60% users affected hone par bhi yeh SEV2 hai; level impact tay karta hai, mehnat nahi. Clock par detection mein 12 minute lage, declaration mein 3 aur, aur mitigation declaration ke 23 minute baad aaya, kul 55 minute impact ke saath. Sudhaar ke targets khud likh jate hain: tez detection, aur ek runbook jo declare-to-mitigate ko chhota kare.

## Common mistakes

- Pakka hone ka intezaar karke declare karna, jabki user impact aur budget burn badh raha hai.
- Severity bug kitna mushkil dikhta hai isse set karna, naape hue user impact se nahi.
- Incident commander ka haathon se debug karna jabki coordination aur comms ruke hain.
- Rollback ya traffic shift jaise mitigation se pehle root cause ke peeche bhaagna.
- Koi fixed comms cadence nahi, isliye stakeholders updates ke liye responders ko rokte hain.
- Healthy window ki jagah ek achhe data point par resolved declare karna.

## Summary

- **Jaldi declare karo.** Koi bhi declare kar sakta hai; severities ke beech atke ho toh zyada wali chuno aur evidence se downgrade karo.
- **Severity impact hai.** Is policy mein aath percent checkout errors SEV2 hai; zyada users ke liye chaalis percent SEV1 hai.
- **Roles karne ko coordinate karne se alag rakhte hain.** IC coordinate karta hai, operations mitigate karta hai, comms clock par update karta hai, scribe timeline rakhta hai.
- **Root cause se pehle mitigate karo.** Rollback aur traffic shift pehle harm rokte hain; samajh baad mein aati hai.
- **Clock naapo.** Detect karne ke baarah minute aur declare se mitigate tak 23 woh numbers hain jinhe postmortem sudhaarta hai.

Aage postmortems chapter is timeline ko un fixes mein badlega jo repeat rokte hain.

## Practice

1. Checkout errors 30% ho jate hain aur 80% users affected hain. Example program ke severity rules se yeh kaunsi severity hai, aur pehle teen actions kya hain?

:::answer
Errors 30% par 25% line paar karte hain aur 80% users affected hain, isliye yeh SEV1 hai. Pehle actions: declare karo aur incident commander named karo, rollback ya traffic shift jaise mitigation shuru karo, aur impact aur agle update ke time ke saath pehla status update bhejo.
:::

2. Impact minute 0 par shuru hota hai, detection minute 20 par, declaration minute 35 par, mitigation minute 50 par. Time to detect, detect-to-declare aur declare-to-mitigate kitna hai, aur kaunsa gap sabse chinta wala hai?

:::answer
Time to detect 20 minute hai, detect-to-declare 15 minute hai, aur declare-to-mitigate 15 minute hai. 15 minute ka declaration gap sabse chinta wala hai kyunki team ko pata tha phir bhi coordinate nahi kiya; declare karne mein minutes lagne chahiye, pandrah minute nahi.
:::

## Interview Q&A

:::qa
Apna incident response samjhao.
---
Say: "Main jaldi declare karta hoon, severity user impact se set karta hoon, aur ek incident commander named karta hoon jo debug karne ki jagah coordinate karta hai. Operations pehle mitigate karta hai, jaise rollback, jabki comms stakeholders ko fixed cadence par update karta hai aur scribe timeline rakhta hai. Resolution ke liye metric tay window tak healthy chahiye."
:::

:::qa
Severity kaise set karte ho?
---
Say: "Naape hue user impact aur scope se, bug ki mushkil se nahi. Hamari policy mein aath percent checkout errors SEV2 tha aur zyada users ke liye chaalis percent SEV1. Jab do levels ke beech atka hoon toh zyada wala declare karta hoon aur evidence se downgrade karta hoon, kyunki responders miss karna extra responders se mehnga hai."
:::

:::qa
Root cause dhoondhne se pehle mitigate kyun?
---
Say: "Kyunki jab hum debug karte hain tab users aur error budget jalte rehte hain. Rollback, traffic shift ya feature flag bina poori wajah jaane harm rok deta hai. Jab metric recover ho jaye aur healthy rahe, tab hum logs aur traces se diagnose karte hain aur timeline ko postmortem mein daalte hain."
:::

:::qa
Incident commander asal mein karta kya hai?
---
Say: "IC severity, priorities, role assignment, escalation aur resolved declare karne ke decision ka owner hota hai. Woh haathon se debug nahi karta, kyunki jab coordinator terminal mein hota hai toh coordination ruk jata hai. Lambe incidents mein IC summary ke saath saaf taur par handover karta hai."
:::
