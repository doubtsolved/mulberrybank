# Folio Medica — Android Dataset Technical Specification

Complete, machine-friendly technical specification for integrating the **Folio Medica MBBS Question Archive** (`public/data/`) into a **Kotlin + Jetpack Compose** Android app backed by remote hosting (CDN / Firebase Hosting / static HTTPS API) with disk caching and offline support.

---

## 1. Dataset Overview & Remote File Tree

All data lives as pure, emoji-free static JSON inside `public/data/` (derived from the original 9.6 MB `ques_fdc007a4.js` archive with all 22,412 theory questions and 7,389 MCQs preserved).

### Global Totals (Across the 12 Individual Banks)

| Metric | Count |
| --- | ---: |
| Theory Questions (`banks/*.json`) | 22,412 |
| MCQs (`banks/*.json`) | 7,389 |
| Total Questions (`banks/*.json`) | 29,801 |
| Academic Years | 4 |
| Individual Banks | 12 |
| Combined High-Yield Banks | 4 |
| Distinct Subjects | 14 |
| Total Raw Size (all 18 JSON files) | 19.48 MB |
| Total Gzipped Transfer Size | ~3.84 MB |

> **Important:** `combined/*.json` files are **deduplicated aggregations** of the 3 individual banks inside each academic year, enriched with `freq` (repeat count) and `diff` (`"Easy" | "Moderate" | "Hard"`). Do not sum `combined` + `banks` together when showing totals.

### Complete Remote File Inventory

Host the folder at a versioned base URL such as:
`https://<your-cdn-or-firebase-domain>/data/v1/`

| Relative Path | Raw Size | Gzipped | Theory | MCQs | Subjects Included |
| --- | ---: | ---: | ---: | ---: | --- |
| `manifest.json` | 15.6 KB | 2.5 KB | — | — | Index of all years, banks, subjects, `paperMap`, section lists |
| `analytics.json` | 314.8 KB | 54.2 KB | — | — | Precomputed chapter-by-section matrix & top repeated topics |
| `combined/final.json` | 3,416.1 KB | 640.4 KB | 6,939 | 3,096 | `medicine`, `surgery`, `obg`, `paediatrics`, `ent`, `ophthalmology` |
| `combined/part1.json` | 1,461.8 KB | 285.6 KB | 3,019 | 564 | `community-medicine`, `forensic-medicine-toxicology` *(no ENT/Eye)* |
| `combined/year2.json` | 2,084.1 KB | 364.4 KB | 4,668 | 659 | `pathology`, `microbiology`, `pharmacology` |
| `combined/year1.json` | 2,731.6 KB | 485.2 KB | 5,749 | 1,578 | `anatomy`, `physiology`, `biochemistry` |
| `banks/pyq.json` | 746.4 KB | 118.4 KB | 2,626 | 0 | `medicine`, `surgery`, `obg`, `paediatrics`, `ent`, `ophthalmology` |
| `banks/sem2627.json` | 1,525.6 KB | 326.5 KB | 2,738 | 1,995 | `medicine`, `surgery`, `obg`, `paediatrics`, `ent`, `ophthalmology` |
| `banks/sem2526.json` | 1,066.7 KB | 230.9 KB | 2,096 | 1,202 | `medicine`, `surgery`, `obg`, `paediatrics`, `ent`, `ophthalmology` |
| `banks/p1pyq.json` | 475.1 KB | 84.3 KB | 1,439 | 67 | `community-medicine`, `forensic-medicine-toxicology`, `ent`, `ophthalmology` |
| `banks/p1sem2026.json` | 580.7 KB | 131.2 KB | 992 | 509 | `community-medicine`, `forensic-medicine-toxicology` |
| `banks/p1sem2025.json` | 568.8 KB | 115.7 KB | 1,372 | 0 | `community-medicine`, `forensic-medicine-toxicology` |
| `banks/y2pyq.json` | 667.1 KB | 134.5 KB | 1,482 | 661 | `pathology`, `microbiology`, `pharmacology` |
| `banks/y2sem2026.json` | 979.8 KB | 193.4 KB | 2,081 | 661 | `pathology`, `microbiology`, `pharmacology` |
| `banks/y2sem2025.json` | 701.5 KB | 148.7 KB | 1,354 | 661 | `pathology`, `microbiology`, `pharmacology` |
| `banks/y1pyq.json` | 625.4 KB | 126.4 KB | 1,536 | 476 | `anatomy`, `physiology`, `biochemistry` |
| `banks/y1sem2026.json` | 899.8 KB | 146.3 KB | 2,546 | 0 | `anatomy`, `physiology`, `biochemistry` |
| `banks/y1sem2025.json` | 1,085.0 KB | 231.3 KB | 2,150 | 1,157 | `anatomy`, `physiology`, `biochemistry` |

