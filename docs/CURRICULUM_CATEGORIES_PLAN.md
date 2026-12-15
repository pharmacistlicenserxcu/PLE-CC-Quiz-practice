# Study Hub Taxonomy & Category Plan (Year-First + PLE Tabs | PC & Pharm Sci)

> **หลักการออกแบบ (UX ตามการใช้งานจริง):**
> 1. **แถบหลักด้านบน (Top Tags : 8 แท็บ):** `Year 1` | `Year 2` | `Year 3` | `Year 4` | `Year 5` | `CC` | `IP` | `PC`
> 2. **กลุ่มย่อยด้านในแต่ละชั้นปี (English Category Groups):** ใช้ชื่อหมวดภาษาอังกฤษทั้งหมด (`SCI`, `BPP`, `MED`, `IDT`, `IDQ`, `IDG`, `PT`, `IND`) พร้อมป้ายสาขา `[PC]` / `[IP]` เฉพาะวิชาที่ต่างกัน
> 3. **ผูก 1:1 กับ Google Sheets:** 1 แท็บด้านบน = 1 ไฟล์ Google Sheet พอดี ทำให้เพิ่มข้อสอบ แก้โพย และโหลดไฟล์ย่อยรายวิชาได้ตรงไปตรงมา
> 4. **อ้างอิงรายวิชาบังคับครบ 100% จากทั้ง 2 หลักสูตร** (ภ.บ. บริบาลทางเภสัชกรรม PC + เภสัชกรรมอุตสาหการ / Pharm Sci 65 IP): รวม **52 วิชาบังคับสายเนื้อหา + 1 วิชาเสริม `Patient Safety` = 53 วิชา** (คัดวิชาภาษา 4 วิชา, PIL 6 วิชา, โครงงานวิจัย 1 วิชา และฝึกงานปี 6 อีก 8 วิชาออก)

---

## 1. โครงสร้างหน้าแรกและการโหลดข้อมูล (Pre-Start Selector Flow)

```mermaid
flowchart TD
  A["เปิดเว็บ Study Hub (โหลดเฉพาะ manifest.json ~100 KB)"] --> B["แถบหลัก (Top Tags): Year 1 | Year 2 | Year 3 | Year 4 | Year 5 | CC | IP | PC"]
  B -->|"เลือก Year 1 - Year 5"| C["แสดงกลุ่มวิชาภาษาอังกฤษในปีนั้น (SCI / BPP / MED / IDT / IDQ / IDG / PT / IND)"]
  B -->|"เลือก CC / IP / PC"| D["แสดงหัวข้อคลังสอบใบประกอบฯ (PLE Exam Banks)"]
  C --> F["ตัวกรองเสริมในหน้า: All / PC / IP หรือกรองเฉพาะหมวด (เช่น IDT)"]
  F --> G["กดเลือกรายวิชา -> โหลดไฟล์ย่อยเฉพาะวิชานั้น + แคช IndexedDB"]
  D --> G
  G --> H["เข้าโหมด: MCQ Quiz / Pokémon Mode / Notes & Flashcards"]
```

---

## 2. แผนผัง Top Tags 8 แท็บ <-> Google Sheets (1:1 Mapping)

| ลำดับแท็บ (Top Tag) | ไฟล์ Google Sheet | หมวดย่อยภาษาอังกฤษด้านใน (Categories) | จำนวนวิชาบังคับ | สาขาที่รองรับ |
|---|---|---|---:|---|
| **`Year 1`** | `Sheet_Year1` | `SCI`, `BPP`, `IDG` | 9 วิชา | PC & IP |
| **`Year 2`** | `Sheet_Year2` | `SCI`, `MED`, `BPP`, `IDT`, `IDQ`, `IDG` | 14 วิชา (+1 เสริม) | PC & IP |
| **`Year 3`** | `Sheet_Year3` | `IDT`, `IDQ`, `IDG` | 9 วิชา (+2 Lab IP) | PC & IP |
| **`Year 4`** | `Sheet_Year4` | `IDT`, `IDQ`, `IDG`, `PT [PC]`, `IND [IP]` | 6 ร่วม + 4 PC + 3 IP | PC & IP |
| **`Year 5`** | `Sheet_Year5` | `PT [PC]`, `IND [IP]` | 2 PC + 3 IP | PC & IP |
| **`CC`** | `Sheet_CC` *(ไฟล์เดิม)* | `Clinic`, `Product`, `SAP` (19 Topics · 9,200 ข้อ) | PLE Core | PC & IP |
| **`IP`** | `Sheet_IP` | `Formulation & Process`, `Engineering`, `QC & Validation`, `Sterile & Biologics`, `GMP & RA` | PLE Industrial | IP |
| **`PC`** | `Sheet_PC` | `Pharmacotherapy Cases`, `Clinical PK & TDM`, `Nutrition`, `ADR & DIS`, `Pharmacy Service` | PLE Care | PC |

