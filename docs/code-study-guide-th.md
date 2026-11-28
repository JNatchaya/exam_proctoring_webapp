## 1. ระบบนี้ทำอะไร

โครงการนี้เป็นเว็บสำหรับจัดสอบออนไลน์และช่วยอาจารย์ตรวจสอบเหตุการณ์ระหว่างสอบ ผู้ใช้หลักมีสองบทบาท คืออาจารย์และนักศึกษา

### อาจารย์

อาจารย์สมัครหรือเข้าสู่ระบบ จัดการบัญชีและรายวิชา สร้างข้อสอบ กำหนดคำถาม ตัวเลือก คะแนน เวลา และช่วงเวลาที่อนุญาตให้เข้าสอบ จากนั้นส่งรหัสสอบหรือ QR Code ให้นักศึกษา

หลังสอบ อาจารย์ดูรายชื่อผู้เข้าสอบ คะแนน สถานะการส่ง และประวัติการสอบได้ หากต้องการตรวจเพิ่มเติม ก็เปิดรายละเอียด attempt ดูกราฟ สัญญาณจากกล้อง และคลิปที่ระบบเก็บไว้ประกอบการพิจารณา

### นักศึกษา

นักศึกษาเข้าสู่ระบบ ดูหน้าหลักหรือประวัติ กรอกรหัสเพื่อเข้าร่วม แล้วทำข้อสอบตามเวลาที่กำหนด ระบบบันทึกคำตอบระหว่างสอบและคำนวณคะแนนเมื่อส่งข้อสอบ

ระหว่างสอบ นักศึกษาอนุญาตให้ใช้กล้อง/แชร์หน้าจอเพื่อส่งคลิปเป็นช่วง ๆ ให้ระบบวิเคราะห์ช่วยคัดกรอง คลิปและสัญญาณที่พบอาจถูกเก็บไว้ให้อาจารย์ตรวจภายหลัง

### ภาพรวมการทำงาน

หน้าเว็บส่งคำขอผ่าน API ไปยัง backend ซึ่งตรวจข้อมูลและเงื่อนไขก่อนอ่านหรือบันทึกข้อมูลใน MongoDB คลิปขนาดใหญ่จัดเก็บผ่าน GridFS และประมวลผลเบื้องหลัง

ระบบคุมสอบใช้โมเดลภาพและตัวตรวจจับเพื่อหาสัญญาณที่ควรตรวจต่อ ผลเหล่านี้เป็นข้อมูลช่วยตรวจ ไม่ใช่คำตัดสินว่ามีการทุจริต เมื่อส่งข้อสอบ backend คำนวณคะแนนและเชื่อมผลเข้ากับข้อมูลการสอบเพื่อให้อาจารย์ดูบริบทได้

## 2. โค้ดแบ่งเป็นส่วนไหนบ้าง

มองระบบเป็นชั้น ๆ: **หน้าเว็บ → API → งานหลังบ้าน → ฐานข้อมูล/ไฟล์และโมเดล** แต่ละส่วนมีหน้าที่ต่างกันและส่งข้อมูลต่อกัน

### แผนที่โครงการ

| ส่วน | หน้าที่ | จุดเริ่มอ่าน |
|---|---|---|
| Frontend (หน้าบ้าน)    | แสดงหน้าเว็บและรับการกด/กรอกข้อมูล | [frontend/](../frontend/) |
| ExamFlow              | หน้าบัญชี หน้านักศึกษา หน้าครู และห้องสอบ | [ExamFlowApp.jsx](../frontend/src/examflow/ExamFlowApp.jsx) |
| API ฝั่งหน้าเว็บ          | ส่งคำขอไป backend และแยกตามงาน | [api/](../frontend/src/examflow/api/) |
| Backend API           | รับคำขอ เชื่อม routes โหลดโมเดล และจัดการงานวิเคราะห์ | [main.py](../backend/app/main.py), [examflow_api.py](../backend/app/examflow_api.py) |
| Routes ตามงาน         | จัดการบัญชี รายวิชา ข้อสอบ attempt และผลสอบ | [examflow_routes/](../backend/app/examflow_routes/) |
| MongoDB และ GridFS    | เก็บเอกสารข้อมูลและไฟล์ขนาดใหญ่ | [database.py](../backend/app/database.py) |
| วิเคราะห์ภาพ/คลิป        | เลือกเฟรม ประเมินภาพ และสรุปสัญญาณ | [clip_analysis.py](../backend/app/clip_analysis.py), [extractor.py](../backend/app/extractor.py) |
| โมเดลและ assets       | น้ำหนักโมเดลและไฟล์สำหรับตรวจใบหน้า/มือ/วัตถุ | [model/](../model/) |