### URL Resolution Rule

Given `(yearId, bankId)`:
- If `bankId == "combined"` -> `GET {BASE_URL}/combined/{yearId}.json`
- Else -> `GET {BASE_URL}/banks/{bankId}.json`

---

## 2. Exact JSON Schemas & Verified Field Matrix

### 2.1 `manifest.json`

Boot payload loaded once on app launch (**2.5 KB gzipped**). Drives home screens, subject lists, bank pickers, paper filters, and section chips.

```json
{
  "totals": { "theory": 22412, "mcqs": 7389, "all": 29801 },
  "sectionsStandard": ["Long Questions", "Short Answer", "Short Notes", "Explain Why", "MCQ"],
  "sections2026": ["Long Essay Questions", "Short Notes / SAQ", "Reasoning", "MCQ"],
  "subjectMeta": {
    "medicine": {
      "name": "Medicine",
      "slug": "medicine",
      "display": "Medicine",
      "tags": ["CVS", "Respiratory", "Nephrology"]
    }
  },
  "paperMap": {
    "year1": { "anatomy": [2,1,1,1,2,2,2,1,1,2,1], "...": [] },
    "final": { "medicine": [1,2,1,1,1,2,2,2,1,1,2,2,2,1,1,1,1,1,2,1,1,2,1,2], "...": [] }
  },
  "years": [
    {
      "id": "final",
      "label": "Final Year",
      "short": "Final Year",
      "prof": "3rd Prof Part-II",
      "subjectsLine": "Medicine · Surgery · OBG · Paediatrics · ENT · Eye",
      "combined": {
        "theory": 6939,
        "mcqs": 3096,
        "subjects": [
          { "subject": "Medicine", "slug": "medicine", "theoryCount": 1694, "mcqCount": 542, "chapterCount": 24, "total": 2536 }
        ]
      },
      "banks": [
        {
          "id": "combined",
          "label": "Combined High-Yield",
          "desc": "Deduplicated PYQ & semester papers with repeat counts",
          "subtitle": "Final Year — Combined PYQ & West Bengal Semester Papers",
          "isCombined": true,
          "isPyq": false,
          "theory": 6939,
          "mcqs": 3096,
          "subjects": [
            { "subject": "Medicine", "slug": "medicine", "theoryCount": 1694, "mcqCount": 542, "chapterCount": 24, "total": 2536 }
          ]
        }
      ]
    }
  ]
}
```

### 2.2 `banks/{bankId}.json` and `combined/{yearId}.json`

Both share the exact same wrapper schema (`BankPayload`):