### ความหมายรหัสหมวดภาษาอังกฤษ (English Category Codes)

| Code | English Category Name | Scope | Program |
|---|---|---|---|
| `SCI` | **Basic Science** | Calculus, Chemistry, Physics, Biostatistics | Both |
| `MED` | **Pre-Clinical Science** | Physiology, Clinical Biochemistry, Immunology | Both |
| `BPP` | **Basic Pharmacy Principles** | Pharmacognosy I, Microbiology, Cell Bio & Biochem, Nutrition, DDD & Tox | Both |
| `IDT` | **Integrated Drug Therapy** | `IDT I` to `IDT VII` | Both |
| `IDQ` | **Integrated Drug Development & QC** | `IDQ I` to `IDQ VII` (+ `IDQ LAB I-II` for IP) | Both (+IP Labs) |
| `IDG` | **Integrated Drug & Health System Governance** | `IDG I` to `IDG VI` (+ `Patient Safety`) | Both |
| `PT` | **Advanced Pharmacotherapy & Clinical Care** | Clinical Skills, Adv Pharm Service, Med Nutrition, `Pharmacotherapy I-III` | **PC Only** |
| `IND` | **Advanced Industrial Pharmacy** | Ind Processing, Ind Engineering, Pharmacognosy II, Int GMP, Reg Tech Req, Drug QC I | **IP Only** |

---

## 3. รายละเอียดรายวิชาในแต่ละ Top Tag (จัดตามชั้นปีใช้งานจริง)

### Tag 1: `Year 1` (9 Courses | PC & IP)

| Category | Course No. | Course Name (English) | Sem | Cr | Program |
|---|---|---|---|---:|---|
| `SCI` | `2301103` | Calculus I | Sem 1 | 3 | Both |
| `SCI` | `2302161` | General Chemistry | Sem 1 | 3 | Both |
| `SCI` | `2603282` | Statistics for Biological Science | Sem 1 | 3 | Both |
| `SCI` | `2302236` | Physical Chemistry | Sem 2 | 2 | Both |
| `SCI` | `2302263` | Organic Chemistry I | Sem 2 | 3 | Both |
| `SCI` | `2302162` | Chemistry Laboratory for Pharmaceutical Sciences | Sem 2 | 1 | Both |
| `SCI` | `2304116` | Physics for Pharmaceutical Sciences | Sem 2 | 2 | Both |
| `BPP` | `3315101` | Pharmacognosy I | Sem 2 | 2 | Both |
| `IDG` | `3300112` | IDG I (Health & Drug System, Ethics) | Sem 1 | 2 | Both |

---

### Tag 2: `Year 2` (14 Courses + 1 Optional | PC & IP)

| Category | Course No. | Course Name (English) | Sem | Cr | Program |
|---|---|---|---|---:|---|
| `SCI` | `2302264` | Organic Chemistry II | Sem 1 | 3 | Both |
| `MED` | `3300231` | Physiology and Clinical Biochemistry I | Sem 1 | 3 | Both |
| `MED` | `3300232` | Physiology and Clinical Biochemistry II | Sem 1 | 3 | Both |
| `MED` | `3300233` | Physiology and Clinical Biochemistry Lab I | Sem 1 | 1 | Both |
| `MED` | `3300234` | Physiology and Clinical Biochemistry Lab II | Sem 1 | 1 | Both |
| `MED` | `3300235` | Immunology for Pharmacy | Sem 1 | 2 | Both |
| `BPP` | `3300113` | Microbiology for Pharmacy | Sem 1 | 1.5 | Both |
| `BPP` | `3300230` | Cell Biology and Biochemistry | Sem 1 | 4 | Both |
| `BPP` | `3300236` | Pharmaceutical Nutrition | Sem 2 | 1.5 | Both |
| `BPP` | `3300237` | Drug Discovery, Drug Action and Toxicology (DDD) | Sem 2 | 5 | Both |
| `IDT` | `3300331` | IDT I (Patient Evaluation & Care Plan Basics) | Sem 2 | 1.5 | Both |
| `IDT` | `3300332` | IDT II (ANS, Pain/Inflam, Gout, GI, Resp, Derm) | Sem 2 | 5 | Both |
| `IDQ` | `3300242` | IDQ III (Dosage Form Design, Stability, BUD) | Sem 2 | 2 | Both |
| `IDG` | `3300244` | IDG II (EBM, Pharmacoepidemiology, Drug Info) | Sem 2 | 2 | Both |
| `IDG` *(Opt)* | `0295107` | Patient Safety *(Required Gen-Ed)* | Sem 2 | 3 | Both |

