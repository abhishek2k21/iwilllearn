---
title: "Profiling"
slug: profiling
section: java-core
description: "Live JVM processes se CPU flame graphs aur heap dumps lene ke liye jps, jcmd, JFR, aur async-profiler (asprof) use karein."
tags: ["profiler", "jfr", "jcmd"]
code: none
template: concept
interview:
  prompt: "Production CPU is pegged and heap keeps growing. In 90 seconds: which tools do you reach for first, and how do you tell a CPU hotspot from a memory leak?"
  junior: "Restart with more heap and add logs to find slow method. Use jps to see process and maybe take heap dump. Flame graph shows memory and heap dump shows CPU, so check both."
  senior: "First jps/jcmd to get the real pid and Thread.print to see what threads are doing, then JFR or async-profiler for a CPU flame graph: wide frames are where samples burn, e.g. one method taking 60% width. For growth, a heap dump shows retained objects and dominators, not CPU. Trade-off: heap dumps pause and are huge, so capture one deliberately, and never guess or just raise heap, which only delays an OutOfMemoryError."
---

## Why it matters

Program slow ho to andaza lagana galat hota hai. Hum ek loop tez karne lagte hain, aur asal samay kisi aur method me ja raha hota hai. Profiling naap kar batata hai ki samay aur memory asal me kahan kharch ho rahe hain. Pehle naapo, phir theek karo.

### Pehle ye 3 baatein

- Method code ka ek naam wala hissa hai jo ek kaam karta hai.
- Loop ek kaam baar-baar chalata hai.
- Heap woh memory hai jahan object rehte hain.

## Definition

Profiling matlab chalte program ko naapna. Profiler woh tool hai jo naapta hai. Woh batata hai kaun sa method kitna CPU samay leta hai aur memory me kya bhara hai. CPU matlab processor, jo hisaab karta hai. Hotspot woh method hai jahan sabse zyada samay ja raha hai.

## How it works

Pehla step: sahi process dhoondo. Process matlab chal raha program. `jps` chalte Java program ki list aur unka pid deta hai. Pid process ka number hai. Phir `jcmd <pid> Thread.print` batata hai ki har thread abhi kya kar raha hai. Thread program ka alag chalne wala hissa hai. Bahut saare thread ek hi jagah atke dikhein, to wahi dikkat hai.

CPU ke liye flame graph banta hai. Flame graph ek tasveer hai jisme har method ek patti hai; patti jitni chaudi, samay utna zyada. Jo patti sabse chaudi hai, wahi hotspot hai. Yeh graph JFR ya async-profiler se banta hai. JFR matlab Java Flight Recorder, JVM ke andar ka naapne wala tool. Command kuch aisi hoti hai: `jcmd <pid> JFR.start`, phir `jcmd <pid> JFR.dump`. async-profiler ka command `asprof` hai.

Memory ke liye heap dump lete hain: `jcmd <pid> GC.heap_dump heap.hprof`. Heap dump memory ki tasveer hai: kaun se object kitni jagah rok rahe hain. Jo object sabse zyada jagah roke hai, use dominator kehte hain. Dhyan do: heap dump lete samay program kuch der rukta hai aur file bahut badi hoti hai. Isliye woh soch kar lo, baar-baar nahi.

CPU hotspot aur memory leak alag hain. Leak matlab memory bharte jana aur khali na hona. CPU zyada hai to flame graph dekho. Heap badhta ja raha hai to heap dump dekho. Sirf heap bada kar dena ilaaj nahi hai; woh sirf `OutOfMemoryError` ko der se laata hai.

Chhote method ki tezai naapni ho to `System.nanoTime()` wala loop galat jawab deta hai, kyunki JVM code ko garam karke tez karta hai. Is kaam ke liye JMH hai, jo sahi tareeke se naapta hai. Neeche wala program profiler ki ek soch dikhata hai: samples ginna. Sample matlab ek pal ki tasveer ki program us samay kahan tha. Jis method ke sample sabse zyada, samay wahi ja raha hai.

Farak ek nazar me:

| Dikkat | Kya dekho | Usse kya pata chalta hai |
|---|---|---|
| CPU zyada hai | JFR ya async-profiler ka flame graph | Sabse chaudi patti wala method hotspot hai, samay wahi ja raha hai |
| Heap badhta ja raha hai | Heap dump | Kaun se object sabse zyada jagah rok rahe hain, matlab dominator kaun hai |
| Thread atke lag rahe hain | `jcmd` se `Thread.print` | Har thread abhi kya kar raha hai aur kahan atka hai |
| Chhote method ki tezai naapni hai | JMH | Sahi naap milta hai, `System.nanoTime()` wala loop garam JVM ki wajah se galat jawab de sakta hai |

:::check
Q: Code optimize karne se pehle profiler kyun chalana chahiye?
- [x] Andaze se galat jagah theek ho sakti hai; profiler asal hotspot dikhata hai
- [ ] Profiler code khud tez kar deta hai
- [ ] Bina profiler ke Java chalta nahi
Why: Naapne se pata chalta hai samay asal me kahan ja raha hai; andaza aksar galat hota hai.
:::