```json
{
  "bankId": "combined",
  "yearId": "final",
  "subjects": [
    {
      "subject": "Medicine",
      "slug": "medicine",
      "theoryCount": 1694,
      "mcqCount": 542,
      "total": 2536,
      "chapters": [
        {
          "name": "1. CVS",
          "theory": [
            {
              "id": "medicine::t::jg7dn3",
              "uid": "final|combined|medicine|0|t|0",
              "q": "A 72 year old man presents with acute chest pain, sweating and vomiting. What are the differentials? What investigations would you order to reach an early diagnosis? How would you treat the most probable diagnosis in this patient? (5+5+5=15 marks)",
              "sec": "Long Questions",
              "topic": "Acute chest pain",
              "broad": "Approach to Chest Pain",
              "marks": 15,
              "tags": ["NBMC'26"],
              "allied": null,
              "freq": 1,
              "diff": "Hard"
            }
          ],
          "mcqs": [
            {
              "id": "medicine::m::8j0dep",
              "uid": "final|combined|medicine|0|m|0",
              "q": "A 60-year-old man presents with crushing retrosternal chest pain for 2 hours. ECG shows ST elevation in leads II, III and aVF. Which coronary artery is most likely involved?",
              "opts": [
                "Left anterior descending artery",
                "Left circumflex artery",
                "Right coronary artery",
                "Left main coronary artery"
              ],
              "tags": ["GDIMS'26", "JhGMC'26"],
              "allied": null,
              "note": null,
              "freq": 2,
              "diff": "Hard"
            }
          ]
        }
      ]
    }
  ]
}
```

#### Sample Year 1 `2026` Remapped Theory Record (`banks/y1sem2026.json`)

```json
{
  "id": "anatomy::t::wq2bbz",
  "uid": "year1|y1sem2026|anatomy|0|t|0",
  "q": "Describe the hip joint under following headings: A) Type and articular surfaces B) Ligaments C) Movements and muscles producing movements D) Relations E) Blood supply, nerve supply F) Applied anatomy",
  "sec": "Long Essay Questions",
  "origSec": "Long Questions",
  "topic": "Hip joint",
  "broad": "Joints",
  "marks": null,
  "tags": ["RANIGANJ'26"],
  "allied": null
}
```

#### Verified Field Audit (Across All 16 Question Files: 42,787 Theory · 13,286 MCQ Entries)

| Record | Field | JSON Type | Nullable / Optional | Notes |
| --- | --- | --- | --- | --- |
| Subject | `total` | `Int` | Optional | Present only in `combined/*.json`. Use as denominator for `starsFor()`. |
| Theory | `id` | `String` | Required | **Stable cross-bank ID** (`{slug}::t::{fnv1a_base36}`). Key user state by this! |
| Theory | `uid` | `String` | Required | Positional ID (`{yearId}\|{bankId}\|{slug}\|{chapterIdx}\|t\|{itemIdx}`). Unique within a file for Compose `LazyColumn` keys. |
| Theory | `q` | `String` | Required | Question stem text. |
| Theory | `sec` | `String` | Required | Section name (remapped on `year1`/`year2` 2026 & combined files). |
| Theory | `origSec` | `String` | Optional | Present on 15,044 entries where `sec` was remapped from standard names. |
| Theory | `topic` | `String` | Required | May be `""`. |
| Theory | `broad` | `String` | Required | Broad grouping heading. May be `""`. |
| Theory | `marks` | `Int` | **Nullable** (`10,755` nulls) | Common values: `5`, `4`, `10`, `15`, `3`, `6`, `7`, `12`, `8`. |
| Theory | `tags` | `List<String>` | Required | Exam tags like `"WBUHS'23"`, `"NBMC'26"`. May be empty. |
| Theory | `allied` | `String` | **Nullable** (`41,409` nulls) | Optional allied-subject cross-reference string. |
| Theory | `freq` | `Int` | Optional (`combined` only) | Repeat occurrence count across source banks. |
| Theory | `diff` | `String` | Optional (`combined` only) | Strictly one of `"Easy"`, `"Moderate"`, `"Hard"`. |
| MCQ | `id` | `String` | Required | **Stable cross-bank ID** (`{slug}::m::{fnv1a_base36}`). |
| MCQ | `uid` | `String` | Required | Positional ID for Compose list keys. |
| MCQ | `q` | `String` | Required | MCQ stem text. |
| MCQ | `opts` | `List<String>` | Required | **Length is NOT always 4:** `4` (13,206), **`5` (76)**, **`6` (4)**. |
| MCQ | `tags` | `List<String>` | Required | Exam tags. |
| MCQ | `allied` | `String` | **Nullable** (`13,110` nulls) | Optional cross-reference. |
| MCQ | `note` | `String` | **Nullable** (`13,010` nulls) | Editorial/errata note (e.g. `"No correct option: ..."`). **Always display when non-null.** |
| MCQ | `freq` | `Int` | Optional (`combined` only) | Repeat occurrence count. |
| MCQ | `diff` | `String` | Optional (`combined` only) | `"Easy" | "Moderate" | "Hard"`. |

