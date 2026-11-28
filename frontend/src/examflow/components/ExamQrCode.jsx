import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { QrCode } from "lucide-react";
export default function ExamQrCode({ code }) {
  const [image, setImage] = useState("");
  const joinUrl = `${window.location.origin}/examflow?exam=${encodeURIComponent(code)}`;
  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(joinUrl, { width: 220, margin: 1, errorCorrectionLevel: "M" }).then((dataUrl) => {
      if (!cancelled) setImage(dataUrl);
    }).catch(() => {
      if (!cancelled) setImage("");
    });
    return () => {
      cancelled = true;
    };
  }, [joinUrl]);
  return <section className="exam-qr-card" aria-label="QR Code สำหรับเข้าห้องสอบ"><div className="exam-qr-image">{image ? <img src={image} alt={`QR Code \u0E40\u0E02\u0E49\u0E32\u0E2A\u0E2D\u0E1A ${code}`} /> : <QrCode size={42} aria-hidden="true" />}</div><div className="exam-qr-copy"><h3>สแกนเพื่อเข้าสอบ</h3><p>สแกนแล้วระบบจะเปิดหน้าข้อสอบและกรอกรหัสให้ ตรวจสอบชื่อก่อนเริ่มสอบ</p><p className="exam-qr-note">
          ใช้มือถือสแกนได้เมื่อเปิดระบบผ่านที่อยู่ IP หรือโดเมนที่มือถือเข้าถึงได้ (localhost ใช้ได้เฉพาะเครื่องนี้)
        </p>{image && <a className="outline small" href={image} download={`exam-${code}-qr.png`}>
            ดาวน์โหลด QR Code
          </a>}</div></section>;
}