## Example

Ab chhota program dekho. Yeh paanch sample me gin raha hai ki `Fee.add` kitni baar aaya. Profiler bhi aise hi gin kar hotspot dhoondta hai.

```java SampleCountDemo.java run
public class SampleCountDemo {
    public static void main(String[] args) {
        // chhota program, output neeche hai
        String[] samples = {"Fee.add", "Db.query", "Fee.add", "Fee.add", "Json.write"};
        int count = 0;
        for (String sample : samples) {
            if (sample.equals("Fee.add")) {
                count++;
            }
        }
        System.out.println("Fee.add samples=" + count);
        System.out.println("total=" + samples.length);
    }
}
```

```output
Fee.add samples=3
total=5
```

Har line ka matlab:

- `String[] samples = {"Fee.add", "Db.query", "Fee.add", "Fee.add", "Json.write"};` — paanch sample hain. Har sample batata hai us pal program kis method me tha.
- `int count = 0;` — ginti `0` se shuru hui.
- `for (String sample : samples) {` — har sample ek-ek karke aaya.
- `if (sample.equals("Fee.add")) { count++; }` — sample `Fee.add` ho to ginti ek badhi.
- `System.out.println("Fee.add samples=" + count);` — `Fee.add` teen baar aaya, isliye `Fee.add samples=3` print hua.
- `System.out.println("total=" + samples.length);` — kul sample paanch hain, isliye `total=5` print hua.

:::check
Q: Chhote method ki tezai naapne ke liye `System.nanoTime()` loop ki jagah JMH kyun use karte hain?
- [ ] JMH rang biranga hai
- [x] JVM garam hone aur code hatane se aam loop galat jawab deta hai; JMH sahi naapta hai
- [ ] `nanoTime` Java me hai hi nahi
Why: JMH warmup aur dead-code jaise asar sambhal kar sahi naap deta hai.
:::

## Common mistakes

- Andaze se optimize karna. Pehle profiler chalao, phir hotspot theek karo.
- Flame graph ko memory aur heap dump ko CPU samajhna. Ulta hai: flame graph CPU, heap dump memory.
- Heap bada karke leak chhupana. `OutOfMemoryError` sirf der se aayega.
- Production me baar-baar heap dump lena. Program rukta hai aur file badi hoti hai.
- Galat pid par command chalana. Pehle `jps` se sahi pid pakdo.

## Summary

- Profiling naap kar batata hai samay aur memory kahan ja rahe hain.
- `jps` se pid, `jcmd <pid> Thread.print` se thread ki haalat dekho.
- CPU ke liye JFR ya async-profiler ka flame graph; chaudi patti matlab hotspot.
- Memory ke liye heap dump; woh program rokta hai, soch kar lo.
- Chhote method ki naap ke liye JMH use karo, aam loop nahi.

## Practice

1. Khud try karo: samples `{"Db.query", "Fee.add", "Db.query"}` me `Db.query` ke sample gino aur `Db.query samples=2` print karo.

:::answer
```java CountSamples.java run
public class CountSamples {
    public static void main(String[] args) {
        // khud try wala program
        String[] samples = {"Db.query", "Fee.add", "Db.query"};
        int count = 0;
        for (String sample : samples) {
            if (sample.equals("Db.query")) {
                count++;
            }
        }
        System.out.println("Db.query samples=" + count);
    }
}
```

```output
Db.query samples=2
```

`Db.query` do baar aaya, isliye ginti `2` hui aur `Db.query samples=2` print hua.
:::

:::fix
Task: Sample counter ka reset bug theek karo taaki `Fee.add` ke saare sample gine jayein aur `Fee.add samples=3` print ho.
Hint: Loop ke andar wali `count = 0;` line hatao. Ginti loop se pehle ek baar shuru karo.
Why: Har chakkar me `count = 0` ginti mita deta hai, isliye aakhir me sirf aakhiri sample ka asar rehta hai.
Expected: Fee.add samples=3
Code:
public class FixProfiling {
  public static void main(String[] args) {
    String[] samples = {"Fee.add", "Db.query", "Fee.add", "Fee.add", "Json.write"};
    int count = 0;
    for (String sample : samples) {
      count = 0;
      if (sample.equals("Fee.add")) {
        count++;
      }
    }
    System.out.println("Fee.add samples=" + count);
  }
}
:::

## Interview Q&A

:::qa
CPU zyada hai to pehle kya karoge?
---
`jps` se pid lunga, `Thread.print` dekhunga, phir JFR ya async-profiler se flame graph bana kar chaudi patti wala hotspot dhoondunga.
:::

:::qa
Flame graph aur heap dump me kya farak hai?
---
Flame graph CPU samay dikhata hai. Heap dump memory dikhata hai: kaun se object kitni jagah rok rahe hain.
:::

:::qa
Heap badhta ja raha hai to kya heap bada kar dein?
---
Nahi. Woh sirf error der se laayega. Heap dump lekar dekho kaun sa object memory rok raha hai, phir leak theek karo.
:::