> **Critical:** There are **0 pre-stored MCQ answer keys** anywhere in this dataset. Do not invent or fabricate correct answers. Provide a local personal answer-key feature (`mcqKeys: Map<String, Int>`) and always surface non-null `note` fields.

### 2.3 `analytics.json`

Keyed strictly by `yearId -> subjectSlug -> AnalyticsSubject`.

```json
{
  "final": {
    "medicine": {
      "subject": "Medicine",
      "slug": "medicine",
      "total": 2536,
      "chapters": [
        {
          "name": "1. CVS",
          "total": 311,
          "maxFreq": 3,
          "sections": [63, 30, 45, 87, 86],
          "topTopics": [
            {
              "title": "Heart failure — management, investigations, pathogenesis",
              "freq": 16,
              "tags": ["WBUHS'13", "BSMC'26", "WBUHS'19", "WBUHS'15", "WBUHS'11", "IQCity'26", "Malda'25", "BMC'25"],
              "sections": ["Long Questions", "Short Answer"]
            }
          ]
        }
      ]
    }
  }
}
```

**Fixed `chapters[i].sections` Index Order (length 5):**
- `[0]` -> `Long Questions`
- `[1]` -> `Short Answer`
- `[2]` -> `Short Notes`
- `[3]` -> `Explain Why`
- `[4]` -> `MCQ`

### 2.4 Web/Android Portable User Backup Schema (`folio_medica_store_v1`)

Match this JSON format for Export/Import so users can move their study progress seamlessly between the web app and Android:

```json
{
  "version": 1,
  "progress": { "medicine::t::jg7dn3": "mastered", "medicine::m::8j0dep": "revised" },
  "bookmarks": {
    "medicine::t::jg7dn3": {
      "id": "medicine::t::jg7dn3",
      "kind": "theory",
      "yearId": "final",
      "bankId": "combined",
      "slug": "medicine",
      "subject": "Medicine",
      "chapter": "1. CVS",
      "section": "Long Questions",
      "q": "A 72 year old man...",
      "marks": 15,
      "tags": ["NBMC'26"],
      "freq": 1,
      "savedAt": 1735300000000
    }
  },
  "lists": [
    {
      "id": "list-preprof",
      "name": "Pre-Prof Must Revise",
      "description": "High-yield theory & clinical cases",
      "itemIds": ["medicine::t::jg7dn3"],
      "createdAt": 1735300000000,
      "updatedAt": 1735300000000
    }
  ],
  "mcqKeys": { "medicine::m::8j0dep": 2 },
  "quizHistory": [],
  "lastOpened": {
    "yearId": "final",
    "bankId": "combined",
    "slug": "medicine",
    "chapterIndex": 0,
    "section": "all",
    "timestamp": 1735300000000
  },
  "prefs": { "theme": "light", "fontScale": 1.0 }
}
```

---

## 3. Academic Taxonomy & Filtering Rules

### 3.1 Subject Slugs (All 14)

| Slug | Display Name | Tags |
| --- | --- | --- |
| `medicine` | Medicine | CVS, Respiratory, Nephrology |
| `surgery` | Surgery | GI Surgery, Urology, Ortho |
| `obg` | Obstetrics & Gynaecology | Obstetrics, Gynaecology |
| `paediatrics` | Paediatrics | Neonatology, Nutrition, Infections |
| `ent` | ENT | Ear, Nose, Throat |
| `ophthalmology` | Ophthalmology | Cataract, Glaucoma, Retina |
| `community-medicine` | Community Medicine | Epidemiology, Nutrition, Programmes |
| `forensic-medicine-toxicology` | Forensic Medicine & Toxicology | Toxicology, Injuries, Medical Law |
| `pathology` | Pathology | General Pathology, Haematology, Systemic |
| `microbiology` | Microbiology | Bacteriology, Virology, Parasitology |
| `pharmacology` | Pharmacology | General Pharma, Autonomic, Chemotherapy |
| `anatomy` | Anatomy | Upper Limb, Thorax, Head & Neck |
| `physiology` | Physiology | CVS, Respiratory, Neurophysiology |
| `biochemistry` | Biochemistry | Metabolism, Enzymes, Molecular Biology |