---

### Tag 3: `Year 3` (9 Shared Courses + 2 IP Labs = 11 Courses)

| Category | Course No. | Course Name (English) | Sem *(63 / 65)* | Cr | Program |
|---|---|---|---|---:|---|
| `IDT` | `3300333` | IDT III (Infectious Diseases) | Sem 1 / Sem 2 | 5 | Both |
| `IDT` | `3300334` | IDT IV (Endocrine, DM, Thyroid, Bone, Hormones) | Sem 2 / Sem 1 | 4 | Both |
| `IDT` | `3300335` | IDT V (HT, Dyslipidemia, Chronic CV, Early CKD) | Sem 2 | 4 | Both |
| `IDQ` | `3300238` | IDQ I (Pharmaceutical Analysis I, Pharmacopoeia) | Sem 1 | 2.5 | Both |
| `IDQ` | `3300240` | IDQ LAB I (Pharmaceutical Analysis Lab I) | Sem 1 | 1 | **IP Only** |
| `IDQ` | `3300239` | IDQ II (Spectroscopy, Chromatography, Validation) | Sem 2 | 2.5 | Both |
| `IDQ` | `3300241` | IDQ LAB II (Analysis & Micro QC Lab II) | Sem 2 | 1 | **IP Only** |
| `IDQ` | `3300243` | IDQ IV (Liquid, Semi-Solid, Solid, Compounding) | Sem 1 | 4 | Both |
| `IDQ` | `3300338` | IDQ V (Sterile, Radiopharm, Devices, Bioequivalence) | Sem 2 | 4 | Both |
| `IDG` | `3300336` | IDG III (Consumer Protection, HTA, Pharmacoeconomics) | Sem 2 / Sem 1 | 2 | Both |
| `IDG` | `3300340` | IDG IV (Communication, Health Behavior, Promotion) | Sem 1 / Sem 2 | 2 | Both |

---

### Tag 4: `Year 4` (6 Shared + 4 PC + 3 IP = 13 Courses)

| Category | Course No. | Course Name (English) | Sem | Cr | Program |
|---|---|---|---|---:|---|
| `IDT` | `3300433` | IDT VI (CNS & Neuropsychiatric Disorders) | Sem 1 | 5 | Both |
| `IDT` | `3300434` | IDT VII (Hematology, Immunology, Oncology) | Sem 1 | 2.5 | Both |
| `IDQ` | `3300431` | IDQ VI (Biologics, Biopharmaceuticals, QbD, Biosimilars) | Sem 1 | 3 | Both |
| `IDQ` | `3300432` | IDQ VII (Herbal Products, Supplements, Medical Food) | Sem 2 | 2 | Both |
| `IDG` | `3300435` | IDG V (Drug System Management, GxPs, National Policy) | Sem 1 | 2 | Both |
| `IDG` | `3300436` | IDG VI (Pharmacy Law, Regulations & Ethics) | Sem 2 | 2 | Both |
| `PT` | `3312501` | Clinical Skills in Pharmaceutical Care | Sem 2 | 2 | **PC Only** |
| `PT` | `3312502` | Advanced Pharmacy Service System | Sem 2 | 1.5 | **PC Only** |
| `PT` | `3314553` | Medical Nutrition Therapy | Sem 2 | 1.5 | **PC Only** |
| `PT` | `3312503` | Pharmacotherapy I (CV, DM, Nephrology) | Sem 2 | 4 | **PC Only** |
| `IND` | `3311501` | Principles of Industrial Pharmaceutical Processing | Sem 2 | 3 | **IP Only** |
| `IND` | `3311502` | Principles of Industrial Pharmaceutical Engineering | Sem 2 | 2 | **IP Only** |
| `IND` | `3315501` | Pharmacognosy II (Isolation & Natural Drug Dev) | Sem 2 | 2 | **IP Only** |

---

### Tag 5: `Year 5` (2 PC + 3 IP = 5 Courses)

