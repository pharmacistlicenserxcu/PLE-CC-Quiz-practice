# -*- coding: utf-8 -*-
"""
Canonical PLE-CC1 Course Syllabus Blueprint & Normalizer.
Single source of truth for Column M (Topic), Column N (Subtopic), and Column O (Track).
"""
import re

CANONICAL_BLUEPRINT = {
    "Clinic": {
        "1. Musculoskeletal": [
            "1.1 Osteoarthritis",
            "1.2 Osteoporosis",
            "1.3 Rheumatoid arthritis",
            "1.4 Gout",
        ],
        "2. Cardiovascular": [
            "2.1 Hypertension",
            "2.2 Stable Heart Failure",
            "2.3 Coronary artery disease",
            "2.4 Dyslipidemias",
            "2.5 Venous thromboembolism",
        ],
        "3. Dermatologic": [
            "3.1 Urticaria & Angioedema",
            "3.2 Superficial fungal",
            "3.3 Acne",
            "3.4 Eczema & Dermatitis",
            "3.5 Herpes & Zoster",
            "3.6 Wound",
            "3.7 Seborrheic dermatitis",
            "3.8 Psoriasis",
            "3.9 Viral warts",
        ],
        "4. Endocrine": [
            "4.1 Diabetes mellitus",
            "4.2 Hypo/Hyperthyroidism",
            "4.3 Obesity",
        ],
        "5. Gastrointestinal": [
            "5.1 GERD",
            "5.2 Nausea and vomiting",
            "5.3 Dyspepsia & PUD",
            "5.4 Diarrhea & Constipation",
            "5.5 Stress ulcer disease",
            "5.6 Hepatitis B virus",
            "5.7 Inflammatory bowel",
        ],
        "6. Hematologic": [
            "6.1 Anemia",
            "6.2 Hemolytic anemia",
        ],
        "7. Immunologic": [
            "7.1 Allergic rhinitis",
            "7.2 Hypersensitivity",
            "7.3 Systemic lupus",
            "7.4 EPI Vaccines",
        ],
        "8. Infectious diseases": [
            "8.1 HIV infection",
            "8.2 Parasitic infections",
            "8.3 STDs & vaginitis",
            "8.4 Tuberculosis",
            "8.5 URTI",
            "8.6 Cystitis",
            "8.7 Pneumonia",
            "8.8 Skin & soft tissue infections",
        ],
        "9. Neurologic": [
            "9.1 Headache (migraine, tension)",
            "9.2 Epilepsy",
            "9.3 Pain management",
            "9.4 Stroke",
            "9.5 Peripheral neuropathy",
            "9.6 Parkinson disease",
            "9.7 Dementia, Alzheimer's",
        ],
        "10. Psychiatric": [
            "10.1 Drug & alcohol abuse",
            "10.2 Tobacco dependence",
            "10.3 Anxiety/depression",
            "10.4 Insomnia",
        ],
        "11. Pulmonary": [
            "11.1 Asthma",
            "11.2 COPD",
        ],
        "12. Gynaecologic/GU": [
            "12.1 Dysmenorrhea",
            "12.2 Oral contraceptive",
            "12.3 Hormonal replacement",
            "12.4 Urinary incontinence",
        ],
        "13. Eye disorder": [
            "13.1 Conjunctivitis",
            "13.2 Hordeolum",
            "13.3 Contact Lens",
            "13.4 Glaucoma, Cataract",
        ],
        "14. Oncologic": [
            "14.1 CINV & Supportive Care",
            "14.2 Lung Cancer",
            "14.3 Chemotherapy Regimens & Cytotoxic Therapy",
            "14.4 Targeted & Immunotherapy",
            "14.5 Breast & Hormone-Dependent Cancers",
            "14.6 Cancer Biology, Risk & Screening",
        ],
        "15. Renal": [
            "15.1 Acute kidney injury",
            "15.2 Chronic kidney diseases",
            "15.3 Fluid & Electrolyte",
            "15.4 Drug-induced Kidney Disease",
        ],
        "17. Medicinal Chemistry": [
            "17.1 Physicochemical properties",
            "17.2 Stereochemistry",
            "17.3 Prodrug & Drug Metabolism",
            "17.4 SAR & Drug Design",
        ],
        "18. Clinical Nutrition": [
            "18.1 Clinical Nutrition",
        ],
        "19. Herbal Medicine": [
            "19.1 Herbal Medicine (Clinical Use)",
        ],
        "20. Toxicology & Poisoning": [
            "20.1 Toxicology & Poisoning",
        ],
    },
    "Product": {
        "1. Titrations": [
            "1.1 Acid-base titration",
            "1.2 Redox titration",
            "1.3 Precipitation titration",
            "1.4 Complexometric titration",
            "1.5 Equilibrium & Stoichiometry",
        ],
        "2. Chromatography": [
            "2.1 TLC (Thin Layer)",
            "2.2 HPLC (Liquid Chromatography)",
            "2.3 GC (Gas Chromatography)",
            "2.4 System Suitability Testing",
            "2.5 Chromatographic QA",
        ],
        "3. Spectroscopy & Optics": [
            "3.1 UV-Vis Spectroscopy",
            "3.2 Infrared (IR) Spectroscopy",
            "3.3 NMR & Mass Spectrometry",
            "3.4 Polarimetry",
            "3.5 Refractometry",
        ],
        "4. Preformulation & GMP": [
            "4.1 Excipients classification",
            "4.2 Container & Closure Systems",
            "4.3 Stability testing",
            "4.4 Good Manufacturing Practice",
            "4.5 Cross-contamination control",
        ],
        "5. Pharmaceutical Calc": [
            "5.1 Compounding adjustments",
            "5.2 Assay & Concentration",
            "5.3 Dissolution & Release profile",
            "5.4 Uniformity of Dosage Units",
            "5.5 Beyond-Use Date (BUD)",
        ],
        "6. Solid Dosage Forms": [
            "6.1 Tablet Manufacturing",
            "6.2 Tablet Defects",
            "6.3 Tablet Coating",
            "6.4 Hard & Soft Gelatin Capsules",
            "6.5 Powders & Granules",
        ],
        "7. Liquid & Semisolids": [
            "7.1 Solutions, Syrups & Elixirs",
            "7.2 Suspensions",
            "7.3 Emulsions",
            "7.4 Gels",
            "7.5 Creams & Ointments",
            "7.6 Suppositories",
        ],
        "8. Biopharm & Drug Release": [
            "8.1 Diffusion & Fick's laws",
            "8.2 BCS Classification",
            "8.3 Dissolution testing",
            "8.4 Modified-Release DDS",
            "8.5 Transdermal Delivery (TDS)",
            "8.6 Bioavailability & Bioequivalence",
        ],
        "9. Sterile & Special Forms": [
            "9.1 Sterile Cleanroom specs",
            "9.2 Autoclave & Sterilization",
            "9.3 Sterility & Pyrogen testing",
            "9.4 Parenterals & Ophthalmic",
            "9.5 Inhalation devices",
        ],
        "10. Biotech Products": [
            "10.1 Recombinant DNA",
            "10.2 Cell culture & fermentation",
            "10.3 Downstream processing",
            "10.4 Pharmacokinetics of proteins",
            "10.5 Biosimilars & Quality Control",
        ],
        "11. Herbal Products": [
            "11.1 Herb classification & Law",
            "11.2 Traditional Medicine",
            "11.3 Herbal Extraction methods",
            "11.4 Quality Control of Herbs",
            "11.5 Herbal specifications",
        ],
        "12. Food Products & QA": [
            "12.1 Food classification & Law",
            "12.2 Proximate Analysis of food",
            "12.3 Nutrition Labeling & GDA",
            "12.4 Food safety & Adulterants",
            "12.5 Food manufacturing QA",
        ],
    },
    "SAP": {
        "1. Law & Regulations Ethics": [
            "1.1 พ.ร.บ. ยา พ.ศ. 2510",
            "1.2 พ.ร.บ. ยาเสพติดให้โทษ & วัตถุออกฤทธิ์",
            "1.3 พ.ร.บ. ผลิตภัณฑ์สมุนไพร & เครื่องสำอาง",
            "1.4 พ.ร.บ. วิชาชีพเภสัชกรรม 2537",
            "1.5 ข้อบังคับสภาเภสัชกรรม",
            "1.6 คำประกาศสิทธิผู้ป่วย & Informed Consent",
            "1.7 Research Ethics & Human Subjects",
        ],
        "2. Health Systems & Policy": [
            "2.1 ระบบประกันสุขภาพ",
            "2.2 นโยบายการใช้ยาอย่างสมเหตุผล",
        ],
        "3. Pharmacoeconomics": [
            "3.1 วิธีประเมินต้นทุนและประสิทธิผล",
            "3.2 การคำนวณคุณค่า",
        ],
        "4. Research & Biostats": [
            "4.1 รูปแบบการวิจัยทางคลินิก",
            "4.2 สถิติวิเคราะห์",
        ],
    },
}

