// 9 interactive chapter visuals for java-core chapters 60-68.
// Uses the 2-color rule: orange = active/comparing/pointer, green = found/sorted/matched.
// One sticking point per chapter; every visual is kind "array" (boxes + pointers).

export const CHAPTER_VISUALS_F = [
  {
    "slug": "java-singleton",
    "chapter": "singleton",
    "titleHi": "Singleton: Do Call, Ek Object",
    "titleEn": "Singleton: Two Calls, One Object",
    "summaryHi": "getInstance() do baar bulao, object ek hi milta hai. Constructor private hai.",
    "summaryEn": "Call getInstance() twice; only one object is got. The constructor is private.",
    "kind": "array",
    "guess": {
      "qHi": "Config a = Config.getInstance(); Config b = Config.getInstance(); — a == b kya hoga?",
      "qEn": "Config a = Config.getInstance(); Config b = Config.getInstance(); — what is a == b?",
      "optionsHi": [
        "true, ek hi object hai",
        "false, do object hain",
        "Compile error"
      ],
      "optionsEn": [
        "true, it is one object",
        "false, there are two objects",
        "Compile error"
      ],
      "correct": 0,
      "whyHi": "INSTANCE ek hi hai aur getInstance() wahi deta hai, isliye a aur b ek hi object ko point karte hain.",
      "whyEn": "INSTANCE is one and getInstance() gives that same one, so a and b point to the same object."
    },
    "code": "class Config {\n  private static final Config INSTANCE = new Config(\"prod\");\n  private Config(String env) { }\n  static Config getInstance() { return INSTANCE; }\n}\nConfig a = Config.getInstance();\nConfig b = Config.getInstance();\nSystem.out.println(a == b);",
    "steps": [
      {
        "line": 2,
        "items": [
          "INSTANCE",
          "obj:prod"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "static",
          "1": "ek object"
        },
        "hi": "Class load hote hi INSTANCE bana. Object sirf ek hai.",
        "en": "As soon as the class loaded, INSTANCE was made. There is only one object."
      },
      {
        "line": 3,
        "items": [
          "INSTANCE",
          "obj:prod",
          "new: band"
        ],
        "active": [
          2
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "1": "object",
          "2": "private"
        },
        "hi": "Constructor private hai, bahar se new Config() nahi chalega.",
        "en": "The constructor is private; new Config() will not run from outside."
      },
      {
        "line": 6,
        "items": [
          "INSTANCE",
          "obj:prod",
          "a→obj"
        ],
        "active": [
          2
        ],
        "done": [
          1
        ],
        "dim": [],
        "pointers": {
          "0": "INSTANCE",
          "2": "a"
        },
        "hi": "a ko getInstance() se wahi object mila. Naya nahi bana.",
        "en": "a got the same object from getInstance(). A new one was not made."
      },
      {
        "line": 7,
        "items": [
          "INSTANCE",
          "obj:prod",
          "a→obj",
          "b→obj"
        ],
        "active": [
          3
        ],
        "done": [
          1,
          2
        ],
        "dim": [],
        "pointers": {
          "2": "a",
          "3": "b"
        },
        "hi": "b ko bhi wahi object mila. Ab do naam, ek object.",
        "en": "b also got the same object. Now two names, one object."
      },
      {
        "line": 8,
        "items": [
          "a→obj",
          "obj:prod",
          "b→obj"
        ],
        "active": [],
        "done": [
          0,
          1,
          2
        ],
        "dim": [],
        "pointers": {
          "0": "a",
          "2": "b"
        },
        "hi": "a == b true hai, kyunki dono ek hi object hain. Output: true.",
        "en": "a == b is true, because both are the same object. Output: true."
      }
    ],
    "interviewHi": [
      "Constructor private rakho, ek static final instance banao, getInstance() se wahi do.",
      "Eager singleton thread-safe hai kyunki class initialization JVM sambhalta hai. Lazy double-checked locking me volatile zaroori hai.",
      "Badal sakne wala global state test kharab karta hai; aksar dependency injection better hai."
    ],
    "interviewEn": [
      "Keep the constructor private, make one static final instance, and give that same one from getInstance().",
      "An eager singleton is thread-safe because the JVM handles class initialization. In lazy double-checked locking, volatile is necessary.",
      "Changeable global state spoils tests; dependency injection is often better."
    ],
    "practice": {
      "qHi": "getInstance() me return new Config(\"prod\") likh dein to a == b kya hoga?",
      "qEn": "If return new Config(\"prod\") is written in getInstance(), what is a == b?",
      "aHi": "false hoga. Har call naya object dega, singleton khatam ho jayega.",
      "aEn": "It will be false. Every call will give a new object; the singleton will end."
    }
  },
  {
    "slug": "java-observer",
    "chapter": "observer",
    "titleHi": "Observer: List Me Jo Hai, Use Khabar",
    "titleEn": "Observer: Whoever Is in the List Gets the News",
    "summaryHi": "Desk list rakhta hai. drop() par list ke har observer ko khabar jati hai.",
    "summaryEn": "Desk keeps a list. On drop(), news goes to every observer in the list.",
    "kind": "array",
    "guess": {
      "qHi": "MailBox banaya par desk.join(mail) nahi kiya. desk.drop(\"hi\") par mail ko khabar milegi?",
      "qEn": "MailBox was made but desk.join(mail) was not done. On desk.drop(\"hi\"), will mail get the news?",
      "optionsHi": [
        "Haan, object ban gaya hai",
        "Nahi, list me nahi hai",
        "Compile error"
      ],
      "optionsEn": [
        "Yes, the object is made",
        "No, it is not in the list",
        "Compile error"
      ],
      "correct": 1,
      "whyHi": "Khabar sirf list walo ko jati hai. Banana aur join karna do alag kaam hain.",
      "whyEn": "News goes only to those in the list. Making and joining are two separate works."
    },
    "code": "Desk desk = new Desk();\ndesk.join(new MailBox());\ndesk.join(new SmsBox());\ndesk.drop(\"price dropped\");",
    "steps": [
      {
        "line": 1,
        "items": [
          "Desk",
          "list: khali"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "subject",
          "1": "list"
        },
        "hi": "Desk bana. Observers ki list abhi khali hai.",
        "en": "Desk was made. The observers list is still empty."
      },
      {
        "line": 2,
        "items": [
          "Desk",
          "list",
          "MailBox"
        ],
        "active": [
          2
        ],
        "done": [
          1
        ],
        "dim": [],
        "pointers": {
          "1": "list",
          "2": "join"
        },
        "hi": "MailBox join hua aur list me jud gaya.",
        "en": "MailBox joined and was added to the list."
      },
      {
        "line": 3,
        "items": [
          "Desk",
          "list",
          "MailBox",
          "SmsBox"
        ],
        "active": [
          3
        ],
        "done": [
          1,
          2
        ],
        "dim": [],
        "pointers": {
          "2": "pehla",
          "3": "dusra"
        },
        "hi": "SmsBox bhi jud gaya. Order: pehle mail, phir SMS.",
        "en": "SmsBox also joined. Order: first mail, then SMS."
      },
      {
        "line": 4,
        "items": [
          "Desk",
          "list",
          "mail: price dropped",
          "SmsBox"
        ],
        "active": [
          2
        ],
        "done": [],
        "dim": [
          3
        ],
        "pointers": {
          "2": "onDrop"
        },
        "hi": "drop() chala: pehle MailBox ka onDrop bulaaya gaya.",
        "en": "drop() ran: first MailBox's onDrop was called."
      },
      {
        "line": 4,
        "items": [
          "Desk",
          "list",
          "mail: price dropped",
          "sms: price dropped"
        ],
        "active": [],
        "done": [
          2,
          3
        ],
        "dim": [],
        "pointers": {
          "2": "done",
          "3": "done"
        },
        "hi": "Phir SmsBox ko khabar gayi. Desk ko dono ke naam nahi pata the.",
        "en": "Then news went to SmsBox. Desk did not know either name."
      }
    ],
    "interviewHi": [
      "Subject observers ki list rakhta hai aur khabar par sabko bulata hai.",
      "Subject sirf interface jaanta hai; naya channel bina Desk badle judta hai.",
      "Ek observer fail ho to baaki na rukein, isliye har onDrop alag try-catch me rakho."
    ],
    "interviewEn": [
      "The subject keeps a list of observers and calls everyone on news.",
      "The subject knows only the interface; a new channel joins without changing Desk.",
      "So one observer failing does not stop the rest, keep every onDrop in a separate try-catch."
    ],
    "practice": {
      "qHi": "PushBox jodna ho to Desk ka drop() badalna padega kya?",
      "qEn": "To add PushBox, will Desk's drop() have to be changed?",
      "aHi": "Nahi. PushBox class banao aur join() karo. drop() list par loop chalata hai, use naam nahi chahiye.",
      "aEn": "No. Make the PushBox class and join() it. drop() loops on the list; it does not need names."
    }
  },
  {
    "slug": "java-java-11",
    "chapter": "java-11",
    "titleHi": "Java 11: isBlank vs isEmpty",
    "titleEn": "Java 11: isBlank vs isEmpty",
    "summaryHi": "Space wali string length me khali nahi, par isBlank use khali maanta hai.",
    "summaryEn": "A space string is not empty in length, but isBlank treats it as empty.",
    "kind": "array",
    "guess": {
      "qHi": "String name = \"   \"; — name.isEmpty() kya dega?",
      "qEn": "String name = \"   \"; — what will name.isEmpty() give?",
      "optionsHi": [
        "true",
        "false, length 3 hai",
        "Compile error"
      ],
      "optionsEn": [
        "true",
        "false, the length is 3",
        "Compile error"
      ],
      "correct": 1,
      "whyHi": "isEmpty sirf length dekhta hai. Teen space ki length 3 hai, isliye false. isBlank true dega.",
      "whyEn": "isEmpty sees only length. Three spaces have length 3, so false. isBlank will give true."
    },
    "code": "String name = \"   \";\nSystem.out.println(name.isBlank());\nSystem.out.println(name.isEmpty());\nString city = \" Java \";\nSystem.out.println(\"[\" + city.strip() + \"]\");",
    "steps": [
      {
        "line": 1,
        "items": [
          "name",
          "\"   \"",
          "length=3"
        ],
        "active": [
          0,
          1,
          2
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "name",
          "2": "length"
        },
        "hi": "name me teen space hain. Length 3 hai, andar kuch nahi.",
        "en": "In name there are three spaces. The length is 3; there is nothing inside."
      },
      {
        "line": 2,
        "items": [
          "name",
          "\"   \"",
          "isBlank=true"
        ],
        "active": [
          2
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "2": "sab space"
        },
        "hi": "isBlank har character dekhta hai: sab space hain, isliye true.",
        "en": "isBlank sees every character: all are spaces, so true."
      },
      {
        "line": 3,
        "items": [
          "name",
          "\"   \"",
          "isEmpty=false"
        ],
        "active": [
          2
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "2": "length 3"
        },
        "hi": "isEmpty sirf length dekhta hai: 3 hai, 0 nahi, isliye false.",
        "en": "isEmpty sees only length: it is 3, not 0, so false."
      },
      {
        "line": 4,
        "items": [
          "city",
          "\" Java \""
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "city",
          "1": "kinare space"
        },
        "hi": "city ke kinare space hain. Beech me Java hai.",
        "en": "At the edges of city there are spaces. In the middle is Java."
      },
      {
        "line": 5,
        "items": [
          "city",
          "[Java]"
        ],
        "active": [],
        "done": [
          0,
          1
        ],
        "dim": [],
        "pointers": {
          "1": "strip ke baad"
        },
        "hi": "strip() ne kinare ke space hataye. Output: [Java]. Unicode space bhi strip hatata hai, trim nahi.",
        "en": "strip() removed the edge spaces. Output: [Java]. strip also removes Unicode space; trim does not."
      }
    ],
    "interviewHi": [
      "isBlank sirf-space wali string ko khali maanta hai; isEmpty sirf length dekhta hai.",
      "strip Unicode space bhi hatata hai; trim purana hai aur woh space chhod deta hai.",
      "lines() line-line todta hai aur aakhiri khali line nahi banata. null check alag se karo."
    ],
    "interviewEn": [
      "isBlank treats a space-only string as empty; isEmpty sees only length.",
      "strip also removes Unicode space; trim is old and leaves that space.",
      "lines() breaks line by line and does not make a last empty line. Do the null check separately."
    ],
    "practice": {
      "qHi": "\"a\\nb\\n\".lines().count() kitna hoga?",
      "qEn": "How much will \"a\\nb\\n\".lines().count() be?",
      "aHi": "2 hoga. Aakhiri line-break se khali line nahi banti.",
      "aEn": "It will be 2. No empty line is made from the last line break."
    }
  },
  {
    "slug": "java-pattern-instanceof",
    "chapter": "pattern-instanceof",
    "titleHi": "Pattern instanceof: Check + Naam Ek Saath",
    "titleEn": "Pattern instanceof: Check + Name Together",
    "summaryHi": "Check pass ho to value name variable me milti hai, sirf usi branch me.",
    "summaryEn": "If the check passes, the value is got in the name variable, only in that branch.",
    "kind": "array",
    "guess": {
      "qHi": "Object value = \"meera\"; if (value instanceof String name) { } — else me name milega?",
      "qEn": "Object value = \"meera\"; if (value instanceof String name) { } — will name be found in else?",
      "optionsHi": [
        "Haan, har jagah",
        "Nahi, else me check fail hai",
        "Compile error if par"
      ],
      "optionsEn": [
        "Yes, everywhere",
        "No, in else the check has failed",
        "Compile error at the if"
      ],
      "correct": 1,
      "whyHi": "Flow scoping: name sirf wahan milta hai jahan check pakka pass hua ho.",
      "whyEn": "Flow scoping: name is found only where the check has surely passed."
    },
    "code": "Object value = \"meera\";\nif (value instanceof String name) {\n  System.out.println(name.toUpperCase());\n} else {\n  System.out.println(\"other\");\n}",
    "steps": [
      {
        "line": 1,
        "items": [
          "value",
          "\"meera\""
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "Object",
          "1": "String hai"
        },
        "hi": "value Object type ka hai, par andar String \"meera\" hai.",
        "en": "value is of Object type, but inside is the String \"meera\"."
      },
      {
        "line": 2,
        "items": [
          "value",
          "\"meera\"",
          "name=\"meera\""
        ],
        "active": [
          2
        ],
        "done": [
          1
        ],
        "dim": [],
        "pointers": {
          "2": "bound"
        },
        "hi": "Check pass: value String hai, isliye name me \"meera\" bandh gaya. Cast nahi laga.",
        "en": "Check passed: value is a String, so \"meera\" was bound in name. No cast was used."
      },
      {
        "line": 3,
        "items": [
          "value",
          "name=\"meera\"",
          "MEERA"
        ],
        "active": [
          2
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "1": "String",
          "2": "printed"
        },
        "hi": "name pehle se String hai, isliye toUpperCase seedha chala. Output: MEERA.",
        "en": "name is already a String, so toUpperCase ran directly. Output: MEERA."
      },
      {
        "line": 4,
        "items": [
          "value=41",
          "name: nahi hai"
        ],
        "active": [
          1
        ],
        "done": [],
        "dim": [
          0
        ],
        "pointers": {
          "1": "else me nahi"
        },
        "hi": "Agar value 41 hota, check fail hota aur else chalta. Wahan name hai hi nahi.",
        "en": "If value were 41, the check would fail and else would run. There name is not there at all."
      },
      {
        "line": 5,
        "items": [
          "value=null",
          "other"
        ],
        "active": [],
        "done": [
          1
        ],
        "dim": [],
        "pointers": {
          "1": "printed"
        },
        "hi": "null par instanceof false hota hai. else chala, output other. Error nahi aaya.",
        "en": "On null, instanceof is false. else ran; output other. No error came."
      }
    ],
    "interviewHi": [
      "value instanceof String name check aur binding ek step me karta hai; alag cast nahi hai.",
      "Flow scoping: name sirf wahan milta hai jahan check pakka pass hua ho, jaise if ke andar aur && ke right me.",
      "null par instanceof false deta hai, isliye alag null check zaroori nahi."
    ],
    "interviewEn": [
      "value instanceof String name does check and binding in one step; there is no separate cast.",
      "Flow scoping: name is found only where the check has surely passed, like inside if and on the right of &&.",
      "On null, instanceof gives false, so a separate null check is not necessary."
    ],
    "practice": {
      "qHi": "value instanceof String name || name.length() > 3 kyun nahi chalta?",
      "qEn": "Why does value instanceof String name || name.length() > 3 not work?",
      "aHi": "|| ke right me check fail ho sakta hai, wahan name bound nahi hai. && ke right me chalega.",
      "aEn": "On the right of || the check can fail; there name is not bound. On the right of && it will work."
    }
  },
  {
    "slug": "java-virtual-threads",
    "chapter": "virtual-threads",
    "titleHi": "Virtual Thread: Intezaar Me Carrier Chhoda",
    "titleEn": "Virtual Thread: Carrier Left in Waiting",
    "summaryHi": "Virtual thread intezaar me carrier chhod deta hai, isliye hazaaron intezaar sambhalte hain.",
    "summaryEn": "A virtual thread leaves the carrier in waiting, so thousands of waits are handled.",
    "kind": "array",
    "guess": {
      "qHi": "Virtual thread sabse zyada fayda kab deta hai?",
      "qEn": "When does a virtual thread give the most benefit?",
      "optionsHi": [
        "CPU hisaab me",
        "Database/network intezaar me",
        "File naam badalne me"
      ],
      "optionsEn": [
        "In CPU calculation",
        "In database/network waiting",
        "In changing a file name"
      ],
      "correct": 1,
      "whyHi": "Intezaar me woh carrier chhod deta hai. CPU kaam carrier par hi hota hai, woh tez nahi hota.",
      "whyEn": "In waiting it leaves the carrier. CPU work happens on the carrier only; it does not become fast."
    },
    "code": "AtomicInteger counter = new AtomicInteger(0);\nThread t1 = Thread.startVirtualThread(() -> counter.incrementAndGet());\nThread t2 = Thread.startVirtualThread(() -> counter.incrementAndGet());\nt1.join(); t2.join();\nSystem.out.println(counter.get());",
    "steps": [
      {
        "line": 1,
        "items": [
          "counter=0",
          "carrier"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [
          1
        ],
        "pointers": {
          "0": "shared",
          "1": "OS thread"
        },
        "hi": "Counter 0 se shuru. Carrier woh OS thread hai jispar virtual thread chalta hai.",
        "en": "The counter started from 0. The carrier is the OS thread on which a virtual thread runs."
      },
      {
        "line": 2,
        "items": [
          "counter=0",
          "carrier",
          "t1 virtual"
        ],
        "active": [
          2
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "1": "carrier",
          "2": "t1"
        },
        "hi": "t1 virtual thread bana aur carrier par chala.",
        "en": "t1 virtual thread was made and ran on the carrier."
      },
      {
        "line": 3,
        "items": [
          "counter=1",
          "carrier",
          "t1",
          "t2 virtual"
        ],
        "active": [
          3
        ],
        "done": [
          2
        ],
        "dim": [],
        "pointers": {
          "3": "t2"
        },
        "hi": "t1 ne counter 1 kiya. t2 bhi virtual thread hai; intezaar aaye to carrier chhod dega.",
        "en": "t1 made the counter 1. t2 is also a virtual thread; if waiting comes, it will leave the carrier."
      },
      {
        "line": 4,
        "items": [
          "counter=2",
          "carrier",
          "t1 done",
          "t2 done"
        ],
        "active": [
          0
        ],
        "done": [
          2,
          3
        ],
        "dim": [],
        "pointers": {
          "0": "counter"
        },
        "hi": "join() ne dono ka intezaar kiya. Dono ne ek-ek badhaya, counter 2 hai.",
        "en": "join() waited for both. Both increased by one each; the counter is 2."
      },
      {
        "line": 5,
        "items": [
          "counter=2",
          "printed 2"
        ],
        "active": [],
        "done": [
          0,
          1
        ],
        "dim": [],
        "pointers": {
          "1": "output"
        },
        "hi": "Output: 2. Bina join ke print pehle ho sakta tha aur ginti galat aati.",
        "en": "Output: 2. Without join, the print could happen first and the count would come wrong."
      }
    ],
    "interviewHi": [
      "Virtual thread JVM ka halka thread hai; intezaar me carrier chhod deta hai.",
      "Java 21 me synchronized ke andar rukna pinning hai; I/O ke paas ReentrantLock use karo.",
      "CPU kaam tez nahi hota. Virtual thread pool mat karo; shared counter ke liye AtomicInteger rakho."
    ],
    "interviewEn": [
      "A virtual thread is the JVM's light thread; in waiting it leaves the carrier.",
      "In Java 21, stopping inside synchronized is pinning; near I/O use ReentrantLock.",
      "CPU work does not become fast. Do not pool virtual threads; keep AtomicInteger for a shared counter."
    ],
    "practice": {
      "qHi": "join() bhool jayein aur turant counter print karein to kya ho sakta hai?",
      "qEn": "If join() is forgotten and the counter is printed at once, what can happen?",
      "aHi": "Print pehle ho sakta hai, counter abhi 0 ya 1 dikhega. Race hai; join zaroori hai.",
      "aEn": "The print can happen first; the counter will show 0 or 1 yet. It is a race; join is necessary."
    }
  },
  {
    "slug": "java-sequenced-collections",
    "chapter": "sequenced-collections",
    "titleHi": "Sequenced: reversed() Live View Hai",
    "titleEn": "Sequenced: reversed() Is a Live View",
    "summaryHi": "reversed() copy nahi hai. Asli list badlo, view bhi badal jata hai.",
    "summaryEn": "reversed() is not a copy. Change the real list, and the view also changes.",
    "kind": "array",
    "guess": {
      "qHi": "steps = [placed, packed, shipped]; steps.addLast(\"delivered\"); — steps.reversed().getFirst() kya hoga?",
      "qEn": "steps = [placed, packed, shipped]; steps.addLast(\"delivered\"); — what will steps.reversed().getFirst() be?",
      "optionsHi": [
        "shipped",
        "delivered",
        "placed"
      ],
      "optionsEn": [
        "shipped",
        "delivered",
        "placed"
      ],
      "correct": 1,
      "whyHi": "reversed() live view hai. Asli list ke aakhir me delivered juda, isliye view ka pehla delivered hai.",
      "whyEn": "reversed() is a live view. delivered joined at the end of the real list, so the view's first is delivered."
    },
    "code": "List<String> steps = new ArrayList<>(List.of(\"placed\", \"packed\", \"shipped\"));\nSystem.out.println(steps.getFirst());\nSystem.out.println(steps.getLast());\nSystem.out.println(steps.reversed());\nsteps.addLast(\"delivered\");\nSystem.out.println(steps.reversed().getFirst());",
    "steps": [
      {
        "line": 1,
        "items": [
          "placed",
          "packed",
          "shipped"
        ],
        "active": [
          0,
          2
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "first",
          "2": "last"
        },
        "hi": "List taiyaar hai. Pehla placed, aakhiri shipped.",
        "en": "The list is ready. First placed, last shipped."
      },
      {
        "line": 2,
        "items": [
          "placed",
          "packed",
          "shipped"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "getFirst"
        },
        "hi": "getFirst() ne placed diya. Index ka hisaab nahi laga.",
        "en": "getFirst() gave placed. No index calculation was done."
      },
      {
        "line": 3,
        "items": [
          "placed",
          "packed",
          "shipped"
        ],
        "active": [
          2
        ],
        "done": [
          0
        ],
        "dim": [],
        "pointers": {
          "2": "getLast"
        },
        "hi": "getLast() ne shipped diya. get(size()-1) ki zaroorat nahi.",
        "en": "getLast() gave shipped. There is no need for get(size()-1)."
      },
      {
        "line": 4,
        "items": [
          "shipped",
          "packed",
          "placed"
        ],
        "active": [
          0,
          1,
          2
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "view ka pehla"
        },
        "hi": "reversed() ulta view hai: shipped, packed, placed. Copy nahi bani.",
        "en": "reversed() is a reversed view: shipped, packed, placed. No copy was made."
      },
      {
        "line": 6,
        "items": [
          "delivered",
          "shipped",
          "packed",
          "placed"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "view ka pehla"
        },
        "hi": "addLast se delivered juda aur view me turant dikha. Output: delivered. Yahi live view hai.",
        "en": "delivered joined by addLast and was seen in the view at once. Output: delivered. This is the live view."
      }
    ],
    "interviewHi": [
      "SequencedCollection getFirst, getLast, addFirst, addLast aur reversed deta hai.",
      "reversed() live view hai, copy nahi; badlaav dono taraf dikhta hai.",
      "Khali collection par getFirst NoSuchElementException deta hai; pehle isEmpty check karo."
    ],
    "interviewEn": [
      "SequencedCollection gives getFirst, getLast, addFirst, addLast, and reversed.",
      "reversed() is a live view, not a copy; a change is seen on both sides.",
      "On an empty collection, getFirst gives NoSuchElementException; check isEmpty first."
    ],
    "practice": {
      "qHi": "Copy chahiye to kya likhoge?",
      "qEn": "If a copy is needed, what will you write?",
      "aHi": "new ArrayList<>(steps.reversed()) likhunga. Phir asli list badalne se copy nahi badlegi.",
      "aEn": "I will write new ArrayList<>(steps.reversed()). Then changing the real list will not change the copy."
    }
  },
  {
    "slug": "java-maven-gradle",
    "chapter": "maven-gradle",
    "titleHi": "Maven/Gradle: Coordinate Ke Teen Hisse",
    "titleEn": "Maven/Gradle: Three Parts of a Coordinate",
    "summaryHi": "groupId:artifactId:version se tool library laata hai. Wrapper version pakka rakhta hai.",
    "summaryEn": "From groupId:artifactId:version the tool brings the library. The wrapper keeps the version fixed.",
    "kind": "array",
    "guess": {
      "qHi": "mvn test chalaya, test pass hue. Jar ban gaya kya?",
      "qEn": "mvn test was run; tests passed. Was the jar made?",
      "optionsHi": [
        "Haan, test ke saath jar banta hai",
        "Nahi, jar ke liye mvn package hai",
        "Jar kabhi nahi banta"
      ],
      "optionsEn": [
        "Yes, the jar is made with tests",
        "No, for the jar there is mvn package",
        "A jar is never made"
      ],
      "correct": 1,
      "whyHi": "Maven lifecycle me test package se pehle hai. mvn test wahi ruk jata hai.",
      "whyEn": "In the Maven lifecycle, test is before package. mvn test stops there."
    },
    "code": "String coordinate = \"org.springframework.boot:spring-boot-starter-web:3.4.1\";\nString[] parts = coordinate.split(\":\");\nSystem.out.println(parts[0]);\nSystem.out.println(parts[1]);\nSystem.out.println(parts[2]);",
    "steps": [
      {
        "line": 1,
        "items": [
          "coordinate",
          "group:artifact:version"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "1": "teen hisse"
        },
        "hi": "Coordinate ek line me hai: banane wala, library, version.",
        "en": "The coordinate is in one line: the maker, the library, the version."
      },
      {
        "line": 2,
        "items": [
          "org.springframework.boot",
          "spring-boot-starter-web",
          "3.4.1"
        ],
        "active": [
          0,
          1,
          2
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "groupId",
          "1": "artifactId",
          "2": "version"
        },
        "hi": ": par todne se teen hisse bane.",
        "en": "On breaking at :, three parts were made."
      },
      {
        "line": 3,
        "items": [
          "org.springframework.boot",
          "spring-boot-starter-web",
          "3.4.1"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "groupId"
        },
        "hi": "parts[0] groupId hai: org.springframework.boot print hua.",
        "en": "parts[0] is groupId: org.springframework.boot was printed."
      },
      {
        "line": 4,
        "items": [
          "org.springframework.boot",
          "spring-boot-starter-web",
          "3.4.1"
        ],
        "active": [
          1
        ],
        "done": [
          0
        ],
        "dim": [],
        "pointers": {
          "1": "artifactId"
        },
        "hi": "parts[1] artifactId hai: spring-boot-starter-web print hua.",
        "en": "parts[1] is artifactId: spring-boot-starter-web was printed."
      },
      {
        "line": 5,
        "items": [
          "org.springframework.boot",
          "spring-boot-starter-web",
          "3.4.1"
        ],
        "active": [],
        "done": [
          0,
          1,
          2
        ],
        "dim": [],
        "pointers": {
          "2": "version"
        },
        "hi": "parts[2] version hai: 3.4.1. Asli build me tool isi coordinate se library laata hai.",
        "en": "parts[2] is the version: 3.4.1. In a real build, the tool brings the library from this coordinate."
      }
    ],
    "interviewHi": [
      "Coordinate groupId:artifactId:version hai; tool isi se library laata hai.",
      "Wrapper mvnw/gradlew sabke paas ek hi tool version rakhta hai, bina install kiye.",
      "Maven lifecycle pakka hai: mvn package jar banata hai. Gradle me mavenCentral() aur useJUnitPlatform() khud likho."
    ],
    "interviewEn": [
      "The coordinate is groupId:artifactId:version; the tool brings the library from this.",
      "The wrapper mvnw/gradlew keeps the same tool version with everyone, without installing.",
      "Maven's lifecycle is fixed: mvn package makes the jar. In Gradle, write mavenCentral() and useJUnitPlatform() yourself."
    ],
    "practice": {
      "qHi": "JUnit sirf test me chahiye. Maven me kya likhoge?",
      "qEn": "JUnit is needed only in tests. What will you write in Maven?",
      "aHi": "Us dependency me <scope>test</scope> likhunga. Woh asli program me nahi jayegi.",
      "aEn": "I will write <scope>test</scope> in that dependency. It will not go into the real program."
    }
  },
  {
    "slug": "java-junit-mockito",
    "chapter": "junit-mockito",
    "titleHi": "JUnit/Mockito: Nakli Gateway, Asli Service",
    "titleEn": "JUnit/Mockito: Fake Gateway, Real Service",
    "summaryHi": "Dependency mock hoti hai, test wali class asli rehti hai. Assert result check karta hai.",
    "summaryEn": "The dependency is mocked; the class under test stays real. Assert checks the result.",
    "kind": "array",
    "guess": {
      "qHi": "FeeService ka test hai. Kise mock karna chahiye?",
      "qEn": "It is a test of FeeService. Who should be mocked?",
      "optionsHi": [
        "FeeService ko",
        "Gateway dependency ko",
        "Dono ko"
      ],
      "optionsEn": [
        "FeeService",
        "The Gateway dependency",
        "Both"
      ],
      "correct": 1,
      "whyHi": "Jis class ka test hai woh asli chalegi. Uske neeche wali dependency nakli hogi.",
      "whyEn": "The class whose test it is will run real. The dependency below it will be fake."
    },
    "code": "FeeService service = new FeeService(new StubGateway());\nString result = service.pay(500);\nif (\"charged:500\".equals(result)) {\n  System.out.println(\"PASS\");\n}",
    "steps": [
      {
        "line": 1,
        "items": [
          "FeeService asli",
          "StubGateway nakli"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "test wali",
          "1": "mock jaisa"
        },
        "hi": "Arrange: asli service bani, gateway nakli diya. Asli paisa nahi katega.",
        "en": "Arrange: the real service was made; a fake gateway was given. Real money will not be cut."
      },
      {
        "line": 2,
        "items": [
          "FeeService",
          "gateway.charge(500)",
          "result=?"
        ],
        "active": [
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "1": "Act"
        },
        "hi": "Act: service.pay(500) chala aur gateway ko bulaaya.",
        "en": "Act: service.pay(500) ran and called the gateway."
      },
      {
        "line": 2,
        "items": [
          "FeeService",
          "charged:500",
          "result=charged:500"
        ],
        "active": [
          2
        ],
        "done": [
          1
        ],
        "dim": [],
        "pointers": {
          "2": "result"
        },
        "hi": "Nakli gateway ne tay jawab diya: charged:500.",
        "en": "The fake gateway gave the fixed answer: charged:500."
      },
      {
        "line": 3,
        "items": [
          "expected charged:500",
          "actual charged:500"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "expected",
          "1": "actual"
        },
        "hi": "Assert: expected aur actual equals se mile. Letters compare hue.",
        "en": "Assert: expected and actual matched by equals. Letters were compared."
      },
      {
        "line": 4,
        "items": [
          "PASS"
        ],
        "active": [],
        "done": [
          0
        ],
        "dim": [],
        "pointers": {
          "0": "output"
        },
        "hi": "Output: PASS. JUnit me yahi kaam assertEquals(expected, actual) karta hai.",
        "en": "Output: PASS. In JUnit, assertEquals(expected, actual) does this same work."
      }
    ],
    "interviewHi": [
      "JUnit test chalata hai; Mockito dependency ka mock deta hai, taaki asli side effect na ho.",
      "assertEquals(expected, actual) order rakho; assertThrows ko lambda do.",
      "verify bulaava check karta hai, assert result. Dependency mock karo, test wali class kabhi nahi."
    ],
    "interviewEn": [
      "JUnit runs tests; Mockito gives a mock of the dependency, so there is no real side effect.",
      "Keep the assertEquals(expected, actual) order; give a lambda to assertThrows.",
      "verify checks the call, assert checks the result. Mock the dependency, never the class under test."
    ],
    "practice": {
      "qHi": "@Mock field null aa raha hai. Kya bhool gaye?",
      "qEn": "The @Mock field is coming null. What was forgotten?",
      "aHi": "@ExtendWith(MockitoExtension.class) bhool gaye. Wahi @Mock field banata hai.",
      "aEn": "@ExtendWith(MockitoExtension.class) was forgotten. That makes the @Mock field."
    }
  },
  {
    "slug": "java-profiling",
    "chapter": "profiling",
    "titleHi": "Profiling: Sample Gin Kar Hotspot",
    "titleEn": "Profiling: Hotspot by Counting Samples",
    "summaryHi": "Jis method ke sample sabse zyada, samay wahi ja raha hai. Pehle naapo, phir theek karo.",
    "summaryEn": "The method whose samples are the most, time is going there. First measure, then fix.",
    "kind": "array",
    "guess": {
      "qHi": "CPU zyada hai. Pehla sahi step kya hai?",
      "qEn": "CPU is high. What is the first right step?",
      "optionsHi": [
        "Heap bada kar do",
        "jps se pid, phir flame graph se hotspot dekho",
        "Andaze se loop tez karo"
      ],
      "optionsEn": [
        "Make the heap bigger",
        "Pid from jps, then see the hotspot from a flame graph",
        "Make a loop fast by guessing"
      ],
      "correct": 1,
      "whyHi": "Pehle naapo. Flame graph ki chaudi patti batati hai samay kahan ja raha hai.",
      "whyEn": "First measure. The wide strip of the flame graph tells where time is going."
    },
    "code": "String[] samples = {\"Fee.add\", \"Db.query\", \"Fee.add\", \"Fee.add\", \"Json.write\"};\nint count = 0;\nfor (String sample : samples) {\n  if (sample.equals(\"Fee.add\")) count++;\n}\nSystem.out.println(\"Fee.add samples=\" + count);",
    "steps": [
      {
        "line": 1,
        "items": [
          "Fee.add",
          "Db.query",
          "Fee.add",
          "Fee.add",
          "Json.write"
        ],
        "active": [
          0,
          2,
          3
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "sample",
          "2": "sample",
          "3": "sample"
        },
        "hi": "Paanch sample hain. Fee.add teen baar dikh raha hai.",
        "en": "There are five samples. Fee.add is seen three times."
      },
      {
        "line": 2,
        "items": [
          "count=0"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "ginti shuru"
        },
        "hi": "Ginti 0 se shuru hui. Loop se pehle ek baar.",
        "en": "The count started from 0. Once before the loop."
      },
      {
        "line": 4,
        "items": [
          "Fee.add",
          "Db.query",
          "Fee.add",
          "Fee.add",
          "Json.write",
          "count=1"
        ],
        "active": [
          0,
          5
        ],
        "done": [],
        "dim": [
          1,
          4
        ],
        "pointers": {
          "5": "count"
        },
        "hi": "Pehla sample Fee.add hai, count 1 hua. Db.query aur Json.write ginti me nahi aaye.",
        "en": "The first sample is Fee.add; count became 1. Db.query and Json.write did not come in the count."
      },
      {
        "line": 4,
        "items": [
          "Fee.add",
          "Db.query",
          "Fee.add",
          "Fee.add",
          "Json.write",
          "count=3"
        ],
        "active": [
          2,
          3,
          5
        ],
        "done": [
          0
        ],
        "dim": [],
        "pointers": {
          "5": "count"
        },
        "hi": "Baaki do Fee.add bhi gine gaye. Count 3 ho gaya.",
        "en": "The remaining two Fee.add were also counted. Count became 3."
      },
      {
        "line": 6,
        "items": [
          "Fee.add samples=3",
          "total=5"
        ],
        "active": [],
        "done": [
          0,
          1
        ],
        "dim": [],
        "pointers": {
          "0": "hotspot"
        },
        "hi": "Output: Fee.add samples=3. Sabse zyada sample yahi hai, yahi hotspot hai.",
        "en": "Output: Fee.add samples=3. The most samples are this; this is the hotspot."
      }
    ],
    "interviewHi": [
      "Pehle jps se pid, phir Thread.print; CPU ke liye JFR ya async-profiler ka flame graph.",
      "Flame graph CPU dikhata hai, heap dump memory. Dono ulta mat samjho.",
      "Heap bada karna leak ka ilaaj nahi; heap dump se dekho kaun memory rok raha hai."
    ],
    "interviewEn": [
      "First the pid from jps, then Thread.print; for CPU, the flame graph of JFR or async-profiler.",
      "A flame graph shows CPU, a heap dump shows memory. Do not think both reversed.",
      "Making the heap bigger is not a cure for a leak; see from a heap dump who is holding memory."
    ],
    "practice": {
      "qHi": "Heap badhta ja raha hai, CPU normal hai. Kya dekhoge?",
      "qEn": "The heap keeps growing; CPU is normal. What will you see?",
      "aHi": "Heap dump dekhunga: kaun se object sabse zyada jagah rok rahe hain. Flame graph CPU ke liye hai.",
      "aEn": "I will see a heap dump: which objects are holding the most place. A flame graph is for CPU."
    }
  }
];