| Category | Course No. | Course Name (English) | Sem | Cr | Program |
|---|---|---|---|---:|---|
| `PT` | `3312504` | Pharmacotherapy II (Infectious Diseases, Oncology) | Sem 1 | 3 | **PC Only** |
| `PT` | `3312505` | Pharmacotherapy III (Derm, MSK, Resp, GI, Thyroid, Neuropsych) | Sem 2 | 4 | **PC Only** |
| `IND` | `3311401` | Integrated Good Manufacturing Practice (INT GMP) | Sem 1 | 2 | **IP Only** |
| `IND` | `3311503` | Technical Requirement for Registration of Pharmaceuticals | Sem 1 | 1 | **IP Only** |
| `IND` | `3314501` | Drug Quality Control I | Sem 1 | 2 | **IP Only** |

---

### Tag 6-8: `CC` | `IP` | `PC` (PLE Licensure Exam Banks)

- **`CC` (Core Competency, คลังเดิม 9,200 ข้อ):** `Clinic`, `Product`, `SAP` (19 topics เดิม + สร้าง `battle-bank.json` แยกสำหรับ Battle Tower / PvP เหมือนเดิม)
- **`IP` (Industrial Pharmacy):** Formulation & Scale-up, Pharmaceutical Engineering, QC/Validation/Stability, Sterile & Biologics, GMP/PIC/S & Regulatory Affairs
- **`PC` (Pharmaceutical Care):** Internal Medicine & Ambulatory Care Cases, Clinical PK/TDM, Medical Nutrition, ADR/DIS, Hospital & Community Pharmacy Services

---

## 4. รายวิชาบังคับที่คัดออก (Excluded Non-Exam Courses : 19 Courses)

- **Required English (4):** `5500111`, `5500112`, `5500309`, `5500310`
- **Experiential Learning / PIL 1-6 (6):** `3300199`, `3300299`, `3300398`, `3300399`, `3300498`, `3300499`
- **Senior Research Project (1):** `3300503`
- **Year 6 Clerkships (PC : 5):** `3300071`-`3300075`
- **Year 6 Clerkships (IP : 3):** `3301602`-`3301604`

---

## 5. ตัวอย่าง `manifest.json` ตามโครงสร้าง Top Tags ใหม่

```json
{
  "version": "2026-12-15",
  "topTags": [
    { "id": "Y1", "label": "Year 1", "sheetKey": "Sheet_Year1", "categories": ["SCI", "BPP", "IDG"] },
    { "id": "Y2", "label": "Year 2", "sheetKey": "Sheet_Year2", "categories": ["SCI", "MED", "BPP", "IDT", "IDQ", "IDG"] },
    { "id": "Y3", "label": "Year 3", "sheetKey": "Sheet_Year3", "categories": ["IDT", "IDQ", "IDG"] },
    { "id": "Y4", "label": "Year 4", "sheetKey": "Sheet_Year4", "categories": ["IDT", "IDQ", "IDG", "PT", "IND"] },
    { "id": "Y5", "label": "Year 5", "sheetKey": "Sheet_Year5", "categories": ["PT", "IND"] },
    { "id": "CC", "label": "CC",     "sheetKey": "Sheet_CC",    "categories": ["Clinic", "Product", "SAP"], "battleBank": "battle-bank.json" },
    { "id": "IP", "label": "IP",     "sheetKey": "Sheet_IP",    "categories": ["Formulation", "Engineering", "QC", "Biologics", "GMP_RA"] },
    { "id": "PC", "label": "PC",     "sheetKey": "Sheet_PC",    "categories": ["Pharmacotherapy", "ClinicalPK", "Nutrition", "ADR_DIS", "Service"] }
  ],
  "categoryMeta": {
    "SCI": { "label": "Basic Science", "program": "BOTH" },
    "MED": { "label": "Pre-Clinical Science", "program": "BOTH" },
    "BPP": { "label": "Basic Pharmacy Principles", "program": "BOTH" },
    "IDT": { "label": "Integrated Drug Therapy", "program": "BOTH" },
    "IDQ": { "label": "Integrated Drug Development & QC", "program": "BOTH" },
    "IDG": { "label": "Integrated Drug & Health System Governance", "program": "BOTH" },
    "PT":  { "label": "Advanced Pharmacotherapy & Clinical Care", "program": "PC" },
    "IND": { "label": "Advanced Industrial Pharmacy", "program": "IP" }
  }
}
```