# Reverse lookups
SUBTOPIC_TO_TRACK_TOPIC = {}
TOPIC_TO_TRACK = {}
for trk, groups in CANONICAL_BLUEPRINT.items():
    for grp, subs in groups.items():
        TOPIC_TO_TRACK[grp] = trk
        for sub in subs:
            SUBTOPIC_TO_TRACK_TOPIC[sub] = (trk, grp)


def _match_topic_hint(topic_raw, category_raw, track_raw):
    t = f"{topic_raw} {category_raw}".lower()
    if "musculo" in t: return ("Clinic", "1. Musculoskeletal")
    if "cardio" in t: return ("Clinic", "2. Cardiovascular")
    if "dermat" in t: return ("Clinic", "3. Dermatologic")
    if "endocrin" in t: return ("Clinic", "4. Endocrine")
    if "gastro" in t: return ("Clinic", "5. Gastrointestinal")
    if "hemato" in t: return ("Clinic", "6. Hematologic")
    if "immuno" in t: return ("Clinic", "7. Immunologic")
    if "infect" in t: return ("Clinic", "8. Infectious diseases")
    if "neuro" in t: return ("Clinic", "9. Neurologic")
    if "psych" in t: return ("Clinic", "10. Psychiatric")
    if "pulmon" in t: return ("Clinic", "11. Pulmonary")
    if "gynae" in t or "genito" in t: return ("Clinic", "12. Gynaecologic/GU")
    if "eye" in t or "ophth" in t and "sterile" not in t: return ("Clinic", "13. Eye disorder")
    if "onco" in t: return ("Clinic", "14. Oncologic")
    if "renal" in t: return ("Clinic", "15. Renal")
    if "medicinal chem" in t or "medchem" in t: return ("Clinic", "17. Medicinal Chemistry")
    if "nutrition" in t: return ("Clinic", "18. Clinical Nutrition")
    if "toxic" in t or "poison" in t: return ("Clinic", "20. Toxicology & Poisoning")
    if "herbal" in t:
        if "product" in str(track_raw).lower():
            return ("Product", "11. Herbal Products")
        return ("Clinic", "19. Herbal Medicine")
    if "titration" in t: return ("Product", "1. Titrations")
    if "chromat" in t: return ("Product", "2. Chromatography")
    if "spectro" in t or "optic" in t: return ("Product", "3. Spectroscopy & Optics")
    if "preform" in t or "gmp" in t: return ("Product", "4. Preformulation & GMP")
    if "calc" in t: return ("Product", "5. Pharmaceutical Calc")
    if "solid" in t: return ("Product", "6. Solid Dosage Forms")
    if "liquid" in t or "semisolid" in t: return ("Product", "7. Liquid & Semisolids")
    if "biopharm" in t or "drug release" in t: return ("Product", "8. Biopharm & Drug Release")
    if "sterile" in t or "special form" in t: return ("Product", "9. Sterile & Special Forms")
    if "biotech" in t: return ("Product", "10. Biotech Products")
    if "food" in t: return ("Product", "12. Food Products & QA")
    if "law" in t or "ethic" in t or "social" in t: return ("SAP", "1. Law & Regulations Ethics")
    if "health sys" in t or "admin" in t or "policy" in t: return ("SAP", "2. Health Systems & Policy")
    if "econ" in t: return ("SAP", "3. Pharmacoeconomics")
    if "research" in t or "biostat" in t: return ("SAP", "4. Research & Biostats")
    return ("Clinic", "1. Musculoskeletal")


