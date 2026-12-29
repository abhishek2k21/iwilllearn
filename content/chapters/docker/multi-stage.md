---
title: "Multi-stage Builds"
slug: multi-stage
section: docker
description: "Build stage mein JDK rehta hai. Final stage sirf jar aur JRE copy karti hai, compiler nahi."
tags: ["docker", "multi-stage", "dockerfile"]
code: none
template: concept
interview:
  prompt: "Your Spring Boot image is 800 MB with JDK, Maven and source inside. In 90 seconds: how does a multi-stage build shrink it and what must not leak?"
  junior: "Delete Maven files at end of Dockerfile in a RUN rm step. Final image will not contain them then."
  senior: "Two FROM lines are two images: build stage holds JDK and Maven, final stage starts from JRE and COPY --from=build takes only the jar, so compiler, source and .m2 never enter final history; deleting in a later layer would still ship them below. Size drops from about 800 MB toward JRE plus jar, and attack surface shrinks. Trade-off: build complexity and exact jar path must match finalName. Guard: verify with --target build, run final as non-root, and tag only the last stage for production."
---

## Why it matters

Ek single-stage JDK image compiler, source code, aur Maven cache ko production container mein chhod deti hai, jisse image ka size badhta hai aur extra tools andar reh jaate hain. Interviews mein do `FROM` instructions aur `COPY --from` ke baare mein pucha jaata hai. Asli job mein build stage app ko compile karti hai aur final stage sirf jar chalati hai. Final image ki `docker history` mein `mvn` nahi dikhna chahiye, kyunki compiler runtime par nahi chahiye hota. Is chapter mein hum in do alag image stacks ko samjhenge.

## Definition

Ek analogy se shuru karte hain: khana kitchen mein banta hai, lekin dining table par sirf plate jaati hai — chulha aur bartan kitchen mein hi rehte hain. Multi-stage build bhi aisa hi hai: compiler build stage mein rehta hai, final image mein sirf jar jaata hai.

Multi-stage Dockerfile mein ek se zyada `FROM` instructions hoti hain. English mein isko multi-stage build kehte hain. Pehla stage build karta hai aur usme JDK, Maven, aur source code ho sakte hain, jabki aakhri `FROM` ek nayi image shuru karta hai jisme aksar sirf JRE hota hai. `COPY --from=build` purane stage se sirf jar copy karta hai, isliye jo aap copy nahi karte woh final image mein nahi jaata (stage ka naam `AS build` se milta hai).

Ek chhota example dekhein: pehle `FROM eclipse-temurin:21-jdk AS build`, phir `FROM eclipse-temurin:21-jre`, aur phir `COPY --from=build /src/target/app.jar app.jar`. Doosra `FROM` pehle ke upar layer nahi jodta, balki ek naya stack shuru karta hai.

## How it works

### Do FROM, do alag images

`FROM eclipse-temurin:21-jdk AS build` pehli image shuru karta hai, aur iske baad ki `COPY` aur `RUN` isi stage ka hissa hoti hain jab tak agla `FROM` na aa jaaye. Doosra `FROM eclipse-temurin:21-jre` ek nayi khaali image shuru karta hai—purani stage ki files apne aap nahi aatin, sirf `COPY --from` unhe laata hai. Log aksar sochte hain ki doosra `FROM` pehle ke upar layers jodta hai, jo galat hai; agar final image ki history mein Maven dikhe, to aapne use final stage mein install kiya hai ya galat stage copy ki hai.

`docker build --target build` sirf build stage par ruk jaata hai, jo yeh check karne ke liye kaam aata hai ki jar bani ya nahi. Bina `--target` ke build aakhri stage ko tag karta hai. `--target build` ko kabhi production tag `demo-api:1` mat dijiye, warna aap JDK wali badi image chala denge; debug ke liye alag tag rakhein jaise `demo-api:build`. Bina naam ke stage number bhi use ho sakta hai (`0` pehla stage), par naam padhne mein saaf rehta hai.

