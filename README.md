# KCE Service — ระบบติดตามงานโครงการ

แอป HTML ไฟล์เดียว (`index.html`) รวมทุกโครงการที่ KCE Service รับผิดชอบ: ภาพรวมโครงการ, ติดตามงานข้ามโครงการ, CPM/Gantt, Forecast, เบิกจ่าย IPC

## โครงสร้าง
- `index.html` — ตัวแอป (Tailwind / Chart.js / Lucide ผ่าน CDN)
- `apps-script/Code.gs` — backend เก็บข้อมูลลง Google Sheet (แท็บ PT_Data / PT_Projects / PT_Tasks / PT_Skills)
- `vercel.json` — ตั้งค่า deploy แบบ static

## ใช้งานจริงร่วมกันหลายคน (แนะนำ)
Deploy ผ่าน Google Apps Script: วาง `apps-script/Code.gs` เป็น `Code.gs` และเนื้อหา `index.html` เป็นไฟล์ HTML ชื่อ `Index` แล้ว Deploy เป็น Web app (Execute as: Me) — ข้อมูลซิงก์กับ Google Sheet อัตโนมัติ
แก้ `SHEET_ID` ใน `Code.gs` ถ้าใช้ Sheet อื่น

## Vercel (preview / ทดลอง)
Import repo นี้ใน Vercel → Framework: Other → Deploy
หมายเหตุ: บน Vercel ข้อมูลเก็บในเบราว์เซอร์ของแต่ละเครื่อง (localStorage) ไม่ซิงก์ Sheet ใช้ Import/Export Backup (.json) ย้ายข้อมูล

## ขึ้น GitHub
```bash
cd kce-project-tracker
git init && git add . && git commit -m "KCE Service project tracker"
git branch -M main
git remote add origin https://github.com/<ACCOUNT>/<REPO>.git
git push -u origin main
```
ควรตั้ง repo เป็น **Private** (มี Sheet ID ใน `Code.gs`)