### ฝั่งหน้าเว็บ

จุดรวมของแอปสอบคือ [ExamFlowApp.jsx](../frontend/src/examflow/ExamFlowApp.jsx) ซึ่งจัดการสถานะและเลือกหน้าตามบทบาท หน้าต่าง ๆ แยกเป็นกลุ่ม:

- `student/` มีหน้าหลัก ประวัติ หน้าเข้าร่วม และห้องทำข้อสอบ
- `teacher/` มีหน้ารายวิชา จัดการ/สร้างข้อสอบ หน้าผล รายละเอียด attempt และกราฟ
- `components/` มีชิ้นส่วนที่ใช้ซ้ำ เช่น QR Code รูปคำถาม และตัวเลือก
- `api/` มีตัวเรียก API แยกเป็น `auth.js`, `student.js`, `teacher.js`, `attempt.js`; `client.js` เป็นตัวส่ง request กลาง
- `constants/` เก็บค่าคงที่ที่ใช้ร่วมกัน ส่วน `.css` กำหนดธีมและหน้าตา

มีหน้าอีกชุดสำหรับทดลองกล้องและเก็บภาพตัวอย่างที่ [App.jsx](../frontend/src/App.jsx) และ [WebcamCapture.jsx](../frontend/src/WebcamCapture.jsx) ซึ่งแยกจากหน้าห้องสอบใน `examflow/student/`

### ฝั่งหลังบ้าน

[main.py](../backend/app/main.py) สร้าง FastAPI โหลดโมเดลภาพ และเชื่อม router ต่าง ๆ ส่วน [examflow_api.py](../backend/app/examflow_api.py) รวม routes ของระบบสอบไว้ใต้ `/api`

routes แยกตามงานเพื่อให้ตามโค้ดง่าย:

- [accounts.py](../backend/app/examflow_routes/accounts.py) ดูแลสมัคร/เข้าสู่ระบบ ออกจากระบบ และข้อมูลผู้ใช้
- [teacher.py](../backend/app/examflow_routes/teacher.py) ดูแลรายวิชา ข้อสอบ และเวลาเปิดรับสอบ
- [attempts.py](../backend/app/examflow_routes/attempts.py) ดูแลเข้าร่วม เริ่มสอบ บันทึกคำตอบ ส่งข้อสอบ และรับคลิป/เหตุการณ์
- [results.py](../backend/app/examflow_routes/results.py) อ่านประวัติและคะแนน ส่งคลิปให้หน้าอาจารย์ และบันทึกสถานะการตรวจ
- [common.py](../backend/app/examflow_routes/common.py) รวมฟังก์ชันร่วม เช่น ตรวจผู้ใช้ ตรวจเวลา คำนวณคะแนน และประมวลผลคลิป

## 3. คำศัพท์ที่เจอบ่อย

ไม่จำเป็นต้องจำทั้งหมด ใช้ตารางนี้เปิดดูเมื่อติดคำระหว่างอ่านโค้ด

### พื้นฐานหน้าเว็บและการเขียนโปรแกรม

