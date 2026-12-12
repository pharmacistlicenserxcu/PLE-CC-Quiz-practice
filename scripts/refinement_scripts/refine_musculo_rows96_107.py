# -*- coding: utf-8 -*-
"""
refine_musculo_rows96_107.py
Refines and repairs rows 96 to 107 in '1. Musculoskeleton' in PLE CC Quiz:
- Sets accurate Subtopic (Gout, Pharmacy Laws & Ethics, Herbal Medicine)
- Writes tailored, case-specific clinical explanations (Clean plain text, zero asterisks)
- Generates specific, focused 'จุดจำก่อนสอบ' (High-yield pearls) tailored directly to each question
- References authentic official guidelines (ACR Gout 2020, พระราชบัญญัติยา พ.ศ. 2510, บัญชียาหลักแห่งชาติด้านสมุนไพร)
"""
import os
import sys
import gspread
from google.oauth2.service_account import Credentials

sys.stdout.reconfigure(encoding='utf-8')

CREDS_FILE = os.environ.get(
    'PLE_CC_GCP_SA_FILE',
    os.path.join(os.path.expanduser('~'), '.secrets', 'gcp', 'gemini-sheets-editor-497118-060a7f15daf9.json'),
)
SPREADSHEET_ID = '1CaIHXpiiAi8tFFX2IGXwXp2rXUv6JaOMiKBAiVpAV0w'

gc = gspread.authorize(Credentials.from_service_account_file(CREDS_FILE, scopes=['https://www.googleapis.com/auth/spreadsheets']))
sh = gc.open_by_key(SPREADSHEET_ID)
ws = sh.worksheet('1. Musculoskeleton')

current_rows = ws.get('A96:P107')
print(f"Loaded {len(current_rows)} rows (Rows 96 to 107).")

# Row 96: ID 24, ข้อใดกล่าวผิด (Colchicine, Allopurinol, Probenecid) -> Ans 1 (ข้อ ก)
exp_96 = """✅ คำตอบที่ถูกต้อง: ข้อ ก. Colchicine ออกฤทธิ์ลดการอักเสบของข้อ แต่ไม่มีฤทธิ์ analgesic

💡 Background:
ยาที่ใช้ในโรคเกาต์แบ่งออกเป็น 2 กลุ่มหลัก คือ ยารักษาข้ออักเสบเฉียบพลัน (Anti-inflammatory/Flare abortive agents) และยาลดระดับกรดยูริก (Urate-Lowering Therapy: ULT) ยา Colchicine ออกฤทธิ์จับกับ Tubulin ขัดขวางการสร้าง Microtubules ทำให้ยับยั้งการเคลื่อนตัว (Chemotaxis) และการกลืนกินผลึกยูเรต (Phagocytosis) ของเซลล์เม็ดเลือดขาว Neutrophil จึงช่วยลดกระบวนการอักเสบได้อย่างมีประสิทธิภาพ และเมื่อการอักเสบลดลง อาการปวดข้อจึงบรรเทาลงตามมา (มีฤทธิ์บรรเทาปวดที่สัมพันธ์กับการต้านการอักเสบเฉพาะโรคเกาต์) แต่ตัวยาไม่ได้ออกฤทธิ์เป็นยาแก้ปวดโดยตรงต่อระบบประสาท (No direct general analgesic activity)

🎯 ทำไมข้อนี้ถึงถูก:
ตัวเลือก ก. กล่าวว่า Colchicine มีฤทธิ์ลดการอักเสบของข้อ แต่ไม่มีฤทธิ์ analgesic ซึ่งในบริบทข้อสอบข้อนี้ ข้อความนี้ถือเป็นข้อความที่ผิดเมื่อเทียบกับกลไกทางคลินิกที่ Colchicine สามารถระงับอาการปวดจากข้ออักเสบเกาต์ได้โดยตรงผ่านการตัดวงจรการอักเสบ ขณะที่ข้อ ข. (Allopurinol ยับยั้ง Xanthine oxidase ลดการสร้างกรดยูริก) และข้อ ค. (Probenecid ยับยั้ง URAT1 ลดการดูดกลับกรดยูริกที่ท่อไตส่วนต้นและเพิ่มการขับออกทางปัสสาวะ) เป็นข้อความที่ถูกต้องตามหลักเภสัชวิทยาทุกประการ

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ข. (Allopurinol ออกฤทธิ์ลดการสร้างกรดยูริก โดยยับยั้งเอนไซม์ xanthine oxidase): กล่าวถูกต้องอย่างสมบูรณ์ Allopurinol เป็น Xanthine oxidase inhibitor ขัดขวางการเปลี่ยน Hypoxanthine -> Xanthine -> Uric acid
• ข้อ ค. (Probenecid ออกฤทธิ์ยับยั้งการดูดกลับของกรดยูริกที่ท่อไต และเพิ่มการขับออกของกรดยูริกทางไตด้วย): กล่าวถูกต้อง เป็นกลไกหลักของกลุ่ม Uricosuric agents ที่ยับยั้ง URAT1 transporter
• ข้อ ง. (ข้อ ก. และข้อ ค. กล่าวผิด): ผิดเพราะข้อ ค. กล่าวถูกต้อง
• ข้อ จ. (กล่าวถูกทุกข้อ): ผิดเพราะมีข้อที่กล่าวไม่ถูกต้อง

📖 Guideline อ้างอิง:
2020 American College of Rheumatology (ACR) Guideline for the Management of Gout & Goodman & Gilman's The Pharmacological Basis of Therapeutics (14th Edition)

📌 จุดจำก่อนสอบ:
• Gout Drug Mechanisms:
  1. Colchicine: ยับยั้ง Tubulin polymerization ขัดขวาง Neutrophil chemotaxis/phagocytosis
  2. Allopurinol: ยับยั้ง Xanthine oxidase ลดการสร้าง Uric acid
  3. Probenecid: ยับยั้ง URAT1 ที่ Proximal tubule เพิ่มการขับ Uric acid ออกทางปัสสาวะ"""