### 3.2 Paper I / Paper II Mapping (`manifest.paperMap`)

`paperMap[yearId][slug][chapterIndex]` returns `1` (Paper I) or `2` (Paper II). Only 10 subjects have paper splits; all other subjects show all chapters without paper tabs:
- `year1`: `anatomy` (11 ch), `physiology` (11 ch), `biochemistry` (15 ch)
- `year2`: `pathology` (15 ch), `microbiology` (12 ch), `pharmacology` (15 ch)
- `part1`: `community-medicine` (16 ch)
- `final`: `medicine` (24 ch), `surgery` (18 ch), `obg` (19 ch)

### 3.3 2026 Section Label Remapping

When `(yearId == "year1" || yearId == "year2") && bankId in setOf("combined", "y1sem2026", "y2sem2026")`, theory questions use these mapped `sec` labels (preserving the old label in `origSec`):
- `"Long Questions"` -> `"Long Essay Questions"`
- `"Short Answer"` -> `"Short Notes / SAQ"`
- `"Short Notes"` -> `"Short Notes / SAQ"`
- `"Explain Why"` -> `"Reasoning"`
- `"MCQ"` -> `"MCQ"`

**Analytics Drill-Down Rule:** `analytics.json` always stores `sections[]` in the standard 5-slot order. When navigating from an analytics heatmap cell to a `year1` or `year2` `combined` reader screen, apply the map above before filtering by `sec`.

### 3.4 Part I Combined ENT & Ophthalmology Rule

`combined/part1.json` intentionally omits `ent` and `ophthalmology` (their combined high-yield archives live exclusively in `combined/final.json`). Redirect any Part I Combined deep link for `ent` or `ophthalmology` to `final/combined/{slug}`.

### 3.5 High-Yield Star Thresholds (`starsFor`)

```kotlin
fun starsFor(freq: Int?, subjectTotal: Int?): Int {
    if (freq == null || subjectTotal == null || freq <= 0 || subjectTotal <= 0) return 0
    val pct = (freq.toDouble() / subjectTotal.toDouble()) * 100.0
    return when {
        pct >= 0.30 -> 3
        pct >= 0.15 -> 2
        pct >= 0.08 -> 1
        else -> 0
    }
}
```

---

## 4. Ready-to-Use Kotlin Models & ID Hashing

Requires `org.jetbrains.kotlinx:kotlinx-serialization-json`. Configure `Json { ignoreUnknownKeys = true; explicitNulls = false }`.