| คำ | ความหมาย | ตัวอย่างในระบบ |
|---|---|---|
| function (ฟังก์ชัน)      | ชุดคำสั่งที่ตั้งชื่อไว้เพื่อเรียกทำงาน | `predict_image` รับภาพไปทำนาย |
| variable (ตัวแปร)      | ชื่อที่ใช้เก็บข้อมูลหรือผลลัพธ์ | รหัสสอบหรือคำตอบที่กรอก |
| React component       | ส่วนหนึ่งของหน้าเว็บที่เขียนเป็นโค้ด | [StudentJoinView.jsx](../frontend/src/examflow/student/StudentJoinView.jsx) |
| state                 | ข้อมูลที่ component เก็บไว้และเปลี่ยนได้ เมื่อเปลี่ยน React อาจแสดงหน้าใหม่ | คำตอบที่กำลังเลือก |
| props                 | ข้อมูลหรือฟังก์ชันที่ component แม่ส่งให้ component ลูก | ส่งข้อมูลข้อสอบให้ส่วนแสดงคำถาม |
| `useEffect`           | Hook ให้ React ทำงานเมื่อเปิดหน้าหรือค่าที่ติดตามเปลี่ยน | โหลดข้อมูลเมื่อเปิดหน้า |
| `useRef`              | เก็บค่าอ้างอิงโดยไม่ทำให้หน้าวาดใหม่เมื่อค่าเปลี่ยน | อ้างอิงองค์ประกอบวิดีโอ |
| `async` / `await`     | ใช้เขียนงานที่ต้องรอผลจากอีกขั้นตอน | รอ backend ตอบ request |
| import / export       | นำโค้ดจากไฟล์อื่นมาใช้ / เปิดโค้ดให้ไฟล์อื่นนำไปใช้ | API แยกตามไฟล์ใน `api/` |
| `.jsx` / `.py` / `.css` | ไฟล์ React / Python / รูปแบบหน้าตาเว็บ | พบใน `frontend/` และ `backend/` |

### การสื่อสารระหว่างเว็บกับ backend

| คำ | ความหมาย | ตัวอย่างในระบบ |
|---|---|---|
| API                   | ช่องทางให้หน้าเว็บขอหรือส่งข้อมูลกับ backend | ฟังก์ชันใน [client.js](../frontend/src/examflow/api/client.js) |
| endpoint              | ที่อยู่สำหรับเรียกงานเฉพาะของ API | `/api/join` ใช้เข้าร่วมสอบ |
| request / response    | คำขอที่ส่งไป / ข้อมูลตอบกลับ | ส่งคำตอบแล้วรับผลจาก backend |
| JSON                  | รูปแบบข้อมูลที่จัดเป็นคู่ชื่อกับค่า | `{"name":"A"}` |
| route                 | โค้ด backend ที่รับผิดชอบ endpoint หรือกลุ่ม endpoint | routes ใน [examflow_routes/](../backend/app/examflow_routes/) |
| session               | ข้อมูลที่ backend ใช้ระบุการเข้าสู่ระบบและอายุใช้งาน | session ที่จัดการโดย `accounts.py` |
| validation            | การตรวจว่าข้อมูลและเงื่อนไขถูกต้องก่อนยอมรับ | ตรวจช่วงเวลาสอบหรือรูปแบบคำตอบ |

### ข้อสอบ ข้อมูล และการวิเคราะห์ภาพ