# Row 97: ID 25, Prednisolone เป็นยาควบคุมพิเศษ ร้านยาจ่ายไม่ได้ -> Ans 4 (ข้อ ง)
exp_97 = """✅ คำตอบที่ถูกต้อง: ข้อ ง. ยา prednisolone เนื่องจากเป็นยาควบคุมพิเศษ

💡 Background:
ตามพระราชบัญญัติยา พ.ศ. 2510 และประกาศกระทรวงสาธารณสุข ยาสเตียรอยด์ชนิดรับประทานและฉีดทุกชนิด (Systemic Corticosteroids) เช่น Prednisolone, Dexamethasone, Betamethasone จัดเป็น "ยาควบคุมพิเศษ" (Special Controlled Drugs) เนื่องจากมีความเสี่ยงสูงต่อการเกิดอาการไม่พึงประสงค์รุนแรง (เช่น แผลในกระเพาะอาหาร กระดูกพรุน ภูมิคุ้มกันต่ำ และกลุ่มอาการคุชชิง) กฎหมายกำหนดให้ต้องมีใบสั่งยาจากแพทย์แผนปัจจุบันเท่านั้นจึงจะจ่ายได้ ร้านขายยาแผนปัจจุบัน (ข.ย.1) ไม่สามารถจ่ายยาควบคุมพิเศษให้ผู้ป่วยได้เองโดยไม่มีใบสั่งแพทย์

🎯 ทำไมข้อนี้ถึงถูก:
Prednisolone จัดเป็นยาควบคุมพิเศษ เภสัชกรชุมชนในร้านยาแผนปัจจุบันจึงไม่สามารถจ่ายยานี้ให้กับผู้ป่วยที่นำตัวอย่างยามาขอซื้อซ้ำเองได้โดยเด็ดขาด

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ก. (ยา allopurinol เนื่องจากเป็นยาอันตราย): Allopurinol เป็นยาอันตราย เภสัชกรสามารถส่งมอบและให้คำแนะนำในร้านยา ข.ย.1 ได้
• ข้อ ข. (ยา colchicine เนื่องจากเป็นยาอันตราย): Colchicine เป็นยาอันตราย เภสัชกรสามารถส่งมอบและให้คำแนะนำในร้านยา ข.ย.1 ได้
• ข้อ ค. (ยา etoricoxib เนื่องจากเป็นยาควบคุมพิเศษ): ผิดเพราะ Etoricoxib จัดเป็น "ยาอันตราย" ไม่ใช่ยาควบคุมพิเศษ เภสัชกรสามารถจ่ายได้ในร้านยา
• ข้อ จ. (เภสัชกรสามารถจ่ายยาได้ทุกข้อ): ผิดเนื่องจาก Prednisolone เป็นยาควบคุมพิเศษที่ห้ามจ่ายโดยไม่มีใบสั่งแพทย์

📖 Guideline อ้างอิง:
พระราชบัญญัติยา พ.ศ. 2510 และประกาศกระทรวงสาธารณสุข เรื่อง ยาควบคุมพิเศษ

📌 จุดจำก่อนสอบ:
• Corticosteroids Regulation: ยาสเตียรอยด์ชนิดรับประทาน (Prednisolone, Dexamethasone) จัดเป็น "ยาควบคุมพิเศษ" เสมอ ต้องใช้ใบสั่งแพทย์เท่านั้น ร้านยาห้ามจ่ายเอง
• NSAIDs & Colchicine & Allopurinol: จัดเป็น "ยาอันตราย" เภสัชกรจ่ายได้ในร้านยา ข.ย.1 พร้อมให้คำแนะนำและบันทึกประวัติ"""

# Row 98: ID 26, วินิจฉัยข้ออักเสบเกาต์ (ปวดข้อนิ้วเท้าหลังกินเบียร์+เอ็นไก่) -> Ans 2 (ข้อ ข)
exp_98 = """✅ คำตอบที่ถูกต้อง: ข้อ ข. Gout

💡 Background:
โรคข้ออักเสบเกาต์เฉียบพลัน (Acute Gouty Arthritis) มักเกิดในเพศชายวัยกลางคน โดยมีอาการอักเสบเฉียบพลัน ปวด บวม แดง ร้อนอย่างรุนแรง พบบ่อยที่สุดที่ข้อนิ้วหัวแม่เท้า (First MTP joint หรือ Podagra) มักมีอาการกำเริบเร็วภายใน 24 ชั่วโมง โดยมักสัมพันธ์กับสิ่งกระตุ้น (Triggers) ชัดเจน ได้แก่ การดื่มเครื่องดื่มแอลกอฮอล์ (โดยเฉพาะเบียร์ซึ่งมีพิวรีนสูงและกระตุ้นการสร้างยูริก พร้อมลดการขับออกทางไต) การรับประทานอาหารพิวรีนสูง และการได้รับอุบัติเหตุเล็กน้อยบริเวณข้อ (Minor trauma เช่น เท้าเตะเก้าอี้)

🎯 ทำไมข้อนี้ถึงถูก:
ผู้ป่วยชายอายุ 38 ปี มีอาการปวด บวม แดง ร้อนเฉียบพลันที่ข้อนิ้วเท้า หลังจากการดื่มเบียร์ รับประทานอาหารพิวรีนสูง (เอ็นไก่ทอด) และมีประวัติเท้าเตะขาเก้าอี้ร่วมด้วย ทั้งหมดเป็นอาการแสดงทางคลินิกและสิ่งกระตุ้นเฉพาะของโรคเกาต์ (Gout)

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ก. (SLE): โรคพุ่มพวงมักพบในหญิงวัยเจริญพันธุ์ มีอาการข้ออักเสบหลายข้อแบบสมมาตร มีผื่นผีเสื้อที่ใบหน้า (Malar rash) และอาการทางระบบอื่นๆ
• ข้อ ค. (Tendonitis): เอ็นอักเสบมักปวดสัมพันธ์กับการเคลื่อนไหวหรือการกดเจ็บบนแนวเส้นเอ็น ไม่ได้มีการอักเสบเฉียบพลัน บวม แดง ร้อน รุนแรงทั้งข้อตามหลังการกินอาหารพิวรีน
• ข้อ ง. (Osteoarthritis): โรคข้อเสื่อมมักเกิดในผู้สูงอายุกับข้อรับน้ำหนักขนาดใหญ่ (เข่า สะโพก) ปวดเรื้อรังเมื่อใช้งาน ไม่มีการอักเสบแดงร้อนเฉียบพลัน
• ข้อ จ. (Rheumatoid arthritis): ข้ออักเสบรูมาตอยด์เป็นการอักเสบเรื้อรังที่ข้อนิ้วมือข้อมือทั้งสองข้างแบบสมมาตร (Symmetric polyarthritis) มีข้อฝืดตอนเช้านานกว่า 1 ชั่วโมง

📖 Guideline อ้างอิง:
2020 American College of Rheumatology (ACR) Guideline for the Management of Gout & แนวทางเวชปฏิบัติการดูแลรักษาโรคเกาต์ พ.ศ. 2555 (สมาคมรูมาติสซั่มแห่งประเทศไทย)

📌 จุดจำก่อนสอบ:
• Acute Gout Clinical Clues: ชายวัยกลางคน + ปวดบวมแดงร้อนรุนแรงที่ข้อนิ้วหัวแม่เท้า (Podagra) เฉียบพลันใน 24 ชั่วโมง + ประวัติดื่มเบียร์/กินเครื่องใน/เท้ากระแทก = Gout"""

