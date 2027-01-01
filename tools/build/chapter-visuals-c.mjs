// Chapter visuals C: java-core chapters 31-40.
// One sticking point per visual. Orange = active, green = done/matched.

export const CHAPTER_VISUALS_C = [
  {
    slug: "java-maps",
    chapter: "maps",
    titleHi: "Maps: Same Key Par Put, Value Badli",
    titleEn: "Maps: Put on the Same Key Changes the Value",
    summaryHi: "Same key par dobara put karne se nayi jodi nahi banti; purani value badal jati hai aur size wahi rehta hai.",
    summaryEn: "Putting again on the same key does not make a new pair; the old value changes and the size stays the same.",
    kind: "array",
    guess: {
      qHi: "scores me Aman=80 aur Meera=90 hai. scores.put(\"Aman\", 85) ke baad size kya hoga?",
      qEn: "scores has Aman=80 and Meera=90. After scores.put(\"Aman\", 85), what will the size be?",
      optionsHi: [
        "3, nayi jodi bani",
        "2, Aman ki value badli",
        "Compile error"
      ],
      optionsEn: [
        "3, a new pair is made",
        "2, Aman value changed",
        "Compile error"
      ],
      correct: 1,
      whyHi: "Key Aman pehle se hai. Dobara put purani value 80 ko 85 se badal deta hai. Jodiyan 2 hi rehti hain.",
      whyEn: "The key Aman is already there. Putting again changes the old value 80 to 85. The pairs stay 2."
    },
    code: [
      "LinkedHashMap<String, Integer> scores = new LinkedHashMap<>();",
      "scores.put(\"Aman\", 80);",
      "scores.put(\"Meera\", 90);",
      "scores.put(\"Aman\", 85);",
      "System.out.println(scores.size());",
      "System.out.println(scores.get(\"Aman\"));",
      "System.out.println(scores.getOrDefault(\"Ravi\", 0));",
    ].join("\n"),
    steps: [
      {
        line: 2,
        items: [
          "Aman=80"
        ],
        active: [
          0
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "key Aman"
        },
        hi: "scores.put(\"Aman\", 80) se pehli jodi bani: Aman=80. Size ab 1 hai.",
        en: "scores.put(\"Aman\", 80) made the first pair: Aman=80. The size is now 1."
      },
      {
        line: 3,
        items: [
          "Aman=80",
          "Meera=90"
        ],
        active: [
          1
        ],
        done: [
          0
        ],
        dim: [],
        pointers: {
          "1": "key Meera"
        },
        hi: "scores.put(\"Meera\", 90) se dusri jodi bani. Size ab 2 hai.",
        en: "scores.put(\"Meera\", 90) made the second pair. The size is now 2."
      },
      {
        line: 4,
        items: [
          "Aman=85",
          "Meera=90"
        ],
        active: [
          0
        ],
        done: [
          1
        ],
        dim: [],
        pointers: {
          "0": "same key"
        },
        hi: "scores.put(\"Aman\", 85): key Aman pehle se hai, isliye value 80 badal kar 85 ho gayi. Nayi jodi nahi bani.",
        en: "scores.put(\"Aman\", 85): the key Aman is already there, so the value changed from 80 to 85. A new pair was not made."
      },
      {
        line: 6,
        items: [
          "Aman=85",
          "Meera=90",
          "size=2"
        ],
        active: [
          2
        ],
        done: [
          0,
          1
        ],
        dim: [],
        pointers: {
          "2": "printed"
        },
        hi: "Output: 2, phir 85. Teen put hue, par jodiyan 2 hain aur Aman ki value 85 hai.",
        en: "Output: 2, then 85. Three puts happened, but the pairs are 2 and Aman value is 85."
      },
      {
        line: 7,
        items: [
          "Aman=85",
          "Meera=90",
          "Ravi→0"
        ],
        active: [
          2
        ],
        done: [
          0,
          1
        ],
        dim: [],
        pointers: {
          "2": "default"
        },
        hi: "Ravi key map me nahi hai. getOrDefault(\"Ravi\", 0) ne default 0 diya. Output: 0. get hota toh null milta.",
        en: "The Ravi key is not in the map. getOrDefault(\"Ravi\", 0) gave the default 0. Output: 0. With get, null would be found."
      }
    ],
    interviewHi: [
      "Map me har key ek baar hoti hai; same key par dobara put purani value badal deta hai, size nahi badhta.",
      "Missing key par get null deta hai; int me dalne par NullPointerException aata hai, isliye getOrDefault safe hai.",
      "HashMap ka order pakka nahi, LinkedHashMap jodne wala order aur TreeMap sorted key order rakhta hai."
    ],
    interviewEn: [
      "Every key in a map is once; putting again on the same key changes the old value, the size does not grow.",
      "On a missing key, get gives null; putting it into an int brings NullPointerException, so getOrDefault is safe.",
      "HashMap order is not fixed, LinkedHashMap keeps adding order, and TreeMap keeps sorted key order."
    ],
    practice: {
      qHi: "price me Apple=50, Banana=30 hai. price.put(\"Apple\", 55) ke baad price.get(\"Apple\") aur size kya honge?",
      qEn: "price has Apple=50, Banana=30. After price.put(\"Apple\", 55), what will price.get(\"Apple\") and the size be?",
      aHi: "get 55 dega aur size 2 rahega. Apple key pehle se thi, sirf value badli.",
      aEn: "get will give 55 and the size will stay 2. The Apple key was already there; only the value changed."
    }
  },
  {
    slug: "java-collections-class",
    chapter: "collections-class",
    titleHi: "Collections: Sort Ke Baad Hi binarySearch",
    titleEn: "Collections: binarySearch Only After Sort",
    summaryHi: "binarySearch sorted list par hi sahi chalta hai. Pehle sort, phir beech se dhundhna.",
    summaryEn: "binarySearch runs correctly only on a sorted list. First sort, then search from the middle.",
    kind: "array",
    guess: {
      qHi: "marks = [70, 40, 90] bina sort kiye binarySearch(marks, 40) chalaya. Kya hoga?",
      qEn: "marks = [70, 40, 90] and binarySearch(marks, 40) is run without sorting. What will happen?",
      optionsHi: [
        "Index 1 milega",
        "Galat jawab mil sakta hai, error nahi",
        "Compile error"
      ],
      optionsEn: [
        "Index 1 will be found",
        "A wrong answer can be found, no error",
        "Compile error"
      ],
      correct: 1,
      whyHi: "binarySearch sorted order maan kar beech se dhundhta hai. Bina sort ke woh galat hisse me ja sakta hai aur 40 hote hue bhi negative jawab de sakta hai. Error nahi aata, isliye galti chhup jati hai.",
      whyEn: "binarySearch searches from the middle assuming sorted order. Without sorting it can go to the wrong part and give a negative answer even though 40 is there. No error comes, so the mistake hides."
    },
    code: [
      "List<Integer> marks = new ArrayList<>(List.of(70, 40, 90));",
      "Collections.sort(marks);",
      "System.out.println(marks);",
      "System.out.println(Collections.binarySearch(marks, 70));",
      "System.out.println(Collections.max(marks));",
    ].join("\n"),
    steps: [
      {
        line: 1,
        items: [
          70,
          40,
          90
        ],
        active: [
          0,
          1,
          2
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "index 0",
          "2": "index 2"
        },
        hi: "List bani: [70, 40, 90]. Yeh sorted nahi hai, isliye abhi binarySearch nahi chalana.",
        en: "The list is made: [70, 40, 90]. This is not sorted, so binarySearch should not run yet."
      },
      {
        line: 2,
        items: [
          40,
          70,
          90
        ],
        active: [
          0,
          1,
          2
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "small",
          "2": "big"
        },
        hi: "Collections.sort(marks) ne list chhote se bade order me kar di: [40, 70, 90]. Output: [40, 70, 90].",
        en: "Collections.sort(marks) put the list in small-to-big order: [40, 70, 90]. Output: [40, 70, 90]."
      },
      {
        line: 4,
        items: [
          40,
          70,
          90
        ],
        active: [
          1
        ],
        done: [],
        dim: [
          0,
          2
        ],
        pointers: {
          "1": "middle"
        },
        hi: "binarySearch pehle beech wala dekhta hai: index 1 par 70 hai. Wahi dhundhna tha, mil gaya.",
        en: "binarySearch first sees the middle one: at index 1 is 70. That was to be found; it is found."
      },
      {
        line: 4,
        items: [
          40,
          70,
          90
        ],
        active: [],
        done: [
          1
        ],
        dim: [
          0,
          2
        ],
        pointers: {
          "1": "index 1"
        },
        hi: "Output: 1. Sorted list me 70 index 1 par hai.",
        en: "Output: 1. In the sorted list, 70 is at index 1."
      },
      {
        line: 5,
        items: [
          40,
          70,
          90
        ],
        active: [],
        done: [
          2
        ],
        dim: [
          0,
          1
        ],
        pointers: {
          "2": "max"
        },
        hi: "Collections.max(marks) sabse badi value deta hai. Output: 90.",
        en: "Collections.max(marks) gives the biggest value. Output: 90."
      }
    ],
    interviewHi: [
      "binarySearch se pehle list sorted honi chahiye, usi order me jis me dhundh rahe ho; bina sort ke jawab galat aata hai, error nahi.",
      "Value na mile toh binarySearch negative number deta hai; -3 ka matlab hai value index 2 par ghusegi.",
      "Khali list par min/max NoSuchElementException deta hai, aur unmodifiableList sirf padhne wala view hai."
    ],
    interviewEn: [
      "Before binarySearch, the list must be sorted in the order being searched; without sorting the answer is wrong, no error comes.",
      "If the value is not found, binarySearch gives a negative number; -3 means the value will fit at index 2.",
      "min/max on an empty list gives NoSuchElementException, and unmodifiableList is a read-only view."
    ],
    practice: {
      qHi: "names sort ke baad [Aman, Meera, Rahul] hai. binarySearch(names, \"Rahul\") kya dega?",
      qEn: "After sorting, names is [Aman, Meera, Rahul]. What will binarySearch(names, \"Rahul\") give?",
      aHi: "2 dega. Sorted list me Rahul index 2 par hai.",
      aEn: "It will give 2. In the sorted list, Rahul is at index 2."
    }
  },
  {
    slug: "java-project-gate-register",
    chapter: "project-gate-register",
    titleHi: "Gate Register: Dusra Swipe, Fee Ek Baar",
    titleEn: "Gate Register: Second Swipe, Fee Once",
    summaryHi: "Rahul do baar swipe karta hai, par unique naam se fee ek hi baar judti hai. Total 130, 170 nahi.",
    summaryEn: "Rahul swipes two times, but from unique names the fee is added only once. Total 130, not 170.",
    kind: "array",
    guess: {
      qHi: "Swipes: Rahul, Meera, Rahul, Aman. Fee: Rahul 40, Meera 50, Aman 40. Unique naam par total kitna hoga?",
      qEn: "Swipes: Rahul, Meera, Rahul, Aman. Fee: Rahul 40, Meera 50, Aman 40. On unique names, what will the total be?",
      optionsHi: [
        "170",
        "130",
        "90"
      ],
      optionsEn: [
        "170",
        "130",
        "90"
      ],
      correct: 1,
      whyHi: "Unique naam Aman, Meera, Rahul hain. Total 40 + 50 + 40 = 130. 170 tab aata jab Rahul ki fee do baar judti.",
      whyEn: "The unique names are Aman, Meera, Rahul. Total 40 + 50 + 40 = 130. 170 would come if Rahul's fee were added two times."
    },
    code: [
      "List<String> swipes = List.of(\"Rahul\", \"Meera\", \"Rahul\", \"Aman\");",
      "TreeSet<String> unique = new TreeSet<>(swipes);",
      "int total = 0;",
      "for (String name : unique) {",
      "  total += fee.getOrDefault(name, 0);",
      "}",
      "System.out.println(\"Total: \" + total);",
    ].join("\n"),
    steps: [
      {
        line: 1,
        items: [
          "Rahul",
          "Meera",
          "Rahul",
          "Aman"
        ],
        active: [
          0,
          2
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "swipe 1",
          "2": "swipe 3"
        },
        hi: "Swipe list me Rahul do baar hai. Kul swipe 4 hain. List duplicate rakhti hai, yeh asli record hai.",
        en: "In the swipe list, Rahul is two times. Total swipes are 4. The list keeps duplicates; this is the real record."
      },
      {
        line: 2,
        items: [
          "Aman",
          "Meera",
          "Rahul"
        ],
        active: [
          0,
          1,
          2
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "sorted",
          "2": "once"
        },
        hi: "TreeSet ne duplicate Rahul hataya aur naam sorted kar diye: Aman, Meera, Rahul.",
        en: "TreeSet removed the duplicate Rahul and sorted the names: Aman, Meera, Rahul."
      },
      {
        line: 5,
        items: [
          "Aman 40",
          "Meera",
          "Rahul",
          "total=40"
        ],
        active: [
          0,
          3
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "name",
          "3": "total"
        },
        hi: "Loop me Aman aaya. Fee 40 mili, total 0 + 40 = 40.",
        en: "Aman came in the loop. Fee 40 was found, total 0 + 40 = 40."
      },
      {
        line: 5,
        items: [
          "Aman 40",
          "Meera 50",
          "Rahul",
          "total=90"
        ],
        active: [
          1,
          3
        ],
        done: [
          0
        ],
        dim: [],
        pointers: {
          "1": "name",
          "3": "total"
        },
        hi: "Meera aayi. Fee 50 mili, total 40 + 50 = 90.",
        en: "Meera came. Fee 50 was found, total 40 + 50 = 90."
      },
      {
        line: 7,
        items: [
          "Aman 40",
          "Meera 50",
          "Rahul 40",
          "total=130"
        ],
        active: [],
        done: [
          0,
          1,
          2,
          3
        ],
        dim: [],
        pointers: {
          "3": "printed"
        },
        hi: "Rahul ek baar aaya, fee 40 judi, total 90 + 40 = 130. Output: Total: 130. Dusra swipe fee me nahi juda.",
        en: "Rahul came once, fee 40 was added, total 90 + 40 = 130. Output: Total: 130. The second swipe was not added in the fee."
      }
    ],
    interviewHi: [
      "List har swipe ka record rakhti hai, TreeSet duplicate hatakar sorted unique naam deta hai, aur map naam se fee deta hai.",
      "Fee ke liye getOrDefault(name, 0) use karte hain, kyunki missing naam par get null dekar program gira sakta hai.",
      "Fee har swipe par ho toh set se duplicate hatana galat hai; tab har naam ki ginti map me rakhni chahiye."
    ],
    interviewEn: [
      "The list keeps the record of every swipe, TreeSet removes duplicates and gives sorted unique names, and the map gives the fee from the name.",
      "For the fee we use getOrDefault(name, 0), because on a missing name get gives null and can crash the program.",
      "If the fee is on every swipe, removing duplicates with a set is wrong; then the count of every name should be kept in a map."
    ],
    practice: {
      qHi: "Swipes: Asha, Ravi, Asha. Fee: Asha 30, Ravi 20. Unique naam par total kitna hoga?",
      qEn: "Swipes: Asha, Ravi, Asha. Fee: Asha 30, Ravi 20. On unique names, what will the total be?",
      aHi: "50 hoga. Unique naam Asha aur Ravi hain, 30 + 20 = 50. Asha ka dusra swipe fee me nahi judega.",
      aEn: "It will be 50. The unique names are Asha and Ravi, 30 + 20 = 50. Asha's second swipe will not be added in the fee."
    }
  },
  {
    slug: "java-object-class",
    chapter: "object-class",
    titleHi: "Object Class: equals Ke Saath hashCode Bhi",
    titleEn: "Object Class: hashCode Together with equals",
    summaryHi: "Same id wale do Card barabar hain. hashCode bhi id se bane, tabhi HashSet duplicate rokta hai.",
    summaryEn: "Two Cards with the same id are equal. hashCode should also be made from the id; only then HashSet stops the duplicate.",
    kind: "array",
    guess: {
      qHi: "Card me equals id par hai, par hashCode override nahi kiya. HashSet me do Card(\"L18\") dalne par size kya hoga?",
      qEn: "In Card, equals is on id, but hashCode is not overridden. On putting two Card(\"L18\") in a HashSet, what will the size be?",
      optionsHi: [
        "1",
        "2",
        "Compile error"
      ],
      optionsEn: [
        "1",
        "2",
        "Compile error"
      ],
      correct: 1,
      whyHi: "HashSet pehle hashCode se bucket chunta hai. Default hashCode har object ko alag number deta hai, isliye dono alag bucket me gaye aur equals check hi nahi hua. Size 2 raha.",
      whyEn: "HashSet first chooses a bucket from hashCode. The default hashCode gives a different number to every object, so both went to different buckets and the equals check did not happen. The size stayed 2."
    },
    code: [
      "Card c1 = new Card(\"L18\");",
      "Card c2 = new Card(\"L18\");",
      "System.out.println(c1);",
      "System.out.println(c1.equals(c2));",
      "Set<Card> cards = new HashSet<>();",
      "cards.add(c1);",
      "cards.add(c2);",
      "System.out.println(cards.size());",
    ].join("\n"),
    steps: [
      {
        line: 1,
        items: [
          "c1→obj1",
          "id=L18"
        ],
        active: [
          0,
          1
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "c1",
          "1": "object 1"
        },
        hi: "new Card(\"L18\") se pehla object bana. c1 use point karta hai, id L18 hai.",
        en: "new Card(\"L18\") made the first object. c1 points to it; the id is L18."
      },
      {
        line: 2,
        items: [
          "c1→obj1",
          "id=L18",
          "c2→obj2",
          "id=L18"
        ],
        active: [
          2,
          3
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "c1",
          "2": "c2"
        },
        hi: "Dusra new Card(\"L18\") dusra object hai. Object alag hai, par id ek hai.",
        en: "The second new Card(\"L18\") is a second object. The object is different, but the id is one."
      },
      {
        line: 3,
        items: [
          "c1→obj1",
          "Card L18",
          "c2→obj2",
          "id=L18"
        ],
        active: [
          1
        ],
        done: [],
        dim: [
          0,
          2,
          3
        ],
        pointers: {
          "1": "toString"
        },
        hi: "println andar se toString() call karta hai. Override hai, isliye saaf output: Card L18. Bina override ke Card@6d06d69c jaisa aata.",
        en: "println calls toString() from inside. It is overridden, so clean output: Card L18. Without override, text like Card@6d06d69c would come."
      },
      {
        line: 4,
        items: [
          "id=L18",
          "equals→true",
          "id=L18"
        ],
        active: [
          0,
          2
        ],
        done: [
          1
        ],
        dim: [],
        pointers: {
          "0": "c1.id",
          "2": "c2.id"
        },
        hi: "c1.equals(c2) id compare karta hai. Dono L18 hain, isliye output: true. hashCode bhi id se banta hai, isliye dono ka hash ek hai.",
        en: "c1.equals(c2) compares the id. Both are L18, so output: true. hashCode is also made from the id, so both hashes are one."
      },
      {
        line: 8,
        items: [
          "set: L18",
          "size=1"
        ],
        active: [],
        done: [
          0,
          1
        ],
        dim: [],
        pointers: {
          "0": "in set",
          "1": "printed"
        },
        hi: "Set me c1 gaya. c2 ka hash aur id c1 jaisa hai, isliye set ne duplicate mana aur nahi liya. Output: 1.",
        en: "c1 went into the set. The hash and id of c2 are like c1, so the set took it as duplicate and did not take it. Output: 1."
      }
    ],
    interviewHi: [
      "equals override karo toh hashCode bhi saath override karo; barabar object ka hash barabar hona chahiye, warna HashSet duplicate rakh lega.",
      "toString override na karo toh print me ClassName@hexHashCode aata hai; override karne se saaf data dikhta hai.",
      "Set me dalne ke baad hashCode wali field badli toh object galat bucket me phas jata hai; id ko final rakho."
    ],
    interviewEn: [
      "If you override equals, override hashCode together; the hash of equal objects should be equal, otherwise HashSet will keep duplicates.",
      "If toString is not overridden, ClassName@hexHashCode comes in print; on overriding, clean data shows.",
      "If the hashCode field is changed after putting in a set, the object gets stuck in the wrong bucket; keep the id final."
    ],
    practice: {
      qHi: "Student me equals aur hashCode dono roll par hain. Set me roll 7, roll 7, roll 8 dalne par size kya hoga?",
      qEn: "In Student, both equals and hashCode are on roll. On putting roll 7, roll 7, roll 8 in a set, what will the size be?",
      aHi: "2 hoga. Roll 7 wale do student barabar hain, ek hi raha. Roll 8 alag hai.",
      aEn: "It will be 2. The two students of roll 7 are equal; only one stayed. Roll 8 is different."
    }
  },
  {
    slug: "java-comparable-comparator",
    chapter: "comparable-comparator",
    titleHi: "Comparable: Marks Barabar, Naam Se Faisla",
    titleEn: "Comparable: Marks Equal, Decision by Name",
    summaryHi: "compareTo pehle marks dekhta hai. Marks barabar hon toh naam se order tay hota hai.",
    summaryEn: "compareTo first sees marks. If marks are equal, the order is fixed by name.",
    kind: "array",
    guess: {
      qHi: "Ravi ke marks 80 aur Aman ke marks 80 hain. compareTo pehle marks, phir naam dekhta hai. Sort me kaun pehle aayega?",
      qEn: "Ravi marks are 80 and Aman marks are 80. compareTo first sees marks, then name. Who will come first in sorting?",
      optionsHi: [
        "Ravi, kyunki pehle juda tha",
        "Aman, kyunki naam pehle hai",
        "Dono ek mane jayenge"
      ],
      optionsEn: [
        "Ravi, because he was added first",
        "Aman, because the name is first",
        "Both will be taken as one"
      ],
      correct: 1,
      whyHi: "Marks barabar hain, isliye dusra niyam naam chala. Aman naam Ravi se pehle hai, isliye Aman pehle aayega. Dono alag student hain, ek nahi mane jayenge.",
      whyEn: "Marks are equal, so the second rule, name, ran. The name Aman is before Ravi, so Aman will come first. Both are different students; they will not be taken as one."
    },
    code: [
      "List<Student> students = new ArrayList<>();",
      "students.add(new Student(\"Ravi\", 80));",
      "students.add(new Student(\"Aman\", 80));",
      "students.add(new Student(\"Meera\", 90));",
      "Collections.sort(students);",
      "for (Student s : students) System.out.println(s);",
    ].join("\n"),
    steps: [
      {
        line: 3,
        items: [
          "Ravi 80",
          "Aman 80",
          "Meera 90"
        ],
        active: [
          0,
          1,
          2
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "added 1",
          "2": "added 3"
        },
        hi: "List judne ke order me hai: Ravi 80, Aman 80, Meera 90. Abhi sort nahi hua.",
        en: "The list is in adding order: Ravi 80, Aman 80, Meera 90. Sorting has not happened yet."
      },
      {
        line: 5,
        items: [
          "Ravi 80",
          "Aman 80",
          "Meera 90"
        ],
        active: [
          0,
          1
        ],
        done: [],
        dim: [
          2
        ],
        pointers: {
          "0": "marks 80",
          "1": "marks 80"
        },
        hi: "Sort Ravi aur Aman ko compare karta hai. Marks dono 80, barabar. Ab dusra niyam chalega.",
        en: "Sorting compares Ravi and Aman. Marks of both are 80, equal. Now the second rule will run."
      },
      {
        line: 5,
        items: [
          "Aman 80",
          "Ravi 80",
          "Meera 90"
        ],
        active: [
          0,
          1
        ],
        done: [],
        dim: [
          2
        ],
        pointers: {
          "0": "name first",
          "1": "name later"
        },
        hi: "Naam compare hua: Aman, Ravi se pehle hai. Isliye Aman aage aaya, Ravi peeche gaya.",
        en: "Names are compared: Aman is before Ravi. So Aman came ahead, Ravi went behind."
      },
      {
        line: 5,
        items: [
          "Aman 80",
          "Ravi 80",
          "Meera 90"
        ],
        active: [
          2
        ],
        done: [
          0,
          1
        ],
        dim: [],
        pointers: {
          "2": "marks 90"
        },
        hi: "Meera ke marks 90 sabse bade hain, isliye woh sabse baad me rahi. Sort pura hua.",
        en: "Meera marks 90 are the biggest, so she stayed last. Sorting is complete."
      },
      {
        line: 6,
        items: [
          "Aman 80",
          "Ravi 80",
          "Meera 90"
        ],
        active: [],
        done: [
          0,
          1,
          2
        ],
        dim: [],
        pointers: {
          "0": "printed",
          "2": "printed"
        },
        hi: "Output: Aman 80, phir Ravi 80, phir Meera 90. Marks pehle, naam dusra niyam hai.",
        en: "Output: Aman 80, then Ravi 80, then Meera 90. Marks are the first rule, name is the second."
      }
    ],
    interviewHi: [
      "Comparable class ke andar ek natural order deta hai; Comparator bahar ka niyam hai, isliye kai order ban sakte hain bina class badle.",
      "compareTo me a - b mat likho; bade number par overflow se sign ulta ho jata hai. Integer.compare safe hai.",
      "TreeSet duplicate compareTo se pehchanta hai; sirf marks par compareTo ho toh same marks wale do student ek mane jayenge."
    ],
    interviewEn: [
      "Comparable gives one natural order inside the class; Comparator is a rule from outside, so many orders can be made without changing the class.",
      "Do not write a - b in compareTo; on big numbers, overflow reverses the sign. Integer.compare is safe.",
      "TreeSet recognises duplicates from compareTo; if compareTo is only on marks, two students with the same marks will be taken as one."
    ],
    practice: {
      qHi: "marks = [70, 40, 90] ko Collections.sort ke baad reverseOrder se sort karein toh kya print hoga?",
      qEn: "If marks = [70, 40, 90] is sorted with reverseOrder after Collections.sort, what will print?",
      aHi: "[90, 70, 40] print hoga. Natural order chhote se bada hai, reverseOrder use ulta kar deta hai.",
      aEn: "[90, 70, 40] will print. The natural order is small to big; reverseOrder reverses it."
    }
  },
  {
    slug: "java-generics",
    chapter: "generics",
    titleHi: "Generics: Galat Type Compile Time Par Ruka",
    titleEn: "Generics: Wrong Type Stopped at Compile Time",
    summaryHi: "Box<String> me sirf String jayega. Galat type program chalne se pehle hi ruk jata hai.",
    summaryEn: "Only String will go in Box<String>. A wrong type stops before the program runs.",
    kind: "array",
    guess: {
      qHi: "Box<String> city = new Box<>(); ke baad city.set(90) likha. Kya hoga?",
      qEn: "After Box<String> city = new Box<>();, city.set(90) is written. What will happen?",
      optionsHi: [
        "90 box me jayega",
        "Compile error aayega",
        "Program chalte waqt girega"
      ],
      optionsEn: [
        "90 will go in the box",
        "A compile error will come",
        "The program will fall while running"
      ],
      correct: 1,
      whyHi: "Box<String> me T ki jagah String bhara hai. set sirf String lega. 90 Integer hai, isliye Java compile time par hi rok deta hai.",
      whyEn: "In Box<String>, String is filled in place of T. set will take only String. 90 is an Integer, so Java stops it at compile time itself."
    },
    code: [
      "class Box<T> {",
      "  private T value;",
      "  void set(T value) { this.value = value; }",
      "  T get() { return value; }",
      "}",
      "Box<String> city = new Box<>();",
      "city.set(\"Delhi\");",
      "System.out.println(city.get());",
    ].join("\n"),
    steps: [
      {
        line: 1,
        items: [
          "Box<T>",
          "T = ?"
        ],
        active: [
          0,
          1
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "class",
          "1": "empty place"
        },
        hi: "class Box<T> me T type ki khali jagah hai. Abhi tay nahi ki box me kya jayega.",
        en: "In class Box<T>, T is the empty place of the type. It is not fixed yet what will go in the box."
      },
      {
        line: 6,
        items: [
          "Box<String>",
          "T = String"
        ],
        active: [
          0,
          1
        ],
        done: [],
        dim: [],
        pointers: {
          "1": "filled"
        },
        hi: "Box<String> likhne se T ki jagah String bhar gaya. Ab yeh box sirf String lega.",
        en: "By writing Box<String>, String is filled in place of T. Now this box will take only String."
      },
      {
        line: 7,
        items: [
          "city→box",
          "Delhi"
        ],
        active: [
          1
        ],
        done: [
          0
        ],
        dim: [],
        pointers: {
          "0": "city",
          "1": "value"
        },
        hi: "city.set(\"Delhi\") chala, kyunki Delhi String hai. Box me Delhi gaya.",
        en: "city.set(\"Delhi\") ran, because Delhi is a String. Delhi went into the box."
      },
      {
        line: 7,
        items: [
          "city→box",
          "Delhi",
          "set(90) ✗"
        ],
        active: [
          2
        ],
        done: [],
        dim: [
          0,
          1
        ],
        pointers: {
          "2": "compile error"
        },
        hi: "city.set(90) likhte toh compile error aata. 90 String nahi hai. Galti program chalne se pehle pakdi gayi.",
        en: "If city.set(90) were written, a compile error would come. 90 is not a String. The mistake is caught before the program runs."
      },
      {
        line: 8,
        items: [
          "city→box",
          "Delhi"
        ],
        active: [],
        done: [
          0,
          1
        ],
        dim: [],
        pointers: {
          "1": "printed"
        },
        hi: "city.get() String deta hai, cast nahi chahiye. Output: Delhi.",
        en: "city.get() gives a String; no cast is needed. Output: Delhi."
      }
    ],
    interviewHi: [
      "Generics galat type ko compile time par rokta hai; raw List me galat type ghuskar baad me ClassCastException deta hai.",
      "List<Integer> List<Number> nahi hai; padhne ke liye List<? extends Number> aur likhne ke liye List<? super Integer> use karte hain.",
      "Compile ke baad <T> hat jata hai (type erasure), isliye new T() nahi likh sakte."
    ],
    interviewEn: [
      "Generics stops a wrong type at compile time; in a raw List a wrong type enters and later gives ClassCastException.",
      "List<Integer> is not List<Number>; for reading use List<? extends Number> and for writing List<? super Integer>.",
      "After compile, <T> is removed (type erasure), so new T() cannot be written."
    ],
    practice: {
      qHi: "List<String> names me names.add(42) likhne par error kab aayega?",
      qEn: "On writing names.add(42) in List<String> names, when will the error come?",
      aHi: "Compile time par hi. List<String> me sirf String jayega, 42 Integer hai.",
      aEn: "At compile time itself. Only String will go in List<String>; 42 is an Integer."
    }
  },
  {
    slug: "java-project-order-book",
    chapter: "project-order-book",
    titleHi: "Order Book: Sort Id Se, Rakam Se Nahi",
    titleEn: "Order Book: Sort by Id, Not by Amount",
    summaryHi: "Natural order id par hai. Same rakam wale order bhi id se sahi order me aate hain.",
    summaryEn: "The natural order is on id. Orders with the same amount also come in the right order by id.",
    kind: "array",
    guess: {
      qHi: "Book me B:40 pehle juda, A:40 baad me. compareTo id par hai. Sort ke baad pehle kaun aayega?",
      qEn: "In the book, B:40 was added first, A:40 later. compareTo is on id. After sorting, who will come first?",
      optionsHi: [
        "B, kyunki pehle juda tha",
        "A, kyunki id pehle hai",
        "Dono barabar, order pakka nahi"
      ],
      optionsEn: [
        "B, because it was added first",
        "A, because the id is first",
        "Both equal, order is not fixed"
      ],
      correct: 1,
      whyHi: "compareTo id dekhta hai, rakam nahi. A id B se pehle hai, isliye A pehle aayega, chahe rakam dono ki 40 hai.",
      whyEn: "compareTo sees the id, not the amount. Id A is before B, so A will come first, even though the amount of both is 40."
    },
    code: [
      "List<Order> book = new ArrayList<>();",
      "book.add(new Order(\"B\", 40));",
      "book.add(new Order(\"A\", 40));",
      "book.add(new Order(\"C\", 50));",
      "Collections.sort(book);",
      "for (Order o : book) System.out.println(o);",
    ].join("\n"),
    steps: [
      {
        line: 3,
        items: [
          "B:40",
          "A:40"
        ],
        active: [
          0,
          1
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "added 1",
          "1": "added 2"
        },
        hi: "Book me B:40 pehle juda, A:40 baad me. Rakam dono ki ek hai.",
        en: "In the book, B:40 was added first, A:40 later. The amount of both is one."
      },
      {
        line: 4,
        items: [
          "B:40",
          "A:40",
          "C:50"
        ],
        active: [
          2
        ],
        done: [],
        dim: [],
        pointers: {
          "2": "added 3"
        },
        hi: "C:50 juda. Abhi list judne ke order me hai: B, A, C.",
        en: "C:50 was added. Right now the list is in adding order: B, A, C."
      },
      {
        line: 5,
        items: [
          "B:40",
          "A:40",
          "C:50"
        ],
        active: [
          0,
          1
        ],
        done: [],
        dim: [
          2
        ],
        pointers: {
          "0": "id B",
          "1": "id A"
        },
        hi: "Sort B aur A ko compare karta hai. compareTo id dekhta hai: A, B se pehle hai.",
        en: "Sorting compares B and A. compareTo sees the id: A is before B."
      },
      {
        line: 5,
        items: [
          "A:40",
          "B:40",
          "C:50"
        ],
        active: [
          0,
          1
        ],
        done: [
          2
        ],
        dim: [],
        pointers: {
          "0": "id first",
          "1": "id later"
        },
        hi: "A aage aaya, B peeche gaya. Rakam ek hone par bhi order pakka hai, kyunki faisla id se hua.",
        en: "A came ahead, B went behind. Even when the amount is one, the order is fixed, because the decision was by id."
      },
      {
        line: 6,
        items: [
          "A:40",
          "B:40",
          "C:50"
        ],
        active: [],
        done: [
          0,
          1,
          2
        ],
        dim: [],
        pointers: {
          "0": "printed",
          "2": "printed"
        },
        hi: "Output: A:40, phir B:40, phir C:50. Book id order me hai.",
        en: "Output: A:40, then B:40, then C:50. The book is in id order."
      }
    ],
    interviewHi: [
      "Order ka natural order id par rakho; rakam se sort alag Comparator ka kaam hai.",
      "Total ke liye long use karo; bahut order par int ki limit paar hokar total galat ho sakta hai.",
      "Map id se rakam turant deta hai; missing id ko 0 se mat chhupao, containsKey check karo ya -1 jaisa nishan rakho."
    ],
    interviewEn: [
      "Keep the natural order of Order on id; sorting by amount is the work of a separate Comparator.",
      "Use long for the total; with many orders, the int limit can be crossed and the total become wrong.",
      "The map gives the amount from the id at once; do not hide a missing id with 0, check containsKey or keep a mark like -1."
    ],
    practice: {
      qHi: "Book me Y:20 aur X:10 hai, compareTo id par hai. Sort ke baad order kya hoga?",
      qEn: "The book has Y:20 and X:10, compareTo is on id. After sorting, what will the order be?",
      aHi: "X:10 pehle, Y:20 baad me. Faisla id se hota hai, rakam se nahi.",
      aEn: "X:10 first, Y:20 later. The decision is by id, not by amount."
    }
  },
  {
    slug: "java-enums",
    chapter: "enums",
    titleHi: "Enums: == Safe Hai, Ek Hi PAID Object",
    titleEn: "Enums: == Is Safe, One PAID Object",
    summaryHi: "Har enum constant ka ek hi object hota hai. Isliye status == Status.PAID sahi chalta hai.",
    summaryEn: "Every enum constant has one object. So status == Status.PAID runs correctly.",
    kind: "array",
    guess: {
      qHi: "Status status = Status.valueOf(\"PAID\"); ke baad status == Status.PAID kya dega?",
      qEn: "After Status status = Status.valueOf(\"PAID\");, what will status == Status.PAID give?",
      optionsHi: [
        "true",
        "false, alag object hai",
        "Compile error"
      ],
      optionsEn: [
        "true",
        "false, it is a different object",
        "Compile error"
      ],
      correct: 0,
      whyHi: "valueOf naya object nahi banata. Woh wahi ek PAID constant deta hai. Dono ek hi object hain, isliye == true deta hai.",
      whyEn: "valueOf does not make a new object. It gives that same one PAID constant. Both are the same object, so == gives true."
    },
    code: [
      "enum Status { PENDING, PAID, CANCELLED }",
      "Status status = Status.PAID;",
      "System.out.println(status);",
      "System.out.println(status == Status.PAID);",
      "Status again = Status.valueOf(\"PAID\");",
      "System.out.println(again == status);",
    ].join("\n"),
    steps: [
      {
        line: 1,
        items: [
          "PENDING",
          "PAID",
          "CANCELLED"
        ],
        active: [
          0,
          1,
          2
        ],
        done: [],
        dim: [],
        pointers: {
          "1": "one object"
        },
        hi: "Enum ke teen constants tay hain. Har constant ka ek hi object hai, naya nahi ban sakta.",
        en: "The three constants of the enum are fixed. Every constant has one object; a new one cannot be made."
      },
      {
        line: 2,
        items: [
          "PENDING",
          "PAID",
          "CANCELLED",
          "status→PAID"
        ],
        active: [
          3,
          1
        ],
        done: [],
        dim: [
          0,
          2
        ],
        pointers: {
          "3": "status",
          "1": "constant"
        },
        hi: "status me PAID constant ka reference aaya. Naya object nahi bana.",
        en: "The reference of the PAID constant came into status. A new object was not made."
      },
      {
        line: 3,
        items: [
          "PENDING",
          "PAID",
          "CANCELLED",
          "status→PAID"
        ],
        active: [
          1
        ],
        done: [],
        dim: [
          0,
          2
        ],
        pointers: {
          "1": "printed"
        },
        hi: "Output: PAID. Print me constant ka naam aata hai.",
        en: "Output: PAID. The constant name comes in print."
      },
      {
        line: 4,
        items: [
          "status→PAID",
          "Status.PAID"
        ],
        active: [
          0,
          1
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "status",
          "1": "same object"
        },
        hi: "status == Status.PAID: dono ek hi PAID object ko point karte hain. Output: true.",
        en: "status == Status.PAID: both point to the same PAID object. Output: true."
      },
      {
        line: 6,
        items: [
          "again→PAID",
          "status→PAID"
        ],
        active: [],
        done: [
          0,
          1
        ],
        dim: [],
        pointers: {
          "0": "again",
          "1": "status"
        },
        hi: "valueOf(\"PAID\") ne wahi PAID constant diya, naya nahi banaya. Output: true. Enum me == safe hai.",
        en: "valueOf(\"PAID\") gave that same PAID constant; it did not make a new one. Output: true. In an enum, == is safe."
      }
    ],
    interviewHi: [
      "Enum me sirf tay constants hain; galat naam compile time par rukta hai, String ki spelling galti ki tarah chhupta nahi.",
      "Har constant ka ek hi object hai, isliye == safe hai aur null par bhi error nahi deta.",
      "ordinal database me save mat karo; beech me constant judne se number badal jayenge. name ya apna code save karo."
    ],
    interviewEn: [
      "In an enum there are only fixed constants; a wrong name stops at compile time, it does not hide like a String spelling mistake.",
      "Every constant has one object, so == is safe and does not give an error even on null.",
      "Do not save ordinal in a database; on adding a constant in the middle, numbers will change. Save name or your own code."
    ],
    practice: {
      qHi: "enum Day { MONDAY, TUESDAY } me Day.TUESDAY.ordinal() kya dega?",
      qEn: "In enum Day { MONDAY, TUESDAY }, what will Day.TUESDAY.ordinal() give?",
      aHi: "1 dega. ordinal ginti 0 se shuru hoti hai: MONDAY 0, TUESDAY 1.",
      aEn: "It will give 1. ordinal counting starts from 0: MONDAY 0, TUESDAY 1."
    }
  },
  {
    slug: "java-nested-classes",
    chapter: "nested-classes",
    titleHi: "Nested Classes: Inner Ko Outer Object Chahiye",
    titleEn: "Nested Classes: Inner Needs an Outer Object",
    summaryHi: "Static nested class bina outer object ke banti hai. Inner class outer object se bandhi hai.",
    summaryEn: "A static nested class is made without an outer object. An inner class is tied to the outer object.",
    kind: "array",
    guess: {
      qHi: "Counter inner class hai (static nahi). main me new Counter() likha. Kya hoga?",
      qEn: "Counter is an inner class (not static). In main, new Counter() is written. What will happen?",
      optionsHi: [
        "Object ban jayega",
        "Compile error aayega",
        "null milega"
      ],
      optionsEn: [
        "The object will be made",
        "A compile error will come",
        "null will be found"
      ],
      correct: 1,
      whyHi: "Inner class outer object se bandhi hai. Bina outer object ke woh ban hi nahi sakti. Sahi tareeka hai: new Desk().new Counter().",
      whyEn: "An inner class is tied to the outer object. Without an outer object it cannot be made at all. The right way is: new Desk().new Counter()."
    },
    code: [
      "Desk.Label label = new Desk.Label();",
      "System.out.println(label.text());",
      "Desk desk = new Desk();",
      "Desk.Counter counter = desk.new Counter();",
      "System.out.println(counter.count());",
    ].join("\n"),
    steps: [
      {
        line: 1,
        items: [
          "Desk.Label",
          "label→obj"
        ],
        active: [
          0,
          1
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "static nested",
          "1": "label"
        },
        hi: "Label static nested class hai. Object class ke naam se bana: new Desk.Label(). Outer object nahi chahiye.",
        en: "Label is a static nested class. The object is made by the class name: new Desk.Label(). An outer object is not needed."
      },
      {
        line: 2,
        items: [
          "Desk.Label",
          "Desk"
        ],
        active: [],
        done: [
          1
        ],
        dim: [],
        pointers: {
          "1": "printed"
        },
        hi: "label.text() ne Desk diya. Output: Desk.",
        en: "label.text() gave Desk. Output: Desk."
      },
      {
        line: 3,
        items: [
          "desk→obj",
          "cups=3"
        ],
        active: [
          0,
          1
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "outer object",
          "1": "field"
        },
        hi: "Counter inner class hai, isliye pehle outer object bana: Desk desk = new Desk(). Uske cups ki value 3 hai.",
        en: "Counter is an inner class, so first the outer object is made: Desk desk = new Desk(). Its cups value is 3."
      },
      {
        line: 4,
        items: [
          "desk→obj",
          "cups=3",
          "counter→obj"
        ],
        active: [
          2
        ],
        done: [
          0
        ],
        dim: [],
        pointers: {
          "0": "outer",
          "2": "inner"
        },
        hi: "Inner object outer object se bana: desk.new Counter(). Counter ke paas desk ka chhupa reference hai.",
        en: "The inner object is made from the outer object: desk.new Counter(). Counter has a hidden reference of desk."
      },
      {
        line: 5,
        items: [
          "desk→obj",
          "cups=3",
          "counter→obj"
        ],
        active: [],
        done: [
          0,
          1,
          2
        ],
        dim: [],
        pointers: {
          "1": "printed",
          "2": "count()"
        },
        hi: "counter.count() outer ka private field cups padhta hai. Output: 3.",
        en: "counter.count() reads the outer private field cups. Output: 3."
      }
    ],
    interviewHi: [
      "Static nested class ko outer object nahi chahiye; inner class outer object se bandhi hai aur uske private field padh sakti hai.",
      "Inner class outer object ka chhupa reference rakhti hai, isliye woh bade outer object ko memory me zinda rakh sakti hai.",
      "Pehli choice static nested rakho, jaise Builder; inner class tabhi lo jab outer ka data sach me chahiye."
    ],
    interviewEn: [
      "A static nested class does not need an outer object; an inner class is tied to the outer object and can read its private fields.",
      "An inner class keeps a hidden reference of the outer object, so it can keep a big outer object alive in memory.",
      "Keep the first choice static nested, like Builder; take an inner class only when the outer data is really needed."
    ],
    practice: {
      qHi: "Outer.Inner obj = new Outer.Inner(); kab compile hota hai?",
      qEn: "When does Outer.Inner obj = new Outer.Inner(); compile?",
      aHi: "Jab Inner static nested class ho. Inner class (bina static) ke liye outer object chahiye: new Outer().new Inner().",
      aEn: "When Inner is a static nested class. For an inner class (without static), an outer object is needed: new Outer().new Inner()."
    }
  },
  {
    slug: "java-lambdas",
    chapter: "lambdas",
    titleHi: "Lambdas: Pakdi Value Badal Nahi Sakte",
    titleEn: "Lambdas: The Held Value Cannot Change",
    summaryHi: "Lambda bahar ke variable ki copy pakadta hai. Woh effectively final hona chahiye.",
    summaryEn: "A lambda holds a copy of the outside variable. It should be effectively final.",
    kind: "array",
    guess: {
      qHi: "int bonus = 5; IntUnaryOperator f = x -> x + bonus; ke baad bonus = 10; likha. Kya hoga?",
      qEn: "int bonus = 5; IntUnaryOperator f = x -> x + bonus; and after that bonus = 10; is written. What will happen?",
      optionsHi: [
        "f ab 10 jodega",
        "Compile error aayega",
        "f ab bhi 5 jodega"
      ],
      optionsEn: [
        "f will now add 10",
        "A compile error will come",
        "f will still add 5"
      ],
      correct: 1,
      whyHi: "Lambda me pakda gaya variable effectively final hona chahiye. bonus ko baad me badalna us niyam ko todta hai, isliye compile error aata hai.",
      whyEn: "A variable held in a lambda should be effectively final. Changing bonus later breaks that rule, so a compile error comes."
    },
    code: [
      "int bonus = 5;",
      "IntUnaryOperator addBonus = x -> x + bonus;",
      "System.out.println(addBonus.applyAsInt(10));",
      "// bonus = 10;  // compile error",
    ].join("\n"),
    steps: [
      {
        line: 1,
        items: [
          "bonus=5"
        ],
        active: [
          0
        ],
        done: [],
        dim: [],
        pointers: {
          "0": "local variable"
        },
        hi: "bonus local variable hai, value 5. Yeh ek baar set hua hai.",
        en: "bonus is a local variable, value 5. It is set once."
      },
      {
        line: 2,
        items: [
          "bonus=5",
          "lambda: x+bonus"
        ],
        active: [
          1
        ],
        done: [
          0
        ],
        dim: [],
        pointers: {
          "0": "captured",
          "1": "lambda"
        },
        hi: "Lambda bana: x -> x + bonus. Lambda ne bonus ki value 5 pakad li. bonus effectively final hai, kyunki woh kabhi badla nahi.",
        en: "The lambda is made: x -> x + bonus. The lambda held the value 5 of bonus. bonus is effectively final, because it never changed."
      },
      {
        line: 3,
        items: [
          "bonus=5",
          "x=10",
          "10+5=15"
        ],
        active: [
          1,
          2
        ],
        done: [
          0
        ],
        dim: [],
        pointers: {
          "1": "input",
          "2": "result"
        },
        hi: "addBonus.applyAsInt(10) chala: x me 10 aaya, pakdi hui value 5 judi. 10 + 5 = 15.",
        en: "addBonus.applyAsInt(10) ran: 10 came into x, the held value 5 was added. 10 + 5 = 15."
      },
      {
        line: 3,
        items: [
          "bonus=5",
          "15"
        ],
        active: [],
        done: [
          0,
          1
        ],
        dim: [],
        pointers: {
          "1": "printed"
        },
        hi: "Output: 15.",
        en: "Output: 15."
      },
      {
        line: 4,
        items: [
          "bonus=5",
          "bonus=10 ✗"
        ],
        active: [
          1
        ],
        done: [],
        dim: [
          0
        ],
        pointers: {
          "1": "compile error"
        },
        hi: "bonus = 10 likhte toh compile error aata. Pakdi gayi value badal nahi sakte, warna lambda ki copy purani reh jati.",
        en: "If bonus = 10 were written, a compile error would come. The held value cannot change, otherwise the lambda copy would stay old."
      }
    ],
    interviewHi: [
      "Lambda sirf functional interface par chalta hai, jisme ek abstract method ho; uska type use ki jagah se tay hota hai.",
      "Lambda me pakda gaya local variable effectively final hona chahiye, kyunki lambda uski copy pakadta hai.",
      "Lambda ke andar this bahar wali class ka object hai, anonymous class se alag."
    ],
    interviewEn: [
      "A lambda runs only on a functional interface, in which there is one abstract method; its type is fixed from the place of use.",
      "A local variable held in a lambda should be effectively final, because the lambda holds its copy.",
      "Inside a lambda, this is the outside class object, different from an anonymous class."
    ],
    practice: {
      qHi: "fees = [20, 30, 40] par fees.forEach(f -> total += f) kyun compile nahi hota? Total kaise nikalein?",
      qEn: "Why does fees.forEach(f -> total += f) on fees = [20, 30, 40] not compile? How to take out the total?",
      aHi: "Lambda total ko badal raha hai, par pakda gaya variable effectively final hona chahiye. Loop use karo: for (int f : fees) total += f; Total 90 aayega.",
      aEn: "The lambda is changing total, but a held variable should be effectively final. Use a loop: for (int f : fees) total += f; The total will be 90."
    }
  },
];