| คำ | ความหมาย | ตัวอย่างในระบบ |
|---|---|---|
| collection / document         | กลุ่มข้อมูล / ข้อมูลหนึ่งรายการใน MongoDB | `exam_attempts` เก็บข้อมูลการเข้าสอบ |
| GridFS                        | วิธีเก็บไฟล์ขนาดใหญ่โดยแบ่งจัดการผ่าน MongoDB | ใช้จัดเก็บคลิปวิดีโอ |
| attempt                       | การเข้าสอบหนึ่งครั้งของนักศึกษาหนึ่งคน | มีคำตอบ เวลา คะแนน และเหตุการณ์ |
| frame                         | ภาพนิ่งหนึ่งภาพที่อ่านออกมาจากคลิปวิดีโอ | เฟรมที่เลือกไปวิเคราะห์ |
| inference                     | การใช้โมเดลที่มีน้ำหนักพร้อมแล้วประเมินข้อมูลใหม่ | ทำนายภาพจากกล้อง |
| score / threshold             | คะแนนที่โมเดลคำนวณ / เกณฑ์ที่ใช้เปรียบเทียบคะแนน | คะแนน `risk_flag` เทียบ threshold |
| observation                   | สิ่งที่เครื่องมือตรวจพบจากภาพ | พบโทรศัพท์หรือไม่พบใบหน้า |
| label / dataset               | ป้ายกำกับตัวอย่าง / ชุดข้อมูลตัวอย่าง | `normal`, `suspicious`, `cheating` |
| false positive                | ระบบแจ้งสัญญาณทั้งที่เหตุการณ์นั้นไม่ได้เกิดจริง | ต้องให้อาจารย์ตรวจสอบบริบท |
| background task               | งานที่ทำต่อเบื้องหลังหลังรับคำขอแล้ว | วิเคราะห์คลิปหลังรับคลิปเสร็จ |

## 4. ภาพจากกล้องถูกวิเคราะห์อย่างไร

การวิเคราะห์คลิปเกิดเป็นลำดับดังนี้:

1. **รับคลิป:** ระหว่างสอบ [StudentExamRoom.jsx](../frontend/src/examflow/student/StudentExamRoom.jsx) ส่งคลิปจากกล้อง/หน้าจอเป็นช่วงสั้น ๆ ไป backend
2. **ส่งประมวลผลเบื้องหลัง:** [attempts.py](../backend/app/examflow_routes/attempts.py) รับคลิปและจัดคิววิเคราะห์ เพื่อไม่ให้การรับคลิปต้องรอจนวิเคราะห์เสร็จ
3. **เลือกเฟรม:** `analyze_video` ใน [clip_analysis.py](../backend/app/clip_analysis.py) อ่านวิดีโอและเลือกประมาณหนึ่งภาพต่อวินาที สูงสุด 20 เฟรม
4. **ประเมินภาพ:** `predict_image` ใน [main.py](../backend/app/main.py) แปลงภาพเป็นรูปแบบที่ MobileNetV3-Small ใช้ แล้วคำนวณความน่าจะเป็น `normal` และ `risk_flag` เทียบคะแนนกับ threshold
5. **ตรวจ observation:** MediaPipe ช่วยตรวจใบหน้า/มือ และ YOLO ช่วยตรวจวัตถุ ผ่าน [extractor.py](../backend/app/extractor.py) เช่น พบวัตถุหรือไม่พบใบหน้า
6. **รวมสัญญาณ:** หลังอ่านเฟรม ระบบรวมคะแนนโมเดลและ observations ตามเกณฑ์จำนวน/สัดส่วน/ความต่อเนื่องที่กำหนด
7. **ให้อาจารย์ตรวจ:** ผลและคลิปที่เข้าเกณฑ์ถูกบันทึกไว้แสดงในหน้ารายละเอียดการสอบ

คะแนน MobileNet และ observations เป็นข้อมูลคนละส่วน โมเดลประเมินทีละเฟรมโดยไม่ได้รับ observation เช่น โทรศัพท์เป็น input แต่การตัดสินระดับคลิปใช้ข้อมูลที่สะสมครบแล้ว ดังนั้น observation ที่พบในเฟรมท้ายยังเข้าการสรุปได้

การสุ่มเฟรมอาจพลาดเหตุการณ์ที่เกิดระหว่างภาพที่เลือก ผลจากกล้องจึงเป็นสัญญาณช่วยตรวจ ไม่ใช่ข้อพิสูจน์ว่าทุจริต และ `analysis_failed` หมายถึงวิเคราะห์ไม่สำเร็จ ไม่ได้แปลว่าไม่พบเหตุการณ์

## 5. ข้อมูลถูกเก็บอย่างไร