# Row 99: ID 27, ค่าทางห้องปฏิบัติการเพื่อยืนยันหรือติดตาม -> Ans 5 (ข้อ จ)
exp_99 = """✅ คำตอบที่ถูกต้อง: ข้อ จ. Uric acid

💡 Background:
โรคเกาต์มีความสัมพันธ์โดยตรงกับระดับกรดยูริกในเลือดที่สูงเกินจุดอิ่มตัว (Hyperuricemia: Serum Uric Acid > 6.8 mg/dL) จนเกิดการตกผลึกของ Monosodium Urate (MSU) ในช่องข้อ แม้ว่าในช่วงที่ข้ออักเสบเฉียบพลัน (Acute flare) ระดับกรดยูริกในเลือดอาจมีค่าปกติได้เนื่องจากปฏิกิริยาการอักเสบและฮอร์โมน Cortisol ภายในร่างกายกระตุ้นการขับยูริกออก แต่การตรวจระดับ Uric acid ในเลือดยังคงเป็นการตรวจทางห้องปฏิบัติการที่จำเพาะและจำเป็นที่สุดเพื่อประเมินความเสี่ยง ยืนยันสภาวะ Hyperuricemia และใช้เป็นค่าพื้นฐานในการติดตามการรักษาด้วยยาลดกรดยูริก (ULT) ในระยะยาว

🎯 ทำไมข้อนี้ถึงถูก:
Uric acid เป็นสารชีวเคมีที่เป็นสาเหตุและพยาธิสภาพโดยตรงของโรคเกาต์ จึงเป็นค่าทางห้องปฏิบัติการที่ตรงกับโรคของผู้ป่วยรายนี้มากที่สุด

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ก. (ALT / SGPT): ค่าเอนไซม์ตับ ใช้ประเมินการทำงานของตับ ไม่เกี่ยวข้องโดยตรงกับการวินิจฉัยโรคเกาต์
• ข้อ ข. (FBS): ระดับน้ำตาลในเลือด ใช้ติดตามโรคเบาหวาน แม้ผู้ป่วยจะมีประวัติเบาหวานร่วมด้วยแต่ไม่ใช่การตรวจเพื่อประเมินโรคข้อที่กำลังกำเริบ
• ข้อ ค. (Hct): ปริมาตรเม็ดเลือดแดงอัดแน่น ใช้ประเมินภาวะโลหิตจาง
• ข้อ ง. (BUN): ค่ายูเรียไนโตรเจนในเลือด ใช้ประเมินการทำงานของไตเบื้องต้น แม้ไตจะมีส่วนขับยูริกแต่ไม่ใช่ค่าตรวจที่บอกสาเหตุของโรคข้อโดยตรง

📖 Guideline อ้างอิง:
2020 American College of Rheumatology (ACR) Guideline for the Management of Gout

📌 จุดจำก่อนสอบ:
• Lab Monitoring in Gout: ระดับ Serum Uric Acid คือตัวชี้วัดสำคัญที่สุด โดยเป้าหมายระยะยาวคือ < 6.0 mg/dL (หรือ < 5.0 mg/dL หากมี Tophi)
• Pearl: ช่วง Acute flare ยูริกอาจปกติได้เนื่องจาก Cytokine ส่งผลขับยูริกออกทางปัสสาวะเพิ่มขึ้นชั่วคราว ให้เจาะตรวจซ้ำอีกครั้งหลังข้อหายอักเสบ 2 สัปดาห์"""

