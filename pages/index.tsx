"use client";
import React, { useState, useRef } from "react";

export default function DurianDiseaseMock() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [classifying, setClassifying] = useState(false);
  const [leafBox, setLeafBox] = useState<any>(null);
  const [result, setResult] = useState<any>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const resizeImage = (file: File, maxWidth=1024): Promise<Blob> => {
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(maxWidth / img.width, 1);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
        }, "image/jpeg", 0.9);
      };
      img.src = url;
    });
  };

  const handleFile = async (file: File) => {
    const resized = await resizeImage(file);
    const url = URL.createObjectURL(resized);
    setImageUrl(url);
    setLeafBox(null);
    setResult(null);

    // วาดรูปลง canvas เพื่อให้พิกัด bbox อิงจากรูปที่ย่อแล้ว
    const imgForCanvas = new Image();
    imgForCanvas.src = url;
    await new Promise(r => imgForCanvas.onload = r);
    const dbgCanvas = document.querySelector("canvas[data-main='1']") as HTMLCanvasElement | null;
    const c = dbgCanvas || document.createElement("canvas");
    const ctx0 = c.getContext("2d")!;
    c.width = imgForCanvas.width; c.height = imgForCanvas.height;
    ctx0.drawImage(imgForCanvas, 0, 0);

    // เรียก API ตรวจจับใบ
    setDetecting(true);
    const detectResp = await fetch("/api/detect", { method: "POST", body: resized });
    const detectJson = await detectResp.json();
    setDetecting(false);
    if (!detectJson.predictions?.length) {
      alert("ไม่พบใบในภาพ");
      return;
    }
    const top = detectJson.predictions.sort((a:any,b:any)=>b.confidence-a.confidence)[0];
    setLeafBox(top);

    // วาดกรอบให้เห็นบน canvas จริง
    const imgEl = document.querySelector("img[alt='uploaded']") as HTMLImageElement | null;
    const canvasEl = document.querySelector("canvas.w-full") as HTMLCanvasElement | null;
    if (imgEl && canvasEl) {
      await new Promise(r => (imgEl.complete ? r(None) : (imgEl.onload = () => r(None))));  # type: ignore
      canvasEl.width = imgEl.naturalWidth;
      canvasEl.height = imgEl.naturalHeight;
      const ctx = canvasEl.getContext("2d")!;
      ctx.drawImage(imgEl, 0, 0);
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = 4;
      ctx.strokeRect(top.x - top.width/2, top.y - top.height/2, top.width, top.height);
      const label = `ใบพืช ${Math.round(top.confidence * 100)}%`;
      ctx.font = "16px ui-sans-serif, system-ui";
      const tw = ctx.measureText(label).width + 12;
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(top.x - top.width/2, top.y - top.height/2 - 26, tw, 22);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, top.x - top.width/2 + 6, top.y - top.height/2 - 9);
    }

    // ครอปใบออกมาเป็น Blob
    const img = new Image();
    img.src = url;
    await new Promise(r => img.onload = r);
    const canvas = document.createElement("canvas");
    canvas.width = top.width;
    canvas.height = top.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, top.x-top.width/2, top.y-top.height/2, top.width, top.height, 0,0, top.width, top.height);
    const leafBlob: Blob = await new Promise((resolve)=>canvas.toBlob((b)=>resolve(b!),"image/jpeg",0.9));

    // เรียก API จำแนกโรค
    setClassifying(true);
    const classifyResp = await fetch("/api/classify", { method: "POST", body: leafBlob });
    const classifyJson = await classifyResp.json();
    setClassifying(false);
    setResult(classifyJson);
  };

  const handleDownloadPDF = async () => {
    if (!reportRef.current) return;
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import("html2canvas"),
      import("jspdf")
    ]);
    const canvas = await html2canvas(reportRef.current, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("p", "mm", "a4");
    const imgProps = pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
    const ts = new Date().toISOString().slice(0,19).replace(/:/g,"-");
    pdf.save(`Durian-Leaf-Report_${ts}.pdf`);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="mx-auto max-w-6xl px-4 py-6">
        <h1 className="text-2xl font-semibold text-gray-900">ระบบจำแนกโรคใบทุเรียน</h1>
        <p className="text-gray-600">อัปโหลดภาพใบ → ตรวจจับใบ → จำแนกโรค → ดูคำแนะนำ</p>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl shadow p-4">
          {!imageUrl ? (
            <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 flex flex-col items-center justify-center text-center">
              <div className="text-6xl">🌿</div>
              <h2 className="mt-2 text-lg font-medium text-gray-800">อัปโหลดภาพใบทุเรียนเพื่อวิเคราะห์โรค</h2>
              <p className="text-gray-500">รองรับ JPG/PNG ขนาด ≤ 5MB</p>
              <button className="mt-4 inline-flex items-center rounded-xl px-4 py-2 bg-green-500 text-white hover:bg-green-600" onClick={() => fileRef.current?.click()}>
                เลือกไฟล์รูปภาพใบ
              </button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e)=> e.target.files && handleFile(e.target.files[0])}/>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative w-full overflow-auto">
                <img ref={imgRef} src={imageUrl} alt="uploaded" className="hidden" />
                <canvas ref={canvasRef} className="w-full rounded-lg border" data-main="1"/>
                {detecting && (
                  <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center">
                    <div className="animate-pulse text-gray-700">กำลังตรวจจับใบ…</div>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <button className="rounded-xl px-4 py-2 bg-gray-100 hover:bg-gray-200" onClick={()=>setImageUrl(null)}>ล้างค่า</button>
                <button className="rounded-xl px-4 py-2 bg-gray-100 hover:bg-gray-200" onClick={()=>fileRef.current?.click()}>เปลี่ยนภาพ</button>
              </div>
              {leafBox && (
                <p className="text-sm text-gray-700">ตรวจพบใบ: <b>{Math.round((leafBox.confidence)*100)}%</b></p>
              )}
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl shadow p-4" ref={reportRef}>
          <h2 className="text-lg font-medium text-gray-900 mb-3">ผลการวิเคราะห์</h2>
          {!imageUrl && <p className="text-gray-500">อัปโหลดภาพใบทุเรียนเพื่อเริ่มวิเคราะห์</p>}
          {classifying && <p className="text-gray-500">กำลังจำแนกโรค…</p>}
          {result && result.top && (
            <div className="space-y-4">
              <div className="rounded-xl border p-4 bg-gray-50">
                <div className="text-xl font-semibold">{result.top[0].class}</div>
                <div className="text-sm text-gray-600">ความมั่นใจ {Math.round(result.top[0].confidence*100)}%</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {result.top.slice(0,3).map((t:any, i:number)=> (
                  <div key={i} className="rounded-lg border p-3 bg-white">
                    <div className="text-sm text-gray-500">อันดับ {i+1}</div>
                    <div className="font-medium">{t.class}</div>
                    <div className="text-sm text-gray-600">{Math.round(t.confidence*100)}%</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>

      {result && (
        <div className="mx-auto max-w-6xl px-4 mt-6">
          <button className="rounded-xl px-6 py-3 bg-green-600 text-white hover:bg-green-700" onClick={handleDownloadPDF}>
            ดาวน์โหลดรายงาน (PDF)
          </button>
        </div>
      )}
    </div>
  );
}