MongoDB เป็นฐานข้อมูลของระบบ การเชื่อมต่อและชื่อฐานข้อมูลกำหนดจาก `MONGODB_URI` และ `MONGODB_DATABASE` ใน [database.py](../backend/app/database.py)

| collection | เก็บอะไร | บันทึกเมื่อใด / ดูที่ไหน |
|---|---|---|
| `exam_users`          | บัญชี ชื่อ อีเมล บทบาท และข้อมูลยืนยันตัวตน | สมัคร/เข้าสู่ระบบใน [accounts.py](../backend/app/examflow_routes/accounts.py) |
| `exam_sessions`       | session ที่ผ่าน digest และเวลาหมดอายุ | เข้าสู่ระบบ; ตรวจใน [common.py](../backend/app/examflow_routes/common.py) |
| `exam_courses`        | รายวิชา เจ้าของ และเวลาสร้าง | อาจารย์สร้างใน [teacher.py](../backend/app/examflow_routes/teacher.py) |
| `exam_exams`          | รหัสสอบ เจ้าของ คำถาม เวลา และเงื่อนไข | อาจารย์สร้าง/แก้ไขใน [teacher.py](../backend/app/examflow_routes/teacher.py) |
| `exam_attempts`       | นักศึกษา คำตอบ คะแนน เวลา เหตุการณ์ และผลคุมสอบ | เริ่มสอบและอัปเดตระหว่าง/หลังสอบใน [attempts.py](../backend/app/examflow_routes/attempts.py) |
| `samples`             | ภาพตัวอย่าง ป้ายกำกับ รายละเอียด และเวลา | บันทึกพร้อมความยินยอมผ่าน `save_dataset_sample` ใน [main.py](../backend/app/main.py) |

### คลิปวิดีโอ

ไฟล์วิดีโอเก็บแยกจากเอกสารข้อมูลทั่วไปผ่าน GridFS:

- `screen_clips` เก็บคลิปหน้าจอที่อัปโหลด พร้อม metadata เช่น attempt ชนิดไฟล์ และเวลา
- `review_clips` เก็บคลิปกล้องที่เข้าเกณฑ์ให้อาจารย์ตรวจ โดย ID ของไฟล์ถูกอ้างจาก `cameraRecordings` ใน attempt
- `exam_attempts` เก็บสถานะ `processing`, `analyzed`, `analysis_failed` รวมคะแนน จำนวนเฟรม และสัญญาณ ไม่ได้เก็บเนื้อหาวิดีโอทั้งหมดไว้ในเอกสารเดียว

ความสัมพันธ์หลักคือ รายวิชามีอาจารย์เป็นเจ้าของ ข้อสอบเชื่อมกับรายวิชา และ attempt เชื่อมกับข้อสอบกับนักศึกษา ข้อสอบหนึ่งชุดจึงมี attempt ได้หลายรายการ ดูการอ่านผลและคลิปที่ [results.py](../backend/app/examflow_routes/results.py)

ภาพใน `samples` เป็นข้อมูลรวบรวม ไม่ได้ฝึกโมเดลใหม่อัตโนมัติ ป้ายที่ผู้ใช้กำหนด (`normal`, `suspicious`, `cheating`) ต่างจากคลาสโมเดล (`normal`, `risk_flag`) หากจะนำไปฝึกต้องกำหนดวิธีแปลงป้ายก่อน

## 6. หลังอัดคลิป เฟรมถูกส่งไปไหนต่อ

ส่วนนี้ไล่รายละเอียดของข้อมูลหนึ่งคลิป ตั้งแต่ไฟล์วิดีโอจนถึงผลที่อาจารย์เปิดดู