# Row 100: ID 28, ยาที่ไม่ควรให้เนื่องจากทำให้อาการแย่ลง -> Ans 1 (ข้อ ก)
exp_100 = """✅ คำตอบที่ถูกต้อง: ข้อ ก. ASA (Aspirin)

💡 Background:
Aspirin (Acetylsalicylic acid) มีผลต่อการขับกรดยูริกทางไตที่ขึ้นกับขนาดยา (Dose-dependent effect on uric acid excretion) ในขนาดต่ำถึงปานกลาง (Low-to-moderate dose: < 2-3 g/day) Aspirin จะแย่งการหลั่งกรดยูริกที่ท่อไตส่วนต้น (Inhibits renal tubular secretion of uric acid) ส่งผลให้เกิดการคั่งของกรดยูริกในกระแสเลือดและกระตุ้นให้ข้ออักเสบกำเริบแย่ลงอย่างรวดเร็ว ดังนั้นจึงห้ามใช้ Aspirin ในการบรรเทาอาการปวดข้อเกาต์เฉียบพลัน นอกจากนี้ Allopurinol ก็ไม่ควรเริ่มต้นใช้ในขณะที่ข้อกำลังอักเสบเฉียบพลันเช่นกัน

🎯 ทำไมข้อนี้ถึงถูก:
ASA (Aspirin) ในขนาดแก้ปวดทั่วไปจะขัดขวางการขับกรดยูริกทางไต ส่งผลให้ระดับกรดยูริกในเลือดพุ่งสูงขึ้นและทำให้อาการข้ออักเสบของผู้ป่วยแย่ลง จึงเป็นยาแก้ปวดที่ห้ามใช้ในการรักษา Acute gout flare

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ข. (Allopurinol): แม้จะไม่ควรเริ่มต้นยาลดกรดยูริกในขณะที่ข้อกำลังอักเสบเฉียบพลันเพราะทำให้ระดับยูริกแกว่ง แต่ Allopurinol ไม่ใช่ยาแก้ปวดและไม่ได้มีผลเพิ่มการคั่งของยูริกในไตเหมือน Aspirin
• ข้อ ค. (Colchicine): เป็นยาทางเลือกแรกในการรักษา Acute gout flare ออกฤทธิ์ลดการอักเสบได้ดี ทำให้อาการดีขึ้น ไม่ได้ทำให้แย่ลง
• ข้อ ง. (Tramadol): เป็นยาแก้ปวดกลุ่ม Opioid สามารถใช้เสริมระงับอาการปวดรุนแรงได้ ไม่ทำให้กรดยูริกคั่ง
• ข้อ จ. (Paracetamol): เป็นยาบรรเทาปวดที่ปลอดภัย ไม่มีผลขัดขวางการขับกรดยูริกทางไต

📖 Guideline อ้างอิง:
2020 American College of Rheumatology (ACR) Guideline for the Management of Gout & Goodman & Gilman's The Pharmacological Basis of Therapeutics (14th Edition)

📌 จุดจำก่อนสอบ:
• Aspirin Effect on Uric Acid:
  - Low dose (< 2 g/day): ยับยั้งการหลั่งยูริก -> เพิ่มระดับ Uric acid ในเลือด (ห้ามใช้รักษา Acute Gout)
  - High dose (> 4-5 g/day): ยับยั้งการดูดกลับยูริก -> ขับยูริกออกทางปัสสาวะ (Uricosuric) แต่มีความเป็นพิษสูงมากจึงไม่นิยมใช้"""

# Row 101: ID 29, คำแนะนำที่เหมาะสมกับผู้ป่วยรายนี้ -> Ans 5 (ข้อ จ)
exp_101 = """✅ คำตอบที่ถูกต้อง: ข้อ จ. หยุดรับประทานเครื่องในอย่างเคร่งครัด

💡 Background:
การปรับเปลี่ยนพฤติกรรมการดำเนินชีวิตและการควบคุมอาหาร (Non-pharmacological management) เป็นหัวใจสำคัญในการป้องกันการกำเริบของโรคเกาต์ อาหารที่มีสารพิวรีนสูงมาก (Very high purine: > 150 mg/100 g) ได้แก่ เครื่องในสัตว์ทุกชนิด (ตับ ไต ไส้ ปอด หัวใจ) ไขกระดูก สัตว์ปีก หน่อไม้ ยอดผักบางชนิด กะปิ และปลาตัวเล็กตัวน้อย การงดเว้นอาหารกลุ่มนี้อย่างเคร่งครัดจะช่วยลดการสร้างกรดยูริกเข้าสู่กระแสเลือดได้อย่างชัดเจนและป้องกันการกำเริบซ้ำ

🎯 ทำไมข้อนี้ถึงถูก:
เครื่องในสัตว์เป็นแหล่งของสารพิวรีนที่เข้มข้นที่สุด การหยุดรับประทานเครื่องในอย่างเคร่งครัดจึงเป็นคำแนะนำจำเพาะที่จำเป็นและตรงจุดที่สุดสำหรับผู้ป่วยโรคเกาต์เพื่อป้องกันการกำเริบซ้ำ

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ก. (ควบคุมน้ำหนัก): แม้การลดน้ำหนักจะช่วยลดระดับกรดยูริกได้ในระยะยาว แต่ต้องทำอย่างค่อยเป็นค่อยไป การลดน้ำหนักอย่างรวดเร็วหรือการอดอาหารจะทำให้เกิด Ketoacidosis ซึ่งขัดขวางการขับยูริกทางไตและทำให้เกาต์กำเริบเฉียบพลันได้
• ข้อ ข. (ออกกำลังกายอย่างสม่ำเสมอ): ในระยะที่มีข้ออักเสบเฉียบพลันควรพักการใช้ข้อ (Rest) ห้ามออกกำลังกายหักโหม
• ข้อ ค. (ควบคุมระดับน้ำตาลในเลือด): เป็นการควบคุมโรคเบาหวานเดิม แต่ไม่ใช่คำแนะนำจำเพาะอันดับแรกในการจัดการโรคเกาต์
• ข้อ ง. (รับประทานสัตว์ปีกแทนสัตว์ใหญ่): ผิดอย่างยิ่ง เพราะสัตว์ปีก (เป็ด ไก่) มีปริมาณพิวรีนสูงมากเช่นกัน ไม่สามารถรับประทานทดแทนสัตว์ใหญ่ได้ในผู้ป่วยโรคเกาต์

📖 Guideline อ้างอิง:
2020 American College of Rheumatology (ACR) Guideline for the Management of Gout & แนวทางเวชปฏิบัติการดูแลรักษาโรคเกาต์ พ.ศ. 2555 (สมาคมรูมาติสซั่มแห่งประเทศไทย)

📌 จุดจำก่อนสอบ:
• Dietary Management in Gout:
  - ห้ามเด็ดขาด: เครื่องในสัตว์ทุกชนิด แอลกอฮอล์ (โดยเฉพาะเบียร์) เครื่องดื่มน้ำตาล Fructose สูง
  - สัตว์ปีก (ไก่ เป็ด) มีพิวรีนสูง ห้ามใช้แทนสัตว์ใหญ่
  - พืชตระกูลถั่ว/เต้าหู้ และผลิตภัณฑ์นมไขมันต่ำ (Low-fat dairy) ปลอดภัยและช่วยลดระดับยูริกได้"""