```kotlin
package com.foliomedica.data.model

import kotlinx.serialization.Serializable

@Serializable
data class Manifest(
    val totals: ArchiveTotals,
    val sectionsStandard: List<String>,
    val sections2026: List<String>,
    val subjectMeta: Map<String, SubjectMeta>,
    val paperMap: Map<String, Map<String, List<Int>>>,
    val years: List<YearMeta>
)

@Serializable
data class ArchiveTotals(val theory: Int, val mcqs: Int, val all: Int)

@Serializable
data class SubjectMeta(
    val name: String,
    val slug: String,
    val display: String,
    val tags: List<String> = emptyList()
)

@Serializable
data class YearMeta(
    val id: String,
    val label: String,
    val short: String,
    val prof: String,
    val subjectsLine: String,
    val combined: CombinedSummary,
    val banks: List<BankMeta>
)

@Serializable
data class CombinedSummary(
    val theory: Int,
    val mcqs: Int,
    val subjects: List<SubjectSummary>
)

@Serializable
data class BankMeta(
    val id: String,
    val label: String,
    val desc: String,
    val subtitle: String,
    val note: String? = null,
    val isPyq: Boolean = false,
    val isCombined: Boolean = false,
    val live: Boolean = false,
    val theory: Int,
    val mcqs: Int,
    val subjects: List<SubjectSummary>
)

@Serializable
data class SubjectSummary(
    val subject: String,
    val slug: String,
    val theoryCount: Int,
    val mcqCount: Int,
    val chapterCount: Int,
    val total: Int? = null
)

@Serializable
data class BankPayload(
    val bankId: String,
    val yearId: String,
    val subjects: List<SubjectData>
)

@Serializable
data class SubjectData(
    val subject: String,
    val slug: String,
    val theoryCount: Int,
    val mcqCount: Int,
    val total: Int? = null,
    val chapters: List<ChapterData>
)

@Serializable
data class ChapterData(
    val name: String,
    val theory: List<TheoryQuestion>,
    val mcqs: List<McqQuestion>
)

@Serializable
data class TheoryQuestion(
    val id: String,
    val uid: String,
    val q: String,
    val sec: String,
    val origSec: String? = null,
    val topic: String = "",
    val broad: String = "",
    val marks: Int? = null,
    val tags: List<String> = emptyList(),
    val allied: String? = null,
    val freq: Int? = null,
    val diff: String? = null
)

@Serializable
data class McqQuestion(
    val id: String,
    val uid: String,
    val q: String,
    val opts: List<String>, // 4, 5, or 6 options — render dynamically!
    val tags: List<String> = emptyList(),
    val allied: String? = null,
    val note: String? = null,
    val freq: Int? = null,
    val diff: String? = null
)

// analytics.json is Map<YearId, Map<SubjectSlug, AnalyticsSubject>>
@Serializable
data class AnalyticsSubject(
    val subject: String,
    val slug: String,
    val total: Int,
    val chapters: List<AnalyticsChapter>
)

@Serializable
data class AnalyticsChapter(
    val name: String,
    val total: Int,
    val maxFreq: Int,
    val sections: List<Int>, // [Long, Short Answer, Short Notes, Explain Why, MCQ]
    val topTopics: List<AnalyticsTopic>
)

@Serializable
data class AnalyticsTopic(
    val title: String,
    val freq: Int,
    val tags: List<String>,
    val sections: List<String>
)
```

### Exact FNV-1a 32-bit `base36` ID Hasher (1:1 Parity with Web Extractor)

Use this helper whenever recomputing or validating stable question IDs across platforms. Matches JavaScript `charCodeAt` (UTF-16 code units), unsigned 32-bit wrap, and `.toString(36)`.

```kotlin
package com.foliomedica.data.model

object QuestionIdHasher {
    private val WHITESPACE_REGEX = Regex("\\s+")

    fun normalize(questionText: String): String =
        questionText
            .lowercase()
            .replace(WHITESPACE_REGEX, " ")
            .trim()
            .take(180)

    fun fnv1a32Base36(input: String): String {
        var hash: Int = -0x7ee3623b // 2166136261u.toInt() (0x811C9DC5)
        for (ch in input) {
            hash = hash xor ch.code
            hash *= 16777619
        }
        return hash.toUInt().toString(36)
    }

    /** kind is "t" for theory or "m" for mcq */
    fun buildId(subjectSlug: String, kind: String, questionText: String): String =
        "$subjectSlug::$kind::${fnv1a32Base36(normalize(questionText))}"
}
```

#### Verified Unit-Test Vectors

| Case | `subjectSlug` | `kind` | Expected `id` |
| --- | --- | --- | --- |
| `combined/final.json` `medicine` ch0 theory[0] | `medicine` | `t` | `medicine::t::jg7dn3` |
| `combined/final.json` `medicine` ch0 mcq[0] | `medicine` | `m` | `medicine::m::8j0dep` |
| `banks/y1sem2026.json` `anatomy` ch0 theory[0] | `anatomy` | `t` | `anatomy::t::wq2bbz` |