def _normalize_single(topic_raw="", subtopic_raw="", track_raw="", category_raw="", question_text=""):
    """Map a single legacy (topic, subtopic, track, category) to exact canonical (track, topic, subtopic)."""
    top = str(topic_raw or "").strip()
    sub = str(subtopic_raw or "").strip()
    cat = str(category_raw or "").strip()
    s_low = sub.lower()
    t_low = top.lower()
    q_low = str(question_text or "").lower()
    combo = f"{s_low} {t_low}"

    # Direct exact match first
    if sub in SUBTOPIC_TO_TRACK_TOPIC:
        trk, grp = SUBTOPIC_TO_TRACK_TOPIC[sub]
        return trk, grp, sub

    # --- SAP ---
    for area in (s_low, t_low, cat.lower()):
        if re.search(r'\b(?:cma|cea|cua|cba)\b', area) or any(term in area for term in (
            "cost-effectiveness", "cost-minimization", "cost-utility", "cost-benefit", "วิธีประเมิน", "ต้นทุน"
        )):
            return "SAP", "3. Pharmacoeconomics", "3.1 วิธีประเมินต้นทุนและประสิทธิผล"
        if re.search(r'\b(?:icer|qaly|nlem)\b', area) or any(term in area for term in ("คำนวณคุ", "เศรษฐศาสตร์")):
            return "SAP", "3. Pharmacoeconomics", "3.2 การคำนวณคุณค่า"
        if "pharmacoecon" in area:
            return "SAP", "3. Pharmacoeconomics", "3.1 วิธีประเมินต้นทุนและประสิทธิผล"
    if any(term in combo for term in ("research ethics", "human subjects", "จริยธรรมการวิจัย")):
        return "SAP", "1. Law & Regulations Ethics", "1.7 Research Ethics & Human Subjects"
    if any(k in combo for k in ["สถิติ", "biostat", "rr,", "or,", "hr,", "nnt", "p-value", "chi-square", "anova", "t-test"]):
        return "SAP", "4. Research & Biostats", "4.2 สถิติวิเคราะห์"
    if any(k in combo for k in ["รูปแบบการวิจัย", "rct", "cohort", "case-control", "cross-sectional", "meta-analysis", "evidence-based", "ebm", "research"]):
        return "SAP", "4. Research & Biostats", "4.1 รูปแบบการวิจัยทางคลินิก"
    if any(k in combo for k in ["rdu", "asu", "สมเหตุผล"]):
        return "SAP", "2. Health Systems & Policy", "2.2 นโยบายการใช้ยาอย่างสมเหตุผล"
    if any(k in combo for k in ["ประกันสุขภาพ", "สิทธิการรักษา", "บัตรทอง", "สปสช", "health system", "พฤติกรรมสุขภาพ", "health behavior", "pharmacy administration"]):
        return "SAP", "2. Health Systems & Policy", "2.1 ระบบประกันสุขภาพ"
    if any(k in combo for k in ["สิทธิผู้ป่วย", "informed consent"]):
        return "SAP", "1. Law & Regulations Ethics", "1.6 คำประกาศสิทธิผู้ป่วย & Informed Consent"
    if any(k in combo for k in ["จรรยาบรรณ", "ข้อบังคับสภา", "ethic"]) and "พ.ร.บ. ยา" not in s_low:
        return "SAP", "1. Law & Regulations Ethics", "1.5 ข้อบังคับสภาเภสัชกรรม"
    if any(k in combo for k in ["วิชาชีพเภสัชกรรม", "2537", "ใบประกอบ"]):
        return "SAP", "1. Law & Regulations Ethics", "1.4 พ.ร.บ. วิชาชีพเภสัชกรรม 2537"
    if any(k in combo for k in ["เครื่องสำอาง", "สมุนไพร & เครื่องสำอาง", "พ.ร.บ. ผลิตภัณฑ์สมุนไพร"]) and "11. herbal products" not in t_low:
        return "SAP", "1. Law & Regulations Ethics", "1.3 พ.ร.บ. ผลิตภัณฑ์สมุนไพร & เครื่องสำอาง"
    if any(k in combo for k in ["ยาเสพติด", "วัตถุออกฤทธิ์"]):
        return "SAP", "1. Law & Regulations Ethics", "1.2 พ.ร.บ. ยาเสพติดให้โทษ & วัตถุออกฤทธิ์"
    if any(k in combo for k in ["พ.ร.บ. ยา", "2510", "กฎหมายควบคุมยา", "law & regulations", "pharmacy law", "social & admin"]):
        return "SAP", "1. Law & Regulations Ethics", "1.1 พ.ร.บ. ยา พ.ศ. 2510"

    # --- Clinic 17: Medicinal Chemistry ---
    chemistry_topic = any(term in f"{t_low} {cat.lower()}" for term in ("medicinal chem", "medchem"))
    if str(track_raw).strip().lower() != "product" or chemistry_topic:
        if any(k in s_low for k in ["physicochemical", "pka", "logp", "solubility", "partition"]):
            return "Clinic", "17. Medicinal Chemistry", "17.1 Physicochemical properties"
        if any(k in s_low for k in ["stereochem", "isomer", "enantiomer", "chiral"]):
            return "Clinic", "17. Medicinal Chemistry", "17.2 Stereochemistry"
        if any(k in s_low for k in ["prodrug", "metabolism", "biotransformation", "phase i", "phase ii"]):
            return "Clinic", "17. Medicinal Chemistry", "17.3 Prodrug & Drug Metabolism"
        if chemistry_topic or any(k in s_low for k in ["sar", "drug design", "โครงสร้าง"]):
            return "Clinic", "17. Medicinal Chemistry", "17.4 SAR & Drug Design"

    # --- Clinic 18-20 ---
    if "nutrition" in combo or "enteral" in s_low or "parenteral nutrition" in s_low or "tpn" in s_low:
        return "Clinic", "18. Clinical Nutrition", "18.1 Clinical Nutrition"
    if "toxic" in combo or "poison" in combo or "antidote" in s_low or "overdose" in s_low:
        return "Clinic", "20. Toxicology & Poisoning", "20.1 Toxicology & Poisoning"

    # --- Herbal (split Clinical vs Product) ---
    if "herb" in combo or "สมุนไพร" in combo or "traditional" in combo:
        if any(k in s_low for k in ["quality control", "thp", "pharmacopoeia", "specification", "extraction", "สกัด", "การควบคุมคุณภาพ"]):
            if "extract" in s_low or "สกัด" in s_low:
                return "Product", "11. Herbal Products", "11.3 Herbal Extraction methods"
            if "spec" in s_low:
                return "Product", "11. Herbal Products", "11.5 Herbal specifications"
            return "Product", "11. Herbal Products", "11.4 Quality Control of Herbs"
        if any(k in s_low for k in ["classification & law", "กฎหมายสมุนไพร"]):
            return "Product", "11. Herbal Products", "11.1 Herb classification & Law"
        if "traditional" in s_low:
            return "Product", "11. Herbal Products", "11.2 Traditional Medicine"
        if "11. herbal products" in t_low:
            return "Product", "11. Herbal Products", "11.4 Quality Control of Herbs"
        return "Clinic", "19. Herbal Medicine", "19.1 Herbal Medicine (Clinical Use)"

    # --- Product Groups 1-12 ---
    if "acid-base" in s_low: return "Product", "1. Titrations", "1.1 Acid-base titration"
    if "redox" in s_low: return "Product", "1. Titrations", "1.2 Redox titration"
    if "precipitation" in s_low: return "Product", "1. Titrations", "1.3 Precipitation titration"
    if "complexometric" in s_low: return "Product", "1. Titrations", "1.4 Complexometric titration"
    if "equilibrium" in s_low or "stoichiometry" in s_low or "titration" in t_low:
        return "Product", "1. Titrations", "1.5 Equilibrium & Stoichiometry"

    if "tlc" in s_low or "thin layer" in s_low: return "Product", "2. Chromatography", "2.1 TLC (Thin Layer)"
    if "hplc" in s_low: return "Product", "2. Chromatography", "2.2 HPLC (Liquid Chromatography)"
    if "gc" in s_low or "gas chromat" in s_low: return "Product", "2. Chromatography", "2.3 GC (Gas Chromatography)"
    if "system suitability" in s_low: return "Product", "2. Chromatography", "2.4 System Suitability Testing"
    if "chromat" in combo: return "Product", "2. Chromatography", "2.5 Chromatographic QA"

    if "uv" in s_low: return "Product", "3. Spectroscopy & Optics", "3.1 UV-Vis Spectroscopy"
    if "infrared" in s_low or "ir " in s_low or "(ir)" in s_low: return "Product", "3. Spectroscopy & Optics", "3.2 Infrared (IR) Spectroscopy"
    if "nmr" in s_low or "mass spec" in s_low: return "Product", "3. Spectroscopy & Optics", "3.3 NMR & Mass Spectrometry"
    if "polarimet" in s_low: return "Product", "3. Spectroscopy & Optics", "3.4 Polarimetry"
    if "refract" in s_low: return "Product", "3. Spectroscopy & Optics", "3.5 Refractometry"

    if "excipient" in s_low: return "Product", "4. Preformulation & GMP", "4.1 Excipients classification"
    if "container" in s_low or "closure" in s_low: return "Product", "4. Preformulation & GMP", "4.2 Container & Closure Systems"
    if "stability" in s_low: return "Product", "4. Preformulation & GMP", "4.3 Stability testing"
    if "cross-contamination" in s_low: return "Product", "4. Preformulation & GMP", "4.5 Cross-contamination control"
    if "gmp" in combo or "good manufacturing" in s_low or "preformulation" in t_low:
        return "Product", "4. Preformulation & GMP", "4.4 Good Manufacturing Practice"

    if "compounding" in s_low or "alligation" in s_low: return "Product", "5. Pharmaceutical Calc", "5.1 Compounding adjustments"
    if "assay" in s_low or "concentration" in s_low: return "Product", "5. Pharmaceutical Calc", "5.2 Assay & Concentration"
    if "release profile" in s_low or ("dissolution" in s_low and "calc" in t_low):
        return "Product", "5. Pharmaceutical Calc", "5.3 Dissolution & Release profile"
    if "uniformity" in s_low: return "Product", "5. Pharmaceutical Calc", "5.4 Uniformity of Dosage Units"
    if "bud" in s_low or "beyond-use" in s_low: return "Product", "5. Pharmaceutical Calc", "5.5 Beyond-Use Date (BUD)"
    if "pharmaceutical calc" in combo: return "Product", "5. Pharmaceutical Calc", "5.1 Compounding adjustments"

    if "tablet defect" in s_low or "capping" in s_low or "sticking" in s_low: return "Product", "6. Solid Dosage Forms", "6.2 Tablet Defects"
    if "coating" in s_low: return "Product", "6. Solid Dosage Forms", "6.3 Tablet Coating"
    if "capsule" in s_low: return "Product", "6. Solid Dosage Forms", "6.4 Hard & Soft Gelatin Capsules"
    if "powder" in s_low or "granule" in s_low: return "Product", "6. Solid Dosage Forms", "6.5 Powders & Granules"
    if "tablet" in s_low or "solid dosage" in t_low: return "Product", "6. Solid Dosage Forms", "6.1 Tablet Manufacturing"

    if "solution" in s_low or "syrup" in s_low or "elixir" in s_low: return "Product", "7. Liquid & Semisolids", "7.1 Solutions, Syrups & Elixirs"
    if "suspension" in s_low: return "Product", "7. Liquid & Semisolids", "7.2 Suspensions"
    if "emulsion" in s_low: return "Product", "7. Liquid & Semisolids", "7.3 Emulsions"
    if "gel" in s_low and "gelatin" not in s_low: return "Product", "7. Liquid & Semisolids", "7.4 Gels"
    if "cream" in s_low or "ointment" in s_low: return "Product", "7. Liquid & Semisolids", "7.5 Creams & Ointments"
    if "suppositor" in s_low: return "Product", "7. Liquid & Semisolids", "7.6 Suppositories"

    if "diffusion" in s_low or "fick" in s_low: return "Product", "8. Biopharm & Drug Release", "8.1 Diffusion & Fick's laws"
    if "bcs" in s_low: return "Product", "8. Biopharm & Drug Release", "8.2 BCS Classification"
    if "dissolution" in s_low: return "Product", "8. Biopharm & Drug Release", "8.3 Dissolution testing"
    if "modified-release" in s_low or "sustained" in s_low: return "Product", "8. Biopharm & Drug Release", "8.4 Modified-Release DDS"
    if "transdermal" in s_low or "tds" in s_low: return "Product", "8. Biopharm & Drug Release", "8.5 Transdermal Delivery (TDS)"

    if "cleanroom" in s_low: return "Product", "9. Sterile & Special Forms", "9.1 Sterile Cleanroom specs"
    if "autoclave" in s_low or "steriliz" in s_low: return "Product", "9. Sterile & Special Forms", "9.2 Autoclave & Sterilization"
    if "sterility" in s_low or "pyrogen" in s_low or "lal" in s_low: return "Product", "9. Sterile & Special Forms", "9.3 Sterility & Pyrogen testing"
    if "parenteral" in s_low or ("ophthalmic" in s_low and "product" in f"{track_raw} {t_low}".lower()):
        return "Product", "9. Sterile & Special Forms", "9.4 Parenterals & Ophthalmic"
    if "inhalation" in s_low and ("product" in f"{track_raw} {t_low}".lower() or "device" in s_low):
        if "pulmonary" in t_low or "asthma" in q_low or "copd" in q_low:
            return "Clinic", "11. Pulmonary", "11.1 Asthma"
        return "Product", "9. Sterile & Special Forms", "9.5 Inhalation devices"

    if "recombinant" in s_low: return "Product", "10. Biotech Products", "10.1 Recombinant DNA"
    if "cell culture" in s_low or "fermentation" in s_low: return "Product", "10. Biotech Products", "10.2 Cell culture & fermentation"
    if "downstream" in s_low: return "Product", "10. Biotech Products", "10.3 Downstream processing"
    if "protein" in s_low: return "Product", "10. Biotech Products", "10.4 Pharmacokinetics of proteins"
    if "biosimilar" in s_low or "biotech" in t_low: return "Product", "10. Biotech Products", "10.5 Biosimilars & Quality Control"

    if "food" in combo:
        if "proximate" in s_low: return "Product", "12. Food Products & QA", "12.2 Proximate Analysis of food"
        if "labeling" in s_low or "gda" in s_low: return "Product", "12. Food Products & QA", "12.3 Nutrition Labeling & GDA"
        if "safety" in s_low or "adulterant" in s_low: return "Product", "12. Food Products & QA", "12.4 Food safety & Adulterants"
        if "qa" in s_low: return "Product", "12. Food Products & QA", "12.5 Food manufacturing QA"
        return "Product", "12. Food Products & QA", "12.1 Food classification & Law"

    # --- Clinic Groups 1-15 ---
    if "osteoarthritis" in s_low or "ข้อเสื่อม" in s_low or re.search(r'\boa\b', s_low): return "Clinic", "1. Musculoskeletal", "1.1 Osteoarthritis"
    if "osteoporosis" in s_low or "กระดูกพรุน" in s_low: return "Clinic", "1. Musculoskeletal", "1.2 Osteoporosis"
    if "rheumatoid" in s_low or re.search(r'\bra\b', s_low): return "Clinic", "1. Musculoskeletal", "1.3 Rheumatoid arthritis"
    if "gout" in s_low or "hyperuricemia" in s_low: return "Clinic", "1. Musculoskeletal", "1.4 Gout"

    if "hypertension" in s_low or "htn" in s_low: return "Clinic", "2. Cardiovascular", "2.1 Hypertension"
    if "heart failure" in s_low or "hfref" in s_low or "hfpef" in s_low: return "Clinic", "2. Cardiovascular", "2.2 Stable Heart Failure"
    if "coronary" in s_low or "acs" in s_low or "angina" in s_low or "ischemic heart" in s_low or "arrhythmia" in s_low or "atrial fibrillation" in s_low:
        return "Clinic", "2. Cardiovascular", "2.3 Coronary artery disease"
    if "dyslipid" in s_low or "lipid" in s_low or "cholesterol" in s_low: return "Clinic", "2. Cardiovascular", "2.4 Dyslipidemias"
    if "thrombo" in s_low or "vte" in s_low or "dvt" in s_low or "anticoag" in s_low or "warfarin" in s_low:
        return "Clinic", "2. Cardiovascular", "2.5 Venous thromboembolism"

    if "urticaria" in s_low or "angioedema" in s_low: return "Clinic", "3. Dermatologic", "3.1 Urticaria & Angioedema"
    if "fungal" in s_low or "tinea" in s_low or "onychomycosis" in s_low: return "Clinic", "3. Dermatologic", "3.2 Superficial fungal"
    if "acne" in s_low: return "Clinic", "3. Dermatologic", "3.3 Acne"
    if ("eczema" in s_low or "dermatitis" in s_low) and "seborrheic" not in s_low: return "Clinic", "3. Dermatologic", "3.4 Eczema & Dermatitis"
    if "herpes" in s_low or "zoster" in s_low: return "Clinic", "3. Dermatologic", "3.5 Herpes & Zoster"
    if "wound" in s_low or ("scabies" in s_low and "dermat" in t_low): return "Clinic", "3. Dermatologic", "3.6 Wound"
    if "seborrheic" in s_low: return "Clinic", "3. Dermatologic", "3.7 Seborrheic dermatitis"
    if "psoriasis" in s_low: return "Clinic", "3. Dermatologic", "3.8 Psoriasis"
    if "warts" in s_low: return "Clinic", "3. Dermatologic", "3.9 Viral warts"

    if "diabetes" in s_low or "dm" in s_low.split(): return "Clinic", "4. Endocrine", "4.1 Diabetes mellitus"
    if "thyroid" in s_low or "cushing" in s_low: return "Clinic", "4. Endocrine", "4.2 Hypo/Hyperthyroidism"
    if "obesity" in s_low or "metabolic syndrome" in s_low: return "Clinic", "4. Endocrine", "4.3 Obesity"

    if "gerd" in s_low or "reflux" in s_low: return "Clinic", "5. Gastrointestinal", "5.1 GERD"
    if "nausea" in s_low or "vomit" in s_low: return "Clinic", "5. Gastrointestinal", "5.2 Nausea and vomiting"
    if "dyspepsia" in s_low or "pud" in s_low or "peptic" in s_low or "h. pylori" in s_low or "hemorrhoid" in s_low:
        return "Clinic", "5. Gastrointestinal", "5.3 Dyspepsia & PUD"
    if "diarrhea" in s_low or "constipation" in s_low or "bowel" in s_low or "dysentery" in s_low:
        return "Clinic", "5. Gastrointestinal", "5.4 Diarrhea & Constipation"
    if "stress ulcer" in s_low: return "Clinic", "5. Gastrointestinal", "5.5 Stress ulcer disease"
    if "hepatitis" in s_low or "cirrhosis" in s_low or "liver" in s_low: return "Clinic", "5. Gastrointestinal", "5.6 Hepatitis B virus"
    if "inflammatory bowel" in s_low or "ibd" in s_low: return "Clinic", "5. Gastrointestinal", "5.7 Inflammatory bowel"

    if "hemolytic" in s_low or "g6pd" in s_low or "thalassemia" in s_low: return "Clinic", "6. Hematologic", "6.2 Hemolytic anemia"
    if "anemia" in s_low or "hematolog" in t_low: return "Clinic", "6. Hematologic", "6.1 Anemia"

    if "allergic rhinitis" in s_low: return "Clinic", "7. Immunologic", "7.1 Allergic rhinitis"
    if "hypersensitiv" in s_low or "allergy" in s_low or "anaphylaxis" in s_low: return "Clinic", "7. Immunologic", "7.2 Hypersensitivity"
    if "lupus" in s_low or "sle" in s_low: return "Clinic", "7. Immunologic", "7.3 Systemic lupus"
    if "vaccine" in s_low or "epi" in s_low or "immuniz" in s_low: return "Clinic", "7. Immunologic", "7.4 EPI Vaccines"

    if "hiv" in s_low or "opportunistic" in s_low: return "Clinic", "8. Infectious diseases", "8.1 HIV infection"
    if "parasit" in s_low or "anthelmint" in s_low or "malaria" in s_low or "scabies" in s_low: return "Clinic", "8. Infectious diseases", "8.2 Parasitic infections"
    if "std" in s_low or "vaginit" in s_low or "sexually" in s_low or "gonorrhea" in s_low or "syphilis" in s_low: return "Clinic", "8. Infectious diseases", "8.3 STDs & vaginitis"
    if "tuberculosis" in s_low or "tb" in s_low.split(): return "Clinic", "8. Infectious diseases", "8.4 Tuberculosis"
    if "urti" in s_low or "upper respiratory" in s_low or "respiratory tract" in s_low or "pharyngitis" in s_low or "sinusitis" in s_low:
        return "Clinic", "8. Infectious diseases", "8.5 URTI"
    if "cystitis" in s_low or "urinary tract" in s_low or "uti" in s_low: return "Clinic", "8. Infectious diseases", "8.6 Cystitis"
    if "skin & soft tissue" in s_low or "skin and soft tissue" in s_low or re.search(r'\bssti\b', s_low):
        return "Clinic", "8. Infectious diseases", "8.8 Skin & soft tissue infections"
    if "pneumonia" in s_low or "sepsis" in s_low or "antimicrobial" in s_low or "infectious" in t_low:
        return "Clinic", "8. Infectious diseases", "8.7 Pneumonia"

    if "headache" in s_low or "migraine" in s_low: return "Clinic", "9. Neurologic", "9.1 Headache (migraine, tension)"
    if "epilepsy" in s_low or "seizure" in s_low: return "Clinic", "9. Neurologic", "9.2 Epilepsy"
    if "pain" in s_low: return "Clinic", "9. Neurologic", "9.3 Pain management"
    if "stroke" in s_low: return "Clinic", "9. Neurologic", "9.4 Stroke"
    if "neuropathy" in s_low: return "Clinic", "9. Neurologic", "9.5 Peripheral neuropathy"
    if "parkinson" in s_low: return "Clinic", "9. Neurologic", "9.6 Parkinson disease"
    if "dementia" in s_low or "alzheimer" in s_low: return "Clinic", "9. Neurologic", "9.7 Dementia, Alzheimer's"

    if "alcohol" in s_low or "substance" in s_low or "drug & alcohol" in s_low: return "Clinic", "10. Psychiatric", "10.1 Drug & alcohol abuse"
    if "tobacco" in s_low or "smoking" in s_low: return "Clinic", "10. Psychiatric", "10.2 Tobacco dependence"
    if "anxiety" in s_low or "depress" in s_low or "bipolar" in s_low or "schizo" in s_low: return "Clinic", "10. Psychiatric", "10.3 Anxiety/depression"
    if "insomnia" in s_low or "sleep" in s_low: return "Clinic", "10. Psychiatric", "10.4 Insomnia"

    if "copd" in s_low or "obstructive pulmonary" in s_low: return "Clinic", "11. Pulmonary", "11.2 COPD"
    if "asthma" in s_low or "pulmonary" in t_low: return "Clinic", "11. Pulmonary", "11.1 Asthma"

    if "dysmenorrhea" in s_low: return "Clinic", "12. Gynaecologic/GU", "12.1 Dysmenorrhea"
    if "contracept" in s_low: return "Clinic", "12. Gynaecologic/GU", "12.2 Oral contraceptive"
    if "hormon" in s_low or "hrt" in s_low or "menopaus" in s_low: return "Clinic", "12. Gynaecologic/GU", "12.3 Hormonal replacement"
    if "incontinence" in s_low or "bph" in s_low or "prostate" in s_low: return "Clinic", "12. Gynaecologic/GU", "12.4 Urinary incontinence"

    if "conjunctiv" in s_low: return "Clinic", "13. Eye disorder", "13.1 Conjunctivitis"
    if "hordeolum" in s_low: return "Clinic", "13. Eye disorder", "13.2 Hordeolum"
    if "contact lens" in s_low: return "Clinic", "13. Eye disorder", "13.3 Contact Lens"
    if "glaucoma" in s_low or "cataract" in s_low: return "Clinic", "13. Eye disorder", "13.4 Glaucoma, Cataract"

    if "cinv" in s_low or "oncolog" in combo or "cancer" in s_low or "chemotherapy" in s_low:
        return "Clinic", "14. Oncologic", "14.1 CINV & Supportive Care"

    if any(term in s_low for term in ("drug-induced kidney", "drug induced kidney", "drug-induced nephrotoxicity")):
        return "Clinic", "15. Renal", "15.4 Drug-induced Kidney Disease"
    if "aki" in s_low or "acute kidney" in s_low: return "Clinic", "15. Renal", "15.1 Acute kidney injury"
    if "ckd" in s_low or "chronic kidney" in s_low: return "Clinic", "15. Renal", "15.2 Chronic kidney diseases"
    if "fluid" in s_low or "electrolyte" in s_low or "acid-base disorder" in s_low:
        return "Clinic", "15. Renal", "15.3 Fluid & Electrolyte"

    # Fallback by topic/category hint -> first canonical subtopic of that group
    trk, grp = _match_topic_hint(top, cat, track_raw)
    return trk, grp, CANONICAL_BLUEPRINT[trk][grp][0]