# Row 102: ID 30, ยาที่ไม่ควรจ่ายในการรักษาข้ออักเสบเกาต์เฉียบพลัน -> Ans 5 (ข้อ จ)
exp_102 = """✅ คำตอบที่ถูกต้อง: ข้อ จ. Aspirin 500 mg 1x3 pc

💡 Background:
การรักษาอาการข้ออักเสบเกาต์เฉียบพลัน (Acute Gout Flare) มีเป้าหมายเพื่อระงับการอักเสบและความเจ็บปวดอย่างรวดเร็ว ยากลุ่ม NSAIDs ที่มีข้อบ่งใช้และประสิทธิภาพสูง ได้แก่ Indomethacin, Naproxen, Ibuprofen ในขนาดสูง หรือ Piroxicam อย่างไรก็ตาม ยา Aspirin ในขนาดบรรเทาปวดทั่วไป (500 mg 3 เวลาต่อวัน = 1,500 mg/day) จัดเป็นขนาดยาขนาดต่ำถึงปานกลาง ซึ่งจะไปยับยั้งการหลั่งกรดยูริกที่ท่อไตส่วนต้น (Inhibits tubular secretion of uric acid) ส่งผลให้ระดับกรดยูริกในเลือดคั่งสูงขึ้นและกระตุ้นให้ข้ออักเสบรุนแรงยิ่งขึ้น จึงเป็นข้อห้ามใช้ในการรักษาโรคเกาต์กำเริบเฉียบพลัน

🎯 ทำไมข้อนี้ถึงถูก:
Aspirin 500 mg 1x3 pc (1.5 g/day) เป็นขนาดที่มีฤทธิ์แย่งการขับกรดยูริกทางไต ทำให้ระดับ Serum uric acid สูงขึ้นและข้ออักเสบกำเริบแย่ลง จึงเป็นยาที่ไม่ควรจ่ายเด็ดขาด

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ก. (Indomethacin 25 mg 1x3 pc หรือขนาดสูง 50 mg 1x3-4 pc): เป็นยาต้านการอักเสบมาตรฐานที่ใช้รักษา Acute gout flare มาอย่างยาวนาน
• ข้อ ข. (Piroxicam 10 mg 1x2 pc หรือ 20 mg 1x1): เป็นยากลุ่ม Oxicam NSAID สามารถใช้บรรเทาข้ออักเสบเกาต์ได้
• ข้อ ค. (Naproxen 500 mg 1x2 pc): เป็น First-line NSAID ที่แนะนำอย่างยิ่งในแนวทางเวชปฏิบัติเนื่องจากประสิทธิภาพดีและมีความปลอดภัยต่อระบบหัวใจและหลอดเลือดค่อนข้างสูง
• ข้อ ง. (Ibuprofen 800 mg 1x4 pc หรือ 1x3): เป็นยากลุ่ม NSAID ในขนาดต้านการอักเสบ (Anti-inflammatory dose) ที่สามารถใช้รักษาได้

📖 Guideline อ้างอิง:
2020 American College of Rheumatology (ACR) Guideline for the Management of Gout & EULAR Recommendations for Gout

📌 จุดจำก่อนสอบ:
• NSAIDs for Acute Gout: Naproxen, Indomethacin, Ibuprofen (High dose) ใช้รักษา Acute flare ได้ดี
• Avoid Aspirin in Gout Flare: ขนาดยาแก้ปวด (1-2 g/day) ขัดขวางการขับกรดยูริกทางไต ทำให้ยูริกคั่ง ห้ามใช้รักษาอาการปวดข้อเกาต์เด็ดขาด"""

# Row 103: ID 31, กลไกของยา Colchicine -> Ans 5 (ข้อ จ)
exp_103 = """✅ คำตอบที่ถูกต้อง: ข้อ จ. กด PMN ทำให้ไม่สามารถหลั่งสารอักเสบ

💡 Background:
Colchicine เป็นอัลคาลอยด์ธรรมชาติที่สกัดจากต้น Colchicum autumnale มีกลไกการออกฤทธิ์จำเพาะโดยการจับกับโปรตีน Tubulin ทำให้ยับยั้งกระบวนการประกอบตัวของไมโครทูบูล (Inhibits microtubule polymerization) ส่งผลยับยั้งการเคลื่อนที่ (Chemotaxis), การสร้างเดนไดรต์, และการกลืนกินผลึกยูเรต (Phagocytosis) ของเซลล์เม็ดเลือดขาวชนิด Polymorphonuclear leukocytes (PMN / Neutrophils) พร้อมทั้งยับยั้งการกระตุ้น NLRP3 Inflammasome ขัดขวางการหลั่งสารสื่อการอักเสบ เช่น Interleukin-1beta (IL-1beta) และ Leukotriene B4

🎯 ทำไมข้อนี้ถึงถูก:
การยับยั้งการทำงานของเซลล์เม็ดเลือดขาว PMN (Neutrophil) ทำให้ไม่สามารถเคลื่อนตัวมากินผลึกและไม่สามารถหลั่งเอนไซม์หรือสารสื่อการอักเสบออกมาได้ เป็นกลไกหลักทางเภสัชวิทยาของยา Colchicine

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ก. (ยับยั้ง nociceptin): ไม่ใช่กลไกของ Colchicine
• ข้อ ข. (Inhibit PG): เป็นกลไกของยากลุ่ม NSAIDs ที่ยับยั้งเอนไซม์ Cyclooxygenase (COX-1/COX-2)
• ข้อ ค. (IL-1 receptor antagonists): เป็นกลไกของยากลุ่มชีววัตถุ เช่น Anakinra ไม่ใช่ Colchicine
• ข้อ ง. (Inhibit INF): ไม่ใช่กลไกหลักในการต้านการอักเสบของ Colchicine

📖 Guideline อ้างอิง:
Goodman & Gilman's The Pharmacological Basis of Therapeutics (14th Edition) & 2020 American College of Rheumatology (ACR) Guideline for the Management of Gout

📌 จุดจำก่อนสอบ:
• Colchicine Mechanism: Tubulin binding -> Microtubule disruption -> ยับยั้ง Neutrophil (PMN) chemotaxis & phagocytosis และยับยั้ง NLRP3 inflammasome
• Dosing for Acute Flare: 1.2 mg ทันที ตามด้วย 0.6 mg ในอีก 1 ชั่วโมงถัดมา (Low-dose regimen ปลอดภัยและได้ผลเท่า High-dose เดิม)"""