1. **รับคลิป:** backend รับคลิปแต่ละช่วงจากหน้าเว็บ และส่งงานไปประมวลผลเบื้องหลังใน [common.py](../backend/app/examflow_routes/common.py)
2. **อ่านวิดีโอและแตกเฟรม:** `analyze_video` ใน [clip_analysis.py](../backend/app/clip_analysis.py) ใช้ PyAV อ่านวิดีโอ เลือกเฟรมตามเวลาโดยประมาณวินาทีละภาพ สูงสุด 20 ภาพ และแปลงเป็นภาพ BGR ที่ OpenCV ใช้
3. **เตรียมภาพเข้าโมเดล:** `predict_image` ใน [main.py](../backend/app/main.py) แปลง BGR เป็น RGB ปรับขนาดและ normalize ตามค่าของ checkpoint แล้วแปลงเป็น tensor
4. **คำนวณคะแนนรายเฟรม:** MobileNetV3-Small คำนวณความน่าจะเป็นของ `normal` และ `risk_flag` ผ่าน softmax แล้วเทียบคะแนน `risk_flag` กับ threshold เก็บผลแต่ละเฟรมไว้
5. **สกัดสิ่งที่ตรวจพบ:** `extract_observations` ตรวจใบหน้า/มือด้วย MediaPipe และวัตถุด้วย YOLO เช่น โทรศัพท์ ผลนี้เก็บแยกจากคะแนน MobileNet
6. **รวมผลหลังอ่านคลิป:** ระบบรวมจำนวนเฟรมเสี่ยงและ observations ตามสัดส่วนหรือความต่อเนื่อง แล้วสร้างผลสรุปพร้อมเวลาและรายละเอียด event การพบโทรศัพท์อย่างเดียวไม่ใช่ข้อพิสูจน์การทุจริต
7. **บันทึกผล:** [common.py](../backend/app/examflow_routes/common.py) อัปเดต `proctoringEvents` ใน `exam_attempts`; หากมีสัญญาณให้ตรวจ จะเก็บคลิปใน GridFS `review_clips` และเพิ่มรหัสไฟล์ไว้ใน attempt
8. **แสดงให้อาจารย์:** [results.py](../backend/app/examflow_routes/results.py) อ่านข้อมูลผลและคลิปเพื่อให้หน้า Teacher Results/Attempt Detail แสดง

สรุปคือ MobileNet ประเมินภาพทีละเฟรม ส่วนข้อสรุประดับคลิปเกิดหลังสะสมผลครบในคลิปนั้น การพบ observation ในเฟรมท้ายยังนำไปใช้ตอนรวมผลได้ แต่ observation ไม่ได้ถูกป้อนกลับเข้า MobileNet เพื่อแก้คะแนนรายเฟรม

## 7. อยากดูเรื่องไหน เปิดไฟล์ไหน

เริ่มจากหน้าจอ แล้วตามไปยัง API ฝั่งเว็บ route หลังบ้าน และฐานข้อมูลหรือบริการที่เกี่ยวข้อง ไม่จำเป็นต้องเปิดทุกไฟล์พร้อมกัน

### เว็บและฝั่งนักศึกษา

| เรื่องที่อยากดู | เริ่มอ่านที่ | แล้วตามไป |
|---|---|---|
| เว็บเริ่มทำงานและสลับหน้า | [main.jsx](../frontend/src/main.jsx), [ExamFlowApp.jsx](../frontend/src/examflow/ExamFlowApp.jsx) | component ของหน้าที่สนใจ |
| สมัคร/เข้าสู่ระบบและบัญชี | [AuthPage.jsx](../frontend/src/examflow/AuthPage.jsx) | [api/auth.js](../frontend/src/examflow/api/auth.js), [accounts.py](../backend/app/examflow_routes/accounts.py) |
| หน้าหลักและประวัตินักศึกษา | [StudentDashboard.jsx](../frontend/src/examflow/student/StudentDashboard.jsx), [StudentHistory.jsx](../frontend/src/examflow/student/StudentHistory.jsx) | [api/student.js](../frontend/src/examflow/api/student.js), [results.py](../backend/app/examflow_routes/results.py) |
| เข้าร่วมและทำข้อสอบ | [StudentJoinView.jsx](../frontend/src/examflow/student/StudentJoinView.jsx), [StudentExamRoom.jsx](../frontend/src/examflow/student/StudentExamRoom.jsx) | [api/attempt.js](../frontend/src/examflow/api/attempt.js), [attempts.py](../backend/app/examflow_routes/attempts.py) |
| สุ่มคำถามและคิดคะแนน | [exam_questions.py](../backend/app/exam_questions.py) | `finalize_attempt` ใน [common.py](../backend/app/examflow_routes/common.py) |