`COPY --from=build /src/target/app.jar app.jar` build stage ke output se final `/app` mein jar laata hai. Agar path galat ho to build "no such file" error ke saath fail hoti hai—Maven ka output tabhi `app.jar` hota hai jab `pom.xml` mein `finalName` `app` set ho. Sirf fat jar ka path copy karein, source tree, tests, ya `.m2` cache nahi (`COPY --from=build /src /app` poora source folder le aayega).

### Cache stage ke andar bhi chalti hai

Multi-stage builds layer caching ko khatam nahi karte. Build stage ke andar wahi order rakhein: pehle `pom.xml`, phir dependency download, aur aakhir mein `src`, taaki source edit par Maven download dubara na chale. Final stage ki `COPY --from` tab invalidate hoti hai jab jar badle, jo bilkul sahi hai. Agar aap build stage mein `COPY . .` pehle likh dein to har edit poori dependency layer tod dega—multi-stage sirf tools hataata hai, galat cache order ko nahi bachata.

Kyunki final stage build stage par depend karti hai, isliye jar banne ke baad hi copy chalti hai; agar build stage fail ho jaaye to final `COPY` tak baat pahunchti hi nahi. Isse magic parallelism ke bajay ek dependency graph ki tarah samjhein.

Final stage mein `useradd` aur `chown` jar copy hone ke baad chalte hain, aur uske baad `USER appuser` aata hai. Build stage root reh sakta hai kyunki woh sirf compile karta hai, jabki final stage non-root hona chahiye. Project ke andar pinned `./mvnw` wrapper use karna seedha aur safe hai, `EXPOSE 8080` port document karta hai, aur exec-form `ENTRYPOINT` Java ko PID 1 banata hai.

### Kya copy nahi karna chahiye

Build stage tests chala sakti hai, lekin final image mein test classes ka koi kaam nahi hota isliye unhe copy mat karein. (Is example mein `-DskipTests` sirf snippet ko chhota rakhne ke liye hai, production pipeline ka rule nahi—interview mein batayein ki tests build ya CI mein chalte hain aur final artifact mein nahi jaate.) Isi tarah `.m2` folder mein Maven ke downloaded jars hote hain, jo build stage ke cache ke liye useful hain par final image mein bekaar size badhate hain.

Private repo ka password `ARG` se Dockerfile mein likhna history mein leak chhod sakta hai, isliye sample public dependencies maanta hai aur token file mein nahi rakhta. Final stage ka `ENV` sirf `APP_MODE` jaisa non-secret rakhein aur runtime password `docker run -e` se pass karein—multi-stage galat `ENV` ko apne aap nahi hataata kyunki dono stages alag images hain.

`docker history demo-api:1` mein aapko `COPY app.jar` aur `USER` dikhna chahiye, `mvn` nahi. Size zero nahi hogi kyunki JRE khud badi hoti hai, lekin compiler ab gayab hai; jab tak aapne chhoti base test na ki ho, Debian-based Temurin hi rakhein (distroless mein shell nahi hota aur Alpine par musl ki wajah se Java kabhi-kabhi ajeeb fail kar sakta hai). Agar jar missing hai to `COPY` fail karega, isliye pehle `--target build` se path confirm karein aur production run par entrypoint override na chhodein (yeh page `docker build` nahi chalata).

### JRE ya distroless, aur size ki bachat

Sample numbers lo: agar build stage JDK, Maven, source, aur cache ke saath `700MB` hai, aur final stage `190MB` JRE plus `18MB` jar hai, to ship hone wali image `208MB` ki hogi. Bachat `700 - 208 = 492MB` hai, lagbhag 70 percent, aur yeh bachat baad ki layer mein file delete karne se nahi aati; woh layers final image mein aati hi nahi hain.