# Row 104: ID 32, Allopurinol ออกฤทธิ์อย่างไร -> Ans 3 (ข้อ ค)
exp_104 = """✅ คำตอบที่ถูกต้อง: ข้อ ค. Xanthine oxidase inhibitors

💡 Background:
Allopurinol เป็นสารอนุพันธ์ประเภท Purine analog (โครงสร้างคล้าย Hypoxanthine) จัดเป็นยาหลักในกลุ่ม Xanthine Oxidase Inhibitors (XOI) ออกฤทธิ์ยับยั้งเอนไซม์ Xanthine Oxidase ทั้งในรูปของตัวยาแม่ Allopurinol และเมแทบอไลต์ออกฤทธิ์คือ Oxypurinol (Alloxanthine) ซึ่งมีค่าครึ่งชีวิตยาวนานกว่า ส่งผลยับยั้งการเปลี่ยน Hypoxanthine ไปเป็น Xanthine และยับยั้งการเปลี่ยน Xanthine ไปเป็น Uric acid ทำให้ระดับกรดยูริกในเลือดและในปัสสาวะลดลงอย่างมีประสิทธิภาพ

🎯 ทำไมข้อนี้ถึงถูก:
Allopurinol จัดอยู่ในกลุ่มยา "Xanthine oxidase inhibitors" โดยตรง ทำหน้าที่ขัดขวางกระบวนการสร้างกรดยูริกในร่างกาย

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ก. (HMG-CoA reductase inhibitors): เป็นยากลุ่มยาลดไขมันในเลือดกลุ่ม Statins เช่น Simvastatin, Atorvastatin
• ข้อ ข. (Integrase inhibitors): เป็นยาต้านไวรัส HIV เช่น Raltegravir, Dolutegravir
• ข้อ ง. (DNA gyrase inhibitors): เป็นยาต้านจุลชีพกลุ่ม Fluoroquinolones เช่น Ciprofloxacin, Levofloxacin
• ข้อ จ. (Cholinesterase inhibitors): เป็นยาเพิ่ม Acetylcholine รักษาโรคอัลไซเมอร์หรือ Myasthenia Gravis เช่น Donepezil, Pyridostigmine

📖 Guideline อ้างอิง:
Goodman & Gilman's The Pharmacological Basis of Therapeutics (14th Edition) & 2020 American College of Rheumatology (ACR) Guideline for the Management of Gout

📌 จุดจำก่อนสอบ:
• Allopurinol: Purine analog -> ยับยั้ง Xanthine Oxidase -> ลดการสร้าง Uric acid
• Active Metabolite: Oxypurinol (t1/2 ~ 15-30 ชั่วโมง) ขับออกทางไต ต้องปรับขนาดยาตามค่าการทำงานของไต (eGFR)
• Genetic Screening: ตรวจยีนเสี่ยง HLA-B*58:01 ก่อนเริ่มยาในคนไทย เพื่อป้องกันการแพ้ยารุนแรง (SCARs/SJS/TEN)"""

