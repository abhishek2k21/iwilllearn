// Chapter visuals E: java-core chapters 51-59.
// One sticking point per visual. Orange = active, green = done/matched.

export const CHAPTER_VISUALS_E = [
  {
    "slug": "java-var-keyword",
    "chapter": "var-keyword",
    "titleHi": "var: Type Compiler Tay Karta Hai",
    "titleEn": "var: The Compiler Decides the Type",
    "summaryHi": "var right side dekh kar type pakka karta hai. Baad me dusra type nahi ja sakta.",
    "summaryEn": "var sees the right side and fixes the type. Another type cannot go in later.",
    "kind": "array",
    "guess": {
      "qHi": "var marks = 86; ke baad marks = \"hello\"; chalega?",
      "qEn": "After var marks = 86; will marks = \"hello\"; work?",
      "optionsHi": [
        "Chalega, var dynamic hai",
        "Compile error, marks int hai",
        "Sirf print hoga"
      ],
      "optionsEn": [
        "It works, var is dynamic",
        "Compile error, marks is int",
        "It only prints"
      ],
      "correct": 1,
      "whyHi": "86 dekh kar compiler ne marks ka type int pakka kar diya. String nahi ja sakti.",
      "whyEn": "Seeing 86, the compiler fixed the type of marks as int. A String cannot go in."
    },
    "code": "var name = \"Meera\";\nvar marks = 86;\nmarks = 90;\nSystem.out.println(name);\nSystem.out.println(marks);",
    "steps": [
      {
        "line": 1,
        "items": [
          "name: String",
          "Meera"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "var",
          "1": "value"
        },
        "hi": "Right side text hai, isliye name ka type String bana.",
        "en": "The right side is text, so the type of name became String."
      },
      {
        "line": 2,
        "items": [
          "marks: int",
          "86"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "var",
          "1": "value"
        },
        "hi": "Right side 86 hai, isliye marks ka type int pakka hua.",
        "en": "The right side is 86, so the type of marks became fixed as int."
      },
      {
        "line": 3,
        "items": [
          "marks: int",
          "90"
        ],
        "active": [
          1
        ],
        "done": [
          0
        ],
        "dim": [],
        "pointers": {
          "1": "nayi value"
        },
        "hi": "90 bhi int hai, isliye marks = 90 chal gaya.",
        "en": "90 is also an int, so marks = 90 worked."
      },
      {
        "line": 4,
        "items": [
          "Meera",
          "90"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [
          1
        ],
        "pointers": {
          "0": "print"
        },
        "hi": "name print hua: Meera.",
        "en": "name printed: Meera."
      },
      {
        "line": 5,
        "items": [
          "Meera",
          "90"
        ],
        "active": [
          1
        ],
        "done": [
          0
        ],
        "dim": [],
        "pointers": {
          "1": "print"
        },
        "hi": "marks print hua: 90. Type int hi raha.",
        "en": "marks printed: 90. The type stayed int."
      }
    ],
    "interviewHi": [
      "var compile time par right side se type tay karta hai; Java strongly typed rehta hai.",
      "var sirf local variable par chalta hai, field aur parameter par nahi.",
      "var x = null galat hai, kyunki null se type nahi banta."
    ],
    "interviewEn": [
      "var decides the type from the right side at compile time; Java stays strongly typed.",
      "var works only on local variables, not fields and parameters.",
      "var x = null is wrong, because no type forms from null."
    ],
    "practice": {
      "qHi": "var city = \"Patna\"; ke baad city = 800001; chalega?",
      "qEn": "After var city = \"Patna\"; will city = 800001; work?",
      "aHi": "Nahi. city ka type String pakka hai, int nahi ja sakta. Compile error aayega.",
      "aEn": "No. The type of city is fixed as String; an int cannot go in. A compile error will come."
    }
  },
  {
    "slug": "java-records",
    "chapter": "records",
    "titleHi": "Records: name() Hai, getName() Nahi",
    "titleEn": "Records: It Is name(), Not getName()",
    "summaryHi": "Record ek line me data rakhta hai. Compiler constructor, name(), equals aur toString banata hai.",
    "summaryEn": "A record holds data in one line. The compiler makes the constructor, name(), equals, and toString.",
    "kind": "array",
    "guess": {
      "qHi": "record Student(String name, int score) me naam padhne ke liye kya likhenge?",
      "qEn": "In record Student(String name, int score), what will you write to read the name?",
      "optionsHi": [
        "a.getName()",
        "a.name()",
        "a.name"
      ],
      "optionsEn": [
        "a.getName()",
        "a.name()",
        "a.name"
      ],
      "correct": 1,
      "whyHi": "Record ka method component ke naam jaisa hota hai: name(). getName() nahi banta.",
      "whyEn": "A record's method is like the component name: name(). getName() is not made."
    },
    "code": "record Student(String name, int score) {}\nStudent a = new Student(\"Meera\", 86);\nStudent b = new Student(\"Meera\", 86);\nSystem.out.println(a.name());\nSystem.out.println(a.equals(b));",
    "steps": [
      {
        "line": 1,
        "items": [
          "name",
          "score"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "component",
          "1": "component"
        },
        "hi": "Do component tay hue: name aur score. Dono final hain.",
        "en": "Two components are decided: name and score. Both are final."
      },
      {
        "line": 2,
        "items": [
          "Meera",
          "86"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "a.name",
          "1": "a.score"
        },
        "hi": "a bana. Constructor compiler ne banaya tha.",
        "en": "a is made. The constructor was made by the compiler."
      },
      {
        "line": 3,
        "items": [
          "Meera",
          "86",
          "Meera",
          "86"
        ],
        "active": [
          2,
          3
        ],
        "done": [
          0,
          1
        ],
        "dim": [],
        "pointers": {
          "2": "b.name",
          "3": "b.score"
        },
        "hi": "b bana, value bilkul a jaisi.",
        "en": "b is made, with values exactly like a."
      },
      {
        "line": 4,
        "items": [
          "Meera",
          "86"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [
          1
        ],
        "pointers": {
          "0": "a.name()"
        },
        "hi": "a.name() se Meera print hua. getName() nahi hai.",
        "en": "Meera printed from a.name(). There is no getName()."
      },
      {
        "line": 5,
        "items": [
          "a",
          "b",
          "true"
        ],
        "active": [
          2
        ],
        "done": [
          0,
          1
        ],
        "dim": [],
        "pointers": {
          "2": "equals"
        },
        "hi": "Dono ki value barabar hai, isliye equals ne true diya.",
        "en": "The values of both are equal, so equals gave true."
      }
    ],
    "interviewHi": [
      "Record constructor, component method, equals, hashCode aur toString khud banata hai.",
      "Field final hai, setter nahi hota.",
      "Andar ki list badal sakti hai; List.copyOf se copy rakho."
    ],
    "interviewEn": [
      "A record makes the constructor, component methods, equals, hashCode, and toString itself.",
      "Fields are final; there is no setter.",
      "A list inside can change; keep a copy with List.copyOf."
    ],
    "practice": {
      "qHi": "new Student(\"Meera\", 86) print karne par kya aayega?",
      "qEn": "What will come on printing new Student(\"Meera\", 86)?",
      "aHi": "Student[name=Meera, score=86] — yeh compiler ka banaya toString hai.",
      "aEn": "Student[name=Meera, score=86] — this is the compiler-made toString."
    }
  },
  {
    "slug": "java-switch-expressions",
    "chapter": "switch-expressions",
    "titleHi": "Switch Expression: yield Jawab Deta Hai",
    "titleEn": "Switch Expression: yield Gives the Answer",
    "summaryHi": "Arrow case agle case me nahi girta. Block wale case me jawab yield se milta hai.",
    "summaryEn": "An arrow case does not fall into the next case. In a block case, the answer is got from yield.",
    "kind": "array",
    "guess": {
      "qHi": "marks = 86 hai. switch (marks / 10) me kaunsa case chalega?",
      "qEn": "marks = 86. In switch (marks / 10), which case will run?",
      "optionsHi": [
        "case 10, 9",
        "case 8",
        "default"
      ],
      "optionsEn": [
        "case 10, 9",
        "case 8",
        "default"
      ],
      "correct": 1,
      "whyHi": "86 / 10 = 8 hai, isliye case 8 chalega.",
      "whyEn": "86 / 10 = 8, so case 8 will run."
    },
    "code": "int marks = 86;\nString grade = switch (marks / 10) {\n  case 10, 9 -> \"A\";\n  case 8 -> { yield \"B\"; }\n  default -> \"C\";\n};\nSystem.out.println(grade);",
    "steps": [
      {
        "line": 1,
        "items": [
          "marks=86"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "marks"
        },
        "hi": "marks me 86 hai.",
        "en": "marks holds 86."
      },
      {
        "line": 2,
        "items": [
          "86 / 10 = 8"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "switch value"
        },
        "hi": "86 / 10 se 8 bana. Switch 8 ko case se milayega.",
        "en": "From 86 / 10, 8 was made. The switch will match 8 with the cases."
      },
      {
        "line": 3,
        "items": [
          "10, 9",
          "8",
          "default"
        ],
        "active": [],
        "done": [],
        "dim": [
          0,
          2
        ],
        "pointers": {
          "1": "match"
        },
        "hi": "case 10, 9 nahi mila. Value 8 hai.",
        "en": "case 10, 9 did not match. The value is 8."
      },
      {
        "line": 4,
        "items": [
          "case 8",
          "yield \"B\""
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "1": "jawab"
        },
        "hi": "case 8 chala. yield ne jawab B diya.",
        "en": "case 8 ran. yield gave the answer B."
      },
      {
        "line": 7,
        "items": [
          "grade=B"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "print"
        },
        "hi": "grade print hua: B. Agle case me gira nahi.",
        "en": "grade printed: B. It did not fall into the next case."
      }
    ],
    "interviewHi": [
      "Arrow case me fall-through nahi hota, break ki zaroorat nahi.",
      "Block wale case me jawab yield se milta hai.",
      "Saare case cover karo; int par default lagao."
    ],
    "interviewEn": [
      "In an arrow case, fall-through does not happen; there is no need for break.",
      "In a block case, the answer is got from yield.",
      "Cover all cases; on an int, put default."
    ],
    "practice": {
      "qHi": "marks = 95 ho to grade kya hoga?",
      "qEn": "If marks = 95, what will the grade be?",
      "aHi": "95 / 10 = 9, isliye case 10, 9 chalega aur grade A hoga.",
      "aEn": "95 / 10 = 9, so case 10, 9 will run and the grade will be A."
    }
  },
  {
    "slug": "java-text-blocks",
    "chapter": "text-blocks",
    "titleHi": "Text Block: Left Space Kat Jata Hai",
    "titleEn": "Text Block: Left Space Is Cut",
    "summaryHi": "Band wale triple-quote ki jagah tay karti hai ki kitna left space katega.",
    "summaryEn": "The place of the closing triple-quote decides how much left space will be cut.",
    "kind": "array",
    "guess": {
      "qHi": "Text block ki line code me andar likhi hai. Left space text me jayega?",
      "qEn": "A text block line is written inside in code. Will the left space go into the text?",
      "optionsHi": [
        "Saara space jayega",
        "Common space kat jayega",
        "Compile error"
      ],
      "optionsEn": [
        "All space will go",
        "Common space will be cut",
        "Compile error"
      ],
      "correct": 1,
      "whyHi": "Compiler common left space hata deta hai. Band wale delimiter ki jagah yeh tay karti hai.",
      "whyEn": "The compiler removes the common left space. The place of the closing delimiter decides this."
    },
    "code": "String message = \"\"\"\n        Name: Meera\n        Score: 86\n        \"\"\";\nSystem.out.print(message);",
    "steps": [
      {
        "line": 1,
        "items": [
          "\"\"\""
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "shuru"
        },
        "hi": "Text block shuru hua. Iske baad nayi line zaroori hai.",
        "en": "The text block started. After this, a new line is necessary."
      },
      {
        "line": 2,
        "items": [
          "        Name: Meera"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "line 1"
        },
        "hi": "Pehli line. Left space code ke liye hai.",
        "en": "The first line. The left space is for the code."
      },
      {
        "line": 3,
        "items": [
          "        Score: 86"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "line 2"
        },
        "hi": "Dusri line, utna hi left space.",
        "en": "The second line, the same left space."
      },
      {
        "line": 4,
        "items": [
          "        \"\"\""
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "band"
        },
        "hi": "Band wala delimiter text ke barabar hai, isliye common space katega.",
        "en": "The closing delimiter is level with the text, so the common space will be cut."
      },
      {
        "line": 5,
        "items": [
          "Name: Meera",
          "Score: 86"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "print",
          "1": "print"
        },
        "hi": "Print me left space nahi hai. Sirf do line aayi.",
        "en": "There is no left space in the print. Only two lines came."
      }
    ],
    "interviewHi": [
      "Shuru wale triple-quote ke baad nayi line zaroori hai.",
      "Common left space compiler hata deta hai.",
      "Line ke aakhir wale space kat jate hain; pakka space chahiye to \\s likho."
    ],
    "interviewEn": [
      "After the starting triple-quote, a new line is necessary.",
      "The compiler removes the common left space.",
      "Spaces at the end of a line are cut; if a fixed space is needed, write \\s."
    ],
    "practice": {
      "qHi": "Band wala delimiter bahut left rakh dein to kya hoga?",
      "qEn": "If the closing delimiter is kept very far left, what will happen?",
      "aHi": "Text me faltu left space reh jayega, kyunki katne wala common space kam ho jayega.",
      "aEn": "Extra left space will remain in the text, because the common space to be cut will become less."
    }
  },
  {
    "slug": "java-sealed-classes",
    "chapter": "sealed-classes",
    "titleHi": "Sealed: List Ke Bahar Class Nahi",
    "titleEn": "Sealed: No Class Outside the List",
    "summaryHi": "permits wali list pakki hai. Switch me default nahi chahiye, compiler har case check karta hai.",
    "summaryEn": "The permits list is fixed. No default is needed in the switch; the compiler checks every case.",
    "kind": "array",
    "guess": {
      "qHi": "sealed interface Payment permits Card, Upi hai. Switch me default zaroori hai?",
      "qEn": "There is sealed interface Payment permits Card, Upi. Is default necessary in the switch?",
      "optionsHi": [
        "Haan, hamesha",
        "Nahi, dono case likh do to kaafi hai",
        "Sirf Card par"
      ],
      "optionsEn": [
        "Yes, always",
        "No, writing both cases is enough",
        "Only on Card"
      ],
      "correct": 1,
      "whyHi": "Compiler ko pata hai sirf Card aur Upi hain. Dono case likhe hon to default nahi chahiye.",
      "whyEn": "The compiler knows there are only Card and Upi. If both cases are written, default is not needed."
    },
    "code": "sealed interface Payment permits Card, Upi {}\nrecord Card(int amount) implements Payment {}\nrecord Upi(int amount) implements Payment {}\nPayment payment = new Upi(40);\nString label = switch (payment) {\n  case Card c -> \"card \" + c.amount();\n  case Upi u -> \"upi \" + u.amount();\n};",
    "steps": [
      {
        "line": 1,
        "items": [
          "Card",
          "Upi"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "permits",
          "1": "permits"
        },
        "hi": "List pakki hui: sirf Card aur Upi.",
        "en": "The list became fixed: only Card and Upi."
      },
      {
        "line": 2,
        "items": [
          "Card",
          "Upi"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [
          1
        ],
        "pointers": {
          "0": "record"
        },
        "hi": "Card record Payment bana. Record final hota hai.",
        "en": "The Card record became a Payment. A record is final."
      },
      {
        "line": 4,
        "items": [
          "payment",
          "Upi(40)"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "reference",
          "1": "object"
        },
        "hi": "payment me Upi object gaya, amount 40.",
        "en": "A Upi object went into payment, amount 40."
      },
      {
        "line": 6,
        "items": [
          "Card case",
          "Upi case"
        ],
        "active": [],
        "done": [],
        "dim": [
          0
        ],
        "pointers": {
          "1": "match"
        },
        "hi": "Card wala case nahi chala, kyunki object Upi hai.",
        "en": "The Card case did not run, because the object is a Upi."
      },
      {
        "line": 7,
        "items": [
          "upi 40"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "jawab"
        },
        "hi": "Upi wala case chala. Jawab: upi 40. Default nahi tha.",
        "en": "The Upi case ran. Answer: upi 40. There was no default."
      }
    ],
    "interviewHi": [
      "permits list ke bahar ki class compile error degi.",
      "Har permitted class final, sealed ya non-sealed hoti hai.",
      "Nayi class jodne par har switch error dega, jab tak naya case na likho."
    ],
    "interviewEn": [
      "A class outside the permits list will give a compile error.",
      "Every permitted class is final, sealed, or non-sealed.",
      "On adding a new class, every switch will give an error, until the new case is written."
    ],
    "practice": {
      "qHi": "List me teesri class Cash jod dein to purane switch ka kya hoga?",
      "qEn": "If a third class Cash is added to the list, what will happen to the old switch?",
      "aHi": "Compile error aayega, jab tak Cash ka case na likho. Yahi sealed ka fayda hai.",
      "aEn": "A compile error will come, until the Cash case is written. This is the benefit of sealed."
    }
  },
  {
    "slug": "java-project-service-notes",
    "chapter": "project-service-notes",
    "titleHi": "Service Notes: join Ke Baad Print",
    "titleEn": "Service Notes: Print After join",
    "summaryHi": "Do thread counter badhate hain. synchronized ginti bachata hai, join print ko rokta hai.",
    "summaryEn": "Two threads increase the counter. synchronized saves the count, join holds the print.",
    "kind": "array",
    "guess": {
      "qHi": "Dono thread 10000-10000 baar jodein aur synchronized ho, to total kitna?",
      "qEn": "Both threads add 10000 times each and there is synchronized, so what is the total?",
      "optionsHi": [
        "20000 se kam ho sakta hai",
        "Pakka 20000",
        "10000"
      ],
      "optionsEn": [
        "It can be less than 20000",
        "Fixed 20000",
        "10000"
      ],
      "correct": 1,
      "whyHi": "synchronized ek time par ek thread ko andar deta hai. Koi ginti nahi khoti, total 20000.",
      "whyEn": "synchronized gives one thread inside at one time. No count is lost; the total is 20000."
    },
    "code": "Files.writeString(file, \"Meera,40\");\nSystem.out.println(Files.readString(file));\nfirst.start(); second.start();\nfirst.join(); second.join();\nSystem.out.println(counter.total());",
    "steps": [
      {
        "line": 1,
        "items": [
          "file",
          "Meera,40"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "file",
          "1": "likha"
        },
        "hi": "Note file me likha gaya: Meera,40.",
        "en": "The note was written in the file: Meera,40."
      },
      {
        "line": 2,
        "items": [
          "Meera,40"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "wapas padha"
        },
        "hi": "File padh kar wahi wapas aaya. Round-trip sahi hai.",
        "en": "Reading the file, the same came back. The round-trip is right."
      },
      {
        "line": 3,
        "items": [
          "thread 1",
          "thread 2",
          "total"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [
          2
        ],
        "pointers": {
          "0": "10000 baar",
          "1": "10000 baar"
        },
        "hi": "Dono thread chale. Har ek 10000 baar jodega.",
        "en": "Both threads ran. Each will add 10000 times."
      },
      {
        "line": 4,
        "items": [
          "thread 1 done",
          "thread 2 done"
        ],
        "active": [],
        "done": [
          0,
          1
        ],
        "dim": [],
        "pointers": {
          "0": "join",
          "1": "join"
        },
        "hi": "main ruka raha, jab tak dono khatam na ho jayein.",
        "en": "main waited, until both finish."
      },
      {
        "line": 5,
        "items": [
          "total=20000"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "print"
        },
        "hi": "Total print hua: 20000. Ek bhi ginti nahi khoyi.",
        "en": "The total printed: 20000. Not even one count was lost."
      }
    ],
    "interviewHi": [
      "synchronized ek time par ek thread ko add() me deta hai.",
      "join() ke bina main aage badh kar aadha total print kar sakta hai.",
      "File me likh kar wapas padhna round-trip check hai."
    ],
    "interviewEn": [
      "synchronized gives one thread in add() at one time.",
      "Without join(), main can move ahead and print half the total.",
      "Writing in a file and reading back is a round-trip check."
    ],
    "practice": {
      "qHi": "synchronized hata dein to total kya hoga?",
      "qEn": "If synchronized is removed, what will the total be?",
      "aHi": "20000 se kam aa sakta hai, kyunki do thread ek dusre ki ginti mita sakte hain.",
      "aEn": "It can come less than 20000, because two threads can erase each other's count."
    }
  },
  {
    "slug": "java-strategy",
    "chapter": "strategy",
    "titleHi": "Strategy: Rule Badlo, Code Nahi",
    "titleEn": "Strategy: Change the Rule, Not the Code",
    "summaryHi": "Checkout interface ko bulata hai. Rule badalna matlab reference badalna.",
    "summaryEn": "Checkout calls the interface. Changing the rule means changing the reference.",
    "kind": "array",
    "guess": {
      "qHi": "price 100 hai, FlatDiscount 15 kam karta hai. total kitna?",
      "qEn": "The price is 100, FlatDiscount reduces 15. What is the total?",
      "optionsHi": [
        "85",
        "90",
        "100"
      ],
      "optionsEn": [
        "85",
        "90",
        "100"
      ],
      "correct": 0,
      "whyHi": "100 - 15 = 85. Flat rule chala.",
      "whyEn": "100 - 15 = 85. The flat rule ran."
    },
    "code": "Checkout checkout = new Checkout(new FlatDiscount());\nSystem.out.println(checkout.total(100));\ncheckout.setRule(new PercentDiscount());\nSystem.out.println(checkout.total(100));",
    "steps": [
      {
        "line": 1,
        "items": [
          "Checkout",
          "FlatDiscount"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "main code",
          "1": "rule"
        },
        "hi": "Checkout ko flat rule mila. Checkout ko class ka naam nahi pata, sirf Discount pata hai.",
        "en": "Checkout got the flat rule. Checkout does not know the class name, only Discount."
      },
      {
        "line": 2,
        "items": [
          "100",
          "85"
        ],
        "active": [
          1
        ],
        "done": [
          0
        ],
        "dim": [],
        "pointers": {
          "1": "total"
        },
        "hi": "total ne rule.apply(100) bulaya. 100 - 15 = 85 print hua.",
        "en": "total called rule.apply(100). 100 - 15 = 85 printed."
      },
      {
        "line": 3,
        "items": [
          "Checkout",
          "PercentDiscount"
        ],
        "active": [
          1
        ],
        "done": [
          0
        ],
        "dim": [],
        "pointers": {
          "1": "naya rule"
        },
        "hi": "Rule badal gaya. Checkout ka code ek line bhi nahi badla.",
        "en": "The rule changed. Not even one line of Checkout's code changed."
      },
      {
        "line": 4,
        "items": [
          "100",
          "90"
        ],
        "active": [
          1
        ],
        "done": [
          0
        ],
        "dim": [],
        "pointers": {
          "1": "total"
        },
        "hi": "Ab percent rule chala: 100 - 10 = 90 print hua.",
        "en": "Now the percent rule ran: 100 - 10 = 90 printed."
      },
      {
        "line": 4,
        "items": [
          "85",
          "90"
        ],
        "active": [],
        "done": [
          0,
          1
        ],
        "dim": [],
        "pointers": {
          "0": "flat",
          "1": "percent"
        },
        "hi": "Ek hi Checkout, do rule, do jawab. Yahi strategy hai.",
        "en": "One Checkout, two rules, two answers. This is strategy."
      }
    ],
    "interviewHi": [
      "Har rule alag class me, sab ek interface ke peeche.",
      "Naya rule matlab nayi class; main code nahi badalta.",
      "Do pakke rule ke liye if-else saaf hai, strategy zyada hai."
    ],
    "interviewEn": [
      "Every rule in a separate class, all behind one interface.",
      "A new rule means a new class; the main code does not change.",
      "For two fixed rules, if-else is clean; strategy is too much."
    ],
    "practice": {
      "qHi": "Student discount 20 kam kare to 100 par total kitna?",
      "qEn": "If student discount reduces 20, what is the total on 100?",
      "aHi": "80. Nayi class ya lambda pass kar do, Checkout nahi badlega.",
      "aEn": "80. Pass a new class or a lambda; Checkout will not change."
    }
  },
  {
    "slug": "java-builder",
    "chapter": "builder",
    "titleHi": "Builder: Naam Ke Saath Value",
    "titleEn": "Builder: Value With a Name",
    "summaryHi": "Har setter this return karta hai, isliye call judte hain. build() check karke label deta hai.",
    "summaryEn": "Every setter returns this, so calls join. build() checks and gives the label.",
    "kind": "array",
    "guess": {
      "qHi": "new Label.Builder().build() me size kya hoga, jab default medium hai?",
      "qEn": "In new Label.Builder().build(), what will the size be, when the default is medium?",
      "optionsHi": [
        "null",
        "medium",
        "Compile error"
      ],
      "optionsEn": [
        "null",
        "medium",
        "Compile error"
      ],
      "correct": 1,
      "whyHi": "Kuch set nahi kiya, isliye default medium chala.",
      "whyEn": "Nothing was set, so the default medium ran."
    },
    "code": "Label first = new Label.Builder()\n    .size(\"large\")\n    .cheese(true)\n    .build();\nSystem.out.println(first);",
    "steps": [
      {
        "line": 1,
        "items": [
          "Builder",
          "size=medium"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [
          1
        ],
        "pointers": {
          "0": "builder",
          "1": "default"
        },
        "hi": "Builder bana. Size abhi default medium hai.",
        "en": "The builder is made. Size is still the default medium."
      },
      {
        "line": 2,
        "items": [
          "size=large"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "size()"
        },
        "hi": "size large set hua. Method ne this return kiya, isliye agli call judi.",
        "en": "Size large was set. The method returned this, so the next call joined."
      },
      {
        "line": 3,
        "items": [
          "cheese=true"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "cheese()"
        },
        "hi": "Cheese true set hua. Builder wapas mila.",
        "en": "Cheese true was set. The builder was got back."
      },
      {
        "line": 4,
        "items": [
          "Label",
          "large cheese"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "build()",
          "1": "check pass"
        },
        "hi": "build() ne check kiya, phir asal Label diya.",
        "en": "build() checked, then gave the real Label."
      },
      {
        "line": 5,
        "items": [
          "large cheese"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "print"
        },
        "hi": "Print hua: large cheese.",
        "en": "Printed: large cheese."
      }
    ],
    "interviewHi": [
      "Har setter this return karta hai, isliye chaining chalti hai.",
      "build() check ki ek jagah hai; galat object banta hi nahi.",
      "Ek-do value ke liye constructor ya record saaf hai."
    ],
    "interviewEn": [
      "Every setter returns this, so chaining runs.",
      "build() is the one place of checks; a wrong object is not made at all.",
      "For one or two values, a constructor or record is clean."
    ],
    "practice": {
      "qHi": "Setter return null kar de to kya hoga?",
      "qEn": "If a setter returns null, what will happen?",
      "aHi": "Agli call null par chalegi aur NullPointerException aayega.",
      "aEn": "The next call will run on null and a NullPointerException will come."
    }
  },
  {
    "slug": "java-factory",
    "chapter": "factory",
    "titleHi": "Factory: Naam Do, Thali Lo",
    "titleEn": "Factory: Give a Name, Take a Thali",
    "summaryHi": "Caller naam deta hai, factory class chunti hai. Galat naam par turant error.",
    "summaryEn": "The caller gives a name, the factory chooses the class. On a wrong name, an error at once.",
    "kind": "array",
    "guess": {
      "qHi": "create(\"vegg\") par kya hona chahiye?",
      "qEn": "On create(\"vegg\"), what should happen?",
      "optionsHi": [
        "Default veg thali mile",
        "IllegalArgumentException aaye",
        "null mile"
      ],
      "optionsEn": [
        "A default veg thali is got",
        "IllegalArgumentException comes",
        "null is got"
      ],
      "correct": 1,
      "whyHi": "Galat naam par turant error aana chahiye. Default dene se bug chhup jayega.",
      "whyEn": "On a wrong name, an error should come at once. On giving a default, the bug will hide."
    },
    "code": "Thali first = create(\"veg\");\nThali second = create(\"egg\");\nSystem.out.println(first.kind());\nSystem.out.println(second.kind());",
    "steps": [
      {
        "line": 1,
        "items": [
          "\"veg\"",
          "VegThali"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "naam",
          "1": "factory ne banaya"
        },
        "hi": "Caller ne naam diya. Factory ne VegThali banayi.",
        "en": "The caller gave a name. The factory made a VegThali."
      },
      {
        "line": 2,
        "items": [
          "\"egg\"",
          "EggThali"
        ],
        "active": [
          0,
          1
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "naam",
          "1": "factory ne banaya"
        },
        "hi": "Naam egg mila, EggThali bani. Caller ne class ka naam nahi likha.",
        "en": "The name egg was got, an EggThali was made. The caller did not write the class name."
      },
      {
        "line": 3,
        "items": [
          "veg"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "kind()"
        },
        "hi": "first.kind() se veg print hua.",
        "en": "veg printed from first.kind()."
      },
      {
        "line": 4,
        "items": [
          "egg"
        ],
        "active": [
          0
        ],
        "done": [],
        "dim": [],
        "pointers": {
          "0": "kind()"
        },
        "hi": "second.kind() se egg print hua.",
        "en": "egg printed from second.kind()."
      },
      {
        "line": 4,
        "items": [
          "veg",
          "egg"
        ],
        "active": [],
        "done": [
          0,
          1
        ],
        "dim": [],
        "pointers": {
          "0": "Thali",
          "1": "Thali"
        },
        "hi": "Dono jawab Thali type ke hain. Caller interface se kaam karta hai.",
        "en": "Both answers are of Thali type. The caller works with the interface."
      }
    ],
    "interviewHi": [
      "Factory object banana ek jagah rakhti hai.",
      "Galat naam par turant error feko, default mat do.",
      "Jawab ko asal class me mat badlo; kaam interface me rakho."
    ],
    "interviewEn": [
      "A factory keeps making objects at one place.",
      "On a wrong name, throw an error at once; do not give a default.",
      "Do not change the answer into the real class; keep the work in the interface."
    ],
    "practice": {
      "qHi": "Nayi PaneerThali jodni ho to kahan badlav hoga?",
      "qEn": "If a new PaneerThali has to be added, where will the change happen?",
      "aHi": "Sirf factory me ek case judega. Caller ka code nahi badlega.",
      "aEn": "Only one case will join in the factory. The caller's code will not change."
    }
  }
];