Distroless final image ek kadam aur aage jaati hai: usme runtime aur tumhari jar hoti hai, lekin shell nahi, package manager nahi, aur `useradd` bhi nahi. Isse attacker ke kaam ke tools hat jaate hain, lekin tum `docker exec ... sh` wali debugging bhi kho dete ho, isliye logs aur `inspect` par nirbhar rehna padta hai. Distroless mein numeric `USER 10001` likhte hain kyunki wahan naam banane ke liye user database hi nahi hota. Seekhte time plain JRE image choose karo, kyunki shell debugging mein madad karta hai; distroless tab choose karo jab team sirf logs se debug karne ko taiyaar ho. Alpine bhi chhoti hai, lekin woh glibc ki jagah musl libc use karti hai, isliye ship karne se pehle apna Java app us par test karo.

| | Single-stage JDK | Multi-stage final |
| --- | --- | --- |
| Kya hai | Ek `FROM`, compiler final mein | Build stage alag, final sirf runtime |
| Syntax | `FROM eclipse-temurin:21-jdk` | Do `FROM`, `COPY --from=build` |
| Kab use karo | Chhota demo jisme tools andar chahiye | Jo image aap chalate ho |
| Speed ya memory | JDK, source, aur cache image mein rehte hain | Final mein jar aur JRE, compiler nahi |
| Common pitfall | `javac` production mein chhod dena | `COPY --from` se poora `/src` le aana |

Final stage choose karo jab image chalegi, kyunki compiler aur Maven cache runtime ko chahiye nahi aur image ko bada karte hain.

## Example

Do `FROM` hain. Final image mein Maven nahi aata. `skipTests` is example ki limitation hai, production pipeline ka rule nahi. `app.jar` ka naam `pom` ke `finalName` pe depend karta hai.

```dockerfile Dockerfile
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY pom.xml pom.xml
COPY mvnw mvnw
COPY .mvn .mvn
RUN ./mvnw -q dependency:go-offline
COPY src src
RUN ./mvnw -q -DskipTests package
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /src/target/app.jar app.jar
RUN useradd --uid 10001 --create-home --shell /usr/sbin/nologin appuser && chown appuser:appuser /app/app.jar
USER appuser
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
```

Final history mein `mvn` nahi hona chahiye. Sizes example hain.

```bash history-final.sh
docker history demo-api:1
```

Neeche ka output sample hai.

```output
IMAGE          CREATED BY                                      SIZE
abc123def456   ENTRYPOINT ["java" "-jar" "app.jar"]            0B
789abc012def   USER appuser                                     0B
456789abcdef   COPY --from=build /src/target/app.jar app.jar    18MB
```

Dockerfile do stacks dikhati hai. History sirf final ki layers dikhati hai. Yeh page build nahi karti.

Khud try karo. Doosra `FROM` pehli stage ki files apne aap kyun nahi lata, aur `--target build` production tag kyun nahi hai?

:::answer
Doosra `FROM` naya stack hai. Sirf `COPY --from` file lata hai. `--target build` JDK wali stage pe rukta hai. Use `demo-api:1` mat do. Final tag aakhri stage pe lagao, jisme JRE aur jar hon.
:::

Is repo ke `api/` backend ka asal Dockerfile neeche hai — Maven build stage alag (source aur `.m2` cache wahin chhoot jaate hain), aur runtime stage sirf compiled jar ko non-root user ke saath chalata hai.

:::code-ref api/Dockerfile#L4-L25 "AS build"

## Common mistakes

- Doosre `FROM` ko pehli stage ka stack samajhna. Woh nayi image hai. Files `COPY --from` se aati hain.
- `COPY --from=build /src /app` likhna. Poora source aur cache final mein chala jaata hai. Sirf jar ka path likho.
- `--target build` ko production tag de dena. Aap JDK wali badi image chala doge.
- Build stage mein `COPY . .` pehle rakhna. Multi-stage cache order ko nahi bachata. `pom` pehle, source baad.
- Final stage mein password `ENV` likhna. Multi-stage secret ko apne aap nahi hataata. Runtime `-e` use karo.