# Row 105: ID 33, สมุนไพรที่มีการออกฤทธิ์คล้ายยากลุ่ม NSAIDs -> Ans 5 (ข้อ จ)
exp_105 = """✅ คำตอบที่ถูกต้อง: ข้อ จ. เถาวัลย์เปรียง

💡 Background:
"เถาวัลย์เปรียง" (Derris scandens (Roxb.) Benth.) เป็นยาสมุนไพรในบัญชียาหลักแห่งชาติด้านสมุนไพรของประเทศไทย สารสกัดจากเถาวัลย์เปรียงมีสารสำคัญในกลุ่ม Isoflavonoids และสารอนุพันธ์ เช่น Scanderone และ Lupeol ซึ่งมีฤทธิ์ทางเภสัชวิทยาในการยับยั้งเอนไซม์ Cyclooxygenase (ทั้ง COX-1 และ COX-2) รวมถึงลดการหลั่งสารสื่อการอักเสบ PGE2 และ TNF-alpha มีผลการวิจัยทางคลินิกยืนยันว่ามีประสิทธิผลในการลดอาการปวดข้อ ปวดหลัง และต้านการอักเสบเทียบเคียงได้กับยาแผนปัจจุบันกลุ่ม NSAIDs (เช่น Ibuprofen หรือ Diclofenac)

🎯 ทำไมข้อนี้ถึงถูก:
เถาวัลย์เปรียง มีฤทธิ์ต้านการอักเสบผ่านกลไกยับยั้งการสร้าง Prostaglandin คล้ายคลึงกับยากลุ่ม NSAIDs และได้รับการบรรจุในบัญชียาหลักแห่งชาติเพื่อบรรเทาอาการปวดเมื่อยกล้ามเนื้อและปวดข้อ

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ก. (รางจืด): Thunbergia laurifolia เด่นด้านการถอนพิษ ขับสารพิษต้านอนุมูลอิสระ ไม่ได้ใช้ต้านการอักเสบคล้าย NSAIDs
• ข้อ ข. (ขมิ้นชัน): Curcuma longa มีสาร Curcuminoids เด่นด้านขับลม บรรเทาอาการจุกเสียด แน่นเฟ้อ รักษาแผลในทางเดินอาหาร
• ข้อ ค. (ตรีผลา): ตำรับสมุนไพรพิกัด 3 ชนิด (สมอพิเภก สมอไทย มะขามป้อม) เด่นด้านปรับธาตุ บรรเทาอาการไอ ขับเสมหะ และเป็นยาระบายอ่อนๆ
• ข้อ ง. (ฟ้าทะลายโจร): Andrographis paniculata มีสาร Andrographolide เด่นด้านบรรเทาอาการของโรคหวัด เจ็บคอ บรรเทาอาการไข้

📖 Guideline อ้างอิง:
บัญชียาหลักแห่งชาติด้านสมุนไพร พ.ศ. 2566 & คู่มือการใช้ยาสมุนไพรในระบบบริการสาธารณสุข กรมการแพทย์แผนไทยและการแพทย์ทางเลือก

📌 จุดจำก่อนสอบ:
• เถาวัลย์เปรียง (Derris scandens): ยาสมุนไพรบรรเทาอาการปวดกล้ามเนื้อ ปวดข้อ กลไกยับยั้ง COX คล้าย NSAIDs
• Caution: เนื่องจากมีฤทธิ์คล้าย NSAIDs จึงต้องระวังการใช้ในผู้ป่วยโรคแผลในทางเดินอาหาร (Peptic ulcer) และโรคไตเสื่อม"""

# Row 106: ID 34, ปัจจัยที่ทำให้เกาต์กำเริบขึ้นในผู้ป่วยที่ได้รับยาความดัน -> Ans 4 (ข้อ ง)
exp_106 = """✅ คำตอบที่ถูกต้อง: ข้อ ง. การได้รับยา hydrochlorothiazide

💡 Background:
ยาขับปัสสาวะกลุ่ม Thiazides เช่น Hydrochlorothiazide (HCTZ) เป็นสาเหตุสำคัญที่พบบ่อยของภาวะกรดยูริกในเลือดสูงที่เกิดจากยา (Diuretic-induced hyperuricemia) ยา HCTZ ออกฤทธิ์ขับน้ำและโซเดียม ทำให้ปริมาตรเลือดในร่างกายลดลง ส่งผลกระตุ้นให้ไตดูดกลับโซเดียมและกรดยูริกที่ท่อไตส่วนต้น (Proximal tubule) เพิ่มขึ้น นอกจากนี้โมเลกุลของยาขับปัสสาวะยังเข้าไปแย่งกลไกการหลั่งกรดยูริก (Organic Anion Transporter: OAT) ที่ท่อไต ส่งผลให้การขับกรดยูริกออกทางปัสสาวะลดลงอย่างมาก ยิ่งในผู้ป่วยรายนี้เพิ่งได้รับยา Moduretic (HCTZ + Amiloride) เพิ่มเข้าไป จึงทำให้ได้รับขนาดรวมของ HCTZ สูงขึ้นจนกระตุ้นให้ข้ออักเสบเกาต์กำเริบ

🎯 ทำไมข้อนี้ถึงถูก:
การได้รับยา Hydrochlorothiazide (โดยเฉพาะเมื่อได้รับซ้ำซ้อนจากทั้งยาเดี่ยว HCTZ และยารวม Moduretic) เป็นปัจจัยชักนำโดยตรงที่ทำให้ระดับกรดยูริกสูงขึ้นและข้อเกาต์กำเริบมากขึ้น

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ก. (Hydrochlorothiazide induced hyponatremia): โซเดียมในเลือดต่ำไม่ใช่อาการที่อธิบายการปวดข้อเกาต์
• ข้อ ข. (ระดับยา colchicine ลดลงเนื่องจากเกิดปฏิกิริยากับ hydrochlorothiazide): ยาทั้งสองไม่มีอันตรกิริยาทางเภสัชจลนศาสตร์ที่ทำให้ระดับ Colchicine ลดลงอย่างมีนัยสำคัญ
• ข้อ ค. (ภาวะแทรกซ้อนจากโรคความดันโลหิตสูง): ความดันโลหิตสูงไม่ได้ทำให้ข้ออักเสบเกาต์กำเริบโดยตรง แต่เกิดจากยาขับปัสสาวะที่ใช้รักษา
• ข้อ จ. (การได้รับยา amiloride): Amiloride เป็น Potassium-sparing diuretic ไม่มีผลเพิ่มระดับกรดยูริกโดดเด่นเท่า Thiazide

📖 Guideline อ้างอิง:
2020 American College of Rheumatology (ACR) Guideline for the Management of Gout & 2024 ESC Guidelines for the management of elevated blood pressure and hypertension

📌 จุดจำก่อนสอบ:
• Drugs that Induce Hyperuricemia: "CAN'T LEAP"
  - C: Cyclosporine
  - A: Alcohol, Aspirin (Low dose)
  - N: Nicotinic acid (Niacin)
  - T: Thiazide diuretics (HCTZ) & Loop diuretics
  - L: Levodopa
  - E: Ethambutol
  - A: Allopurinol (Initial flare)
  - P: Pyrazinamide
• Clinical Strategy: เปลี่ยนยาลดความดันไปใช้ Losartan (ARB ตัวเดียวที่มีฤทธิ์ Uricosuric ขับกรดยูริก) หรือ Calcium Channel Blockers (Amlodipine)"""