def normalize_taxonomy(topic_raw="", subtopic_raw="", track_raw="", category_raw="", question_text=""):
    """Map single or multi-subtopic (separated by ';' or ', X.Y ') to canonical (track, topic, subtopic_str)."""
    sub = str(subtopic_raw or "").strip()
    if sub and sub not in SUBTOPIC_TO_TRACK_TOPIC:
        delimiter = r"\s*;\s*|\s*,\s*(?=\d+\.\d+\s)"
        if "musculo" in f"{topic_raw} {category_raw}".lower():
            delimiter += r"|\s*[/,]\s*(?=(?:OA|RA|Gout|Osteoporosis)\b)"
        parts = [p.strip() for p in re.split(delimiter, sub, flags=re.IGNORECASE) if p.strip()]
        if len(parts) > 1:
            primary_trk, primary_grp = None, None
            norm_subs = []
            for p in parts:
                t_i, g_i, s_i = _normalize_single(topic_raw, p, track_raw, category_raw, question_text)
                if primary_trk is None:
                    primary_trk, primary_grp = t_i, g_i
                if s_i not in norm_subs:
                    norm_subs.append(s_i)
            return primary_trk, primary_grp, ", ".join(norm_subs)
    return _normalize_single(topic_raw, subtopic_raw, track_raw, category_raw, question_text)