---

## 5. Remote Hosting, Caching & Sync Architecture

### Recommended Firebase Hosting / CDN Headers (`firebase.json`)

Use a versioned prefix (`/data/v1/`) so files are immutable on CDN edge nodes and cached aggressively on devices:

```json
{
  "hosting": {
    "public": "public",
    "headers": [
      {
        "source": "/data/manifest.json",
        "headers": [
          { "key": "Cache-Control", "value": "public, max-age=300, stale-while-revalidate=86400" },
          { "key": "Content-Encoding", "value": "gzip" }
        ]
      },
      {
        "source": "/data/**/*.json",
        "headers": [
          { "key": "Cache-Control", "value": "public, max-age=2592000, immutable" }
        ]
      }
    ]
  }
}
```

### Android Repository Caching Flow (OkHttp + Disk Cache + In-Memory LRU)

1. **Boot (< 3 KB gzipped):** Fetch `manifest.json` with conditional `ETag` (`If-None-Match`). Fall back immediately to cached disk copy in `context.filesDir/dataset/manifest.json` when offline.
2. **On-Demand Bank Fetch (84 KB – 640 KB gzipped):** When the user opens a `(yearId, bankId)`:
   - Check in-memory `LruCache<String, BankPayload>(maxSize = 3)` (instant return).
   - Check disk file `context.filesDir/dataset/{path}` — if present and matches the active dataset version, decode on `Dispatchers.IO`.
   - Else stream from `{BASE_URL}/{path}` via OkHttp (with transparent gzip), write atomically (`.tmp` -> rename), and decode via `Json.decodeFromStream<BankPayload>()`.
3. **Optional "Download for Offline" Button:** Offer a per-year prefetch action (`combined/{yearId}.json` is only 286 KB – 640 KB gzipped per year; all 18 files total ~3.84 MB gzipped).
4. **User Progress Sync:** Store `progress`, `bookmarks`, `lists`, `mcqKeys`, `quizHistory`, and `lastOpened` in **DataStore** or **Room** keyed exclusively by `question.id` (`{slug}::{t|m}::{hash}`). Never store user state inside the downloaded bank JSON files, so dataset refreshes never wipe user progress.
5. **Compose Performance:** Paginate chapter lists (e.g. render chunks of 50–60 items) and use `key = { it.uid }` inside `LazyColumn` so large combined banks (up to 1,694 theory questions per subject) scroll smoothly at 60/120 Hz.

### Minimal `DatasetRepository` Skeleton

```kotlin
class DatasetRepository(
    private val baseUrl: String,
    private val cacheDir: File,
    private val client: OkHttpClient,
    private val json: Json = Json { ignoreUnknownKeys = true; explicitNulls = false }
) {
    private val memoryCache = LruCache<String, BankPayload>(3)

    suspend fun getManifest(forceRefresh: Boolean = false): Manifest =
        fetchCachedJson("manifest.json", forceRefresh)

    suspend fun getAnalytics(forceRefresh: Boolean = false): Map<String, Map<String, AnalyticsSubject>> =
        fetchCachedJson("analytics.json", forceRefresh)

    suspend fun getBank(yearId: String, bankId: String): BankPayload {
        val relPath = if (bankId == "combined") "combined/$yearId.json" else "banks/$bankId.json"
        memoryCache.get(relPath)?.let { return it }
        val payload: BankPayload = fetchCachedJson(relPath, forceRefresh = false)
        memoryCache.put(relPath, payload)
        return payload
    }

    private suspend inline fun <reified T> fetchCachedJson(
        relPath: String,
        forceRefresh: Boolean
    ): T = withContext(Dispatchers.IO) {
        val localFile = File(cacheDir, relPath)
        if (!forceRefresh && localFile.exists()) {
            return@withContext localFile.inputStream().use { json.decodeFromStream(it) }
        }
        val req = Request.Builder().url("$baseUrl/$relPath").build()
        client.newCall(req).execute().use { res ->
            if (!res.isSuccessful) {
                if (localFile.exists()) {
                    return@withContext localFile.inputStream().use { json.decodeFromStream(it) }
                }
                error("HTTP ${res.code} loading $relPath")
            }
            val bytes = res.body?.bytes() ?: error("Empty response for $relPath")
            localFile.parentFile?.mkdirs()
            val tmp = File(localFile.parentFile, "${localFile.name}.tmp")
            tmp.writeBytes(bytes)
            tmp.renameTo(localFile)
            json.decodeFromString(bytes.decodeToString())
        }
    }
}
```