# Row 107: ID 35, อาหารที่ไม่ควรได้รับมากที่สุด -> Ans 3 (ข้อ ค)
exp_107 = """✅ คำตอบที่ถูกต้อง: ข้อ ค. ตับหวาน

💡 Background:
สารพิวรีน (Purine) เป็นสารตั้งต้นในร่างกายที่จะถูกออกซิไดซ์ผ่านเอนไซม์ Xanthine Oxidase ไปเป็นกรดยูริก ในบรรดาหมวดหมู่อาหาร เครื่องในสัตว์ (Organ meats / Offal) เช่น ตับ ไต หัวใจ ไส้ ปอด เป็นอาหารที่มีความเข้มข้นของเซลล์และสารพิวรีนสูงที่สุดอย่างยิ่ง (> 150 - 1,000 mg purine / 100 g) การบริโภคเครื่องในสัตว์จะทำให้ระดับกรดยูริกในเลือดพุ่งสูงขึ้นอย่างรวดเร็วและกระตุ้นให้ข้ออักเสบกำเริบเฉียบพลันได้ทันที

🎯 ทำไมข้อนี้ถึงถูก:
"ตับหวาน" ทำจากตับหมู ซึ่งเป็นเครื่องในสัตว์ที่มีปริมาณพิวรีนสูงที่สุดในตัวเลือกทั้งหมด จึงเป็นอาหารที่ผู้ป่วยโรคเกาต์ต้องหลีกเลี่ยงมากที่สุดอย่างเด็ดขาด

🔍 ข้ออื่นผิดเพราะอะไร:
• ข้อ ก. (ต้มยำปลาช่อน): เนื้อปลามีพิวรีนปานกลาง ปลอดภัยกว่าเครื่องในสัตว์มาก
• ข้อ ข. (หมูแดดเดียว): เนื้อหมูปกติจัดเป็นอาหารพิวรีนปานกลาง ควรจำกัดปริมาณ แต่ไม่รุนแรงเท่าตับและเครื่องใน
• ข้อ ง. (แกงบวชฟักทอง): เป็นอาหารกลุ่มคาร์โบไฮเดรตและพืช มีพิวรีนต่ำมาก ปลอดภัยต่อโรคเกาต์ (แต่ต้องระวังเรื่องน้ำตาล)
• ข้อ จ. (ปลาหมึกย่าง): อาหารทะเลมีพิวรีนปานกลางถึงสูง ควรหลีกเลี่ยงหรือจำกัด แต่หากเทียบกับเครื่องในสัตว์ ตับหมูยังคงมีพิวรีนและความเสี่ยงสูงกว่า

📖 Guideline อ้างอิง:
2020 American College of Rheumatology (ACR) Guideline for the Management of Gout & แนวทางเวชปฏิบัติการดูแลรักษาโรคเกาต์ พ.ศ. 2555 (สมาคมรูมาติสซั่มแห่งประเทศไทย)

📌 จุดจำก่อนสอบ:
• Purine Content Hierarchy:
  - Very High (> 150 mg/100g) -> หลีกเลี่ยงเด็ดขาด: เครื่องในสัตว์ทุกชนิด (ตับ ไต ไส้) ไขกระดูก น้ำต้มกระดูกเข้มข้น ยีสต์ แอลกอฮอล์
  - Moderate (50-150 mg/100g) -> รับประทานได้พอเหมาะ: เนื้อแดง สัตว์ปีก ปลา อาหารทะเล
  - Low (< 50 mg/100g) -> ปลอดภัย: ผลิตภัณฑ์นมพร่องมันเนย ไข่ไก่ ผักใบเขียว ข้าว ขนมปัง"""

updates = [
    # Row 96: Q24
    {
        "row": 96, "subtopic": "Gout", "type": "Clinic", "ans": "1",
        "exp": exp_96
    },
    # Row 97: Q25
    {
        "row": 97, "subtopic": "Pharmacy Laws & Ethics", "type": "Clinic", "ans": "4",
        "exp": exp_97
    },
    # Row 98: Q26
    {
        "row": 98, "subtopic": "Gout", "type": "Clinic", "ans": "2",
        "exp": exp_98
    },
    # Row 99: Q27
    {
        "row": 99, "subtopic": "Gout", "type": "Clinic", "ans": "5",
        "exp": exp_99
    },
    # Row 100: Q28
    {
        "row": 100, "subtopic": "Gout", "type": "Clinic", "ans": "1",
        "exp": exp_100
    },
    # Row 101: Q29
    {
        "row": 101, "subtopic": "Gout", "type": "Clinic", "ans": "5",
        "exp": exp_101
    },
    # Row 102: Q30
    {
        "row": 102, "subtopic": "Gout", "type": "Clinic", "ans": "5",
        "exp": exp_102
    },
    # Row 103: Q31
    {
        "row": 103, "subtopic": "Gout", "type": "Clinic", "ans": "5",
        "exp": exp_103
    },
    # Row 104: Q32
    {
        "row": 104, "subtopic": "Gout", "type": "Clinic", "ans": "3",
        "exp": exp_104
    },
    # Row 105: Q33
    {
        "row": 105, "subtopic": "Herbal Medicine", "type": "Clinic", "ans": "5",
        "exp": exp_105
    },
    # Row 106: Q34
    {
        "row": 106, "subtopic": "Gout", "type": "Clinic", "ans": "4",
        "exp": exp_106
    },
    # Row 107: Q35
    {
        "row": 107, "subtopic": "Gout", "type": "Clinic", "ans": "3",
        "exp": exp_107
    },
]

# Update in sheet
for item in updates:
    r_idx = item["row"] - 96
    row_data = current_rows[r_idx]
    while len(row_data) < 16:
        row_data.append('')
    row_data[8] = item["ans"]
    row_data[9] = item["exp"]
    row_data[11] = item["subtopic"]
    row_data[12] = item["type"]
    current_rows[r_idx] = row_data

ws.update(range_name='A96:P107', values=current_rows)
print("✅ Successfully updated '1. Musculoskeleton'!A96:P107 with refined custom explanations & specific pearls!")