### ฝั่งอาจารย์

| เรื่องที่อยากดู | เริ่มอ่านที่ | แล้วตามไป |
|---|---|---|
| จัดการรายวิชาและข้อสอบ | [TeacherCoursesView.jsx](../frontend/src/examflow/teacher/TeacherCoursesView.jsx), [TeacherCreateExamView.jsx](../frontend/src/examflow/teacher/TeacherCreateExamView.jsx) | [teacher.py](../backend/app/examflow_routes/teacher.py) |
| ดูคะแนน กราฟ และคลิปตรวจ | [TeacherResultsView.jsx](../frontend/src/examflow/teacher/TeacherResultsView.jsx), [TeacherAttemptDetail.jsx](../frontend/src/examflow/teacher/TeacherAttemptDetail.jsx) | [ProctoringCharts.jsx](../frontend/src/examflow/teacher/ProctoringCharts.jsx), [results.py](../backend/app/examflow_routes/results.py) |

### API และข้อมูลหลังบ้าน

| เรื่องที่อยากดู | เริ่มอ่านที่ | แล้วตามไป |
|---|---|---|
| เรียก API จากหน้าเว็บ | [api/client.js](../frontend/src/examflow/api/client.js) | `auth.js`, `student.js`, `teacher.js`, `attempt.js` ใน [api/](../frontend/src/examflow/api/) |
| จุดรวม routes หลังบ้าน | [examflow_api.py](../backend/app/examflow_api.py) | [examflow_routes/](../backend/app/examflow_routes/) |
| ฐานข้อมูล | [database.py](../backend/app/database.py) | [accounts.py](../backend/app/examflow_routes/accounts.py), [teacher.py](../backend/app/examflow_routes/teacher.py), [attempts.py](../backend/app/examflow_routes/attempts.py) |

### กล้อง โมเดล และการดูแลโครงการ

| เรื่องที่อยากดู | เริ่มอ่านที่ | แล้วตามไป |
|---|---|---|
| โมเดลและทำนายภาพ | [main.py](../backend/app/main.py) | ไฟล์โมเดลใน [model/](../model/) |
| วิเคราะห์คลิปและเฟรม | [clip_analysis.py](../backend/app/clip_analysis.py) | [common.py](../backend/app/examflow_routes/common.py), [extractor.py](../backend/app/extractor.py) |
| ทดลองกล้อง/บันทึกภาพตัวอย่าง | [App.jsx](../frontend/src/App.jsx), [WebcamCapture.jsx](../frontend/src/WebcamCapture.jsx) | endpoint และ `save_dataset_sample` ใน [main.py](../backend/app/main.py) |
| รูปแบบหน้าเว็บ | [examflow-theme.css](../frontend/src/examflow/examflow-theme.css) | [styles.css](../frontend/src/examflow/styles.css), [index.css](../frontend/src/index.css) |
| วิธีติดตั้ง/เปิดระบบ | [README.md](../README.md) | [requirements.txt](../backend/requirements.txt), `frontend/package.json` |
| ทดสอบระบบ | [backend/tests/](../backend/tests/) | ไฟล์ `*.test.mjs` ใน [frontend/src/examflow/](../frontend/src/examflow/) |

`backend/static/assets/` เป็นไฟล์ build สำหรับเสิร์ฟหน้าเว็บ ให้อ่าน source ใน `frontend/src/` ก่อน ส่วน `.env` อาจมีค่าลับ ไม่ควรนำไปเผยแพร่