## Summary

- **Do stacks.** Har `FROM` nayi image hai. Naam `AS build` se milta hai. Number `0` pehla stage hai.
- **COPY --from.** Sirf woh path aata hai jo aap likho. Jar lo. Source, tests, aur `.m2` mat lo.
- **Cache.** Stage ke andar bhi stable file pehle. Source edit dependency download ko nahi chhedti.
- **Final.** JRE, non-root `USER`, exec-form `ENTRYPOINT`. History mein `mvn` nahi dikhna chahiye.
- **Target.** `--target build` debug hai. Production tag aakhri stage pe lagao.

Agle chapter Debugging Containers mein aap logs, exit code, aur `OOMKilled` padhoge.

## Practice

1. Final image mein `mvn` kyun nahi dikhna chahiye?

:::answer
`mvn` build stage mein chalta hai. Final `FROM` nayi JRE image hai. `COPY --from` sirf `app.jar` lata hai. Compiler, source, aur `.m2` copy nahi hote. `docker history demo-api:1` pe `COPY app.jar` aur `USER` dikhte hain. Agar `mvn` dikhe to aapne use final stage mein install kiya, ya bahut wide `COPY` kiya. `--target build` ko production tag mat do.
:::

2. Source edit har baar dependency download kyun chala sakti hai, multi-stage ke baad bhi?

:::answer
Cache stage ke andar ka order dekhti hai. `COPY . .` pehle ho to har file change dependency layer todti hai. Pehle `pom.xml`, phir dependency goal, phir `COPY src`. Final `COPY --from` tab tut-ti hai jab jar badle. Multi-stage tools hataata hai. Woh galat order ko nahi bachata. `.git` ko ignore karo, warna context har commit badalta hai.
:::

## Interview Q&A

:::qa
Multi-stage build kya bachata hai?
---
Do `FROM` do images hain. Build stage JDK aur Maven rakhti hai. Final stage JRE se start hoti hai aur `COPY --from` sirf jar leti hai. Compiler, source, aur `.m2` final mein nahi jaate, isliye image chhoti hoti hai aur extra tools kam hote hain.

Doosra `FROM` pehle ke upar stack nahi hai. Jo copy nahi kiya, woh final history mein nahi dikhta. Size zero nahi hoti. JRE khud badi hoti hai.
:::

:::qa
`COPY --from` galat path pe kya hota hai?
---
Build fail hoti hai, no such file. Maven ka output `pom` ke `finalName` pe depend karta hai. Sample `app.jar` maanta hai. `COPY --from=build /src /app` poora tree le aata hai, sirf jar nahi.

Pehle `--target build` se jar ka path confirm karo. Phir wahi path final stage mein likho. Production tag aakhri stage pe rakho. Build stage ka tag alag rakho.
:::

:::qa
Final stage non-root kyun hai jab build stage root hai?
---
Build stage compile karti hai aur run nahi hoti. Final stage woh image hai jo process start karti hai. `useradd` aur `chown` jar aane ke baad chalte hain. Phir `USER appuser`. Port `8080` non-root sun sakta hai.

`ENTRYPOINT` exec form mein hai taaki Java PID 1 bane. `EXPOSE` publish nahi karta. UID `10001` demo hai. Distroless mein `useradd` nahi hota. Sample JRE mein hota hai.
:::

:::qa
Tests final image mein kyun nahi jaate?
---
Tests build stage ya CI step mein chalte hain. Final artifact woh jar hai jo aap chalate ho. Test classes copy karne se image badi hoti hai bina runtime fayde ke. Sample `-DskipTests` sirf file ko chhota dikhata hai. Production pipeline tests skip nahi karti.

`.m2` bhi final mein nahi jaata. Fat jar ke andar libs hain. Thin jar alag runtime directory maangta hai. Apna packaging jaano, poora cache mat copy karo.
:::