---

## 6. Verified Data Edge Cases Checklist

- [ ] **Variable MCQ options:** Render `opts.indices` dynamically (`A`–`F`), because 76 MCQ entries have 5 options and 4 entries have 6 options.
- [ ] **No pre-stored MCQ answer keys:** Never invent answers. Support local `mcqKeys: Map<String, Int>` (option index) and display `note` whenever non-null (official dataset errata such as *"No correct option"*).
- [ ] **Nullable `marks`:** 10,755 theory records have `marks = null`. Hide the marks label cleanly instead of showing `"null marks"`.
- [ ] **Zero-MCQ banks:** `banks/pyq.json` and `banks/p1sem2025.json` and `banks/y1sem2026.json` have `mcqs = 0`. Hide MCQ quiz buttons/tabs when `mcqCount == 0`.
- [ ] **Duplicate Year 2 MCQ counts:** `y2pyq`, `y2sem2026`, and `y2sem2025` each contain 661 MCQs (deduplicated to 659 in `combined/year2.json`). This is expected source data, not a bug.
- [ ] **Part I Combined ENT/Eye:** `combined/part1.json` excludes `ent` and `ophthalmology`; redirect to `combined/final.json`.
- [ ] **2026 section remapping:** Apply `SECTION_MAP_2026` when drilling from `analytics.json` into `year1`/`year2` `combined` banks.
- [ ] **Always use `question.id` for persistence, `question.uid` for UI list keys:** `id` stays consistent across `banks/` and `combined/` so marking a question mastered in PYQ automatically reflects in Combined High-Yield and vice versa.

---

## 7. Copy-Paste AI Quickstart Prompt

Paste the prompt below into your Kotlin + Jetpack Compose app-building AI alongside this file:

> Build the question-bank data layer and reader/quiz/analytics integration for my Kotlin + Jetpack Compose Android app using the exact schemas, URL rules, and invariants in `ANDROID_DATASET_GUIDE.md`.
>
> Requirements:
> 1. Load static JSON remotely from `<BASE_URL>` (`manifest.json`, `analytics.json`, `banks/{bankId}.json`, `combined/{yearId}.json`) with OkHttp + atomic disk caching in `filesDir/dataset/` + in-memory `LruCache(3)` for instant offline-first reopening.
> 2. Use the exact `kotlinx.serialization` models and `QuestionIdHasher` (FNV-1a 32-bit unsigned `base36` over normalized first 180 chars) so all question IDs match the Folio Medica web app backups (`folio_medica_store_v1`) 1:1. Verify parity against the 3 test vectors in Section 4.
> 3. Persist all user state (`progress`: `unread|revised|mastered`, `bookmarks`, custom `lists`, personal `mcqKeys`, `quizHistory`, `lastOpened`) locally in Room or DataStore keyed strictly by `question.id`, keeping downloaded JSON immutable and supporting JSON export/import matching Section 2.4.
> 4. Respect every edge case in Section 6: render dynamic MCQ option counts (4–6 options), show non-null editorial `note` banners, never fabricate MCQ answer keys, hide `marks` when null, redirect `part1/combined` `ent`/`ophthalmology` to `final/combined`, apply the 2026 section mapping on `year1`/`year2` analytics drill-downs, and paginate Compose `LazyColumn` lists with `key = { it.uid }`.
> 5. Provide a clean repository, Hilt/manual DI wiring, `StateFlow` ViewModels, offline-download-per-year action, and unit tests for `QuestionIdHasher`, `starsFor`, and 2026 section mapping.
