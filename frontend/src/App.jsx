import { useEffect, useMemo, useRef, useState } from 'react';
import PredictionConsolePage from './prediction/PredictionConsolePage';
import { apiUrl } from './api';


const labelText = { normal: 'ปกติ', risk_flag: 'ควรตรวจสอบ' };
const labelStyle = {
  normal: 'text-emerald-700 bg-emerald-50 ring-emerald-200',
  risk_flag: 'text-amber-700 bg-amber-50 ring-amber-200',
};

export default function App() {
  const [schema, setSchema] = useState(null);
  const [jsonText, setJsonText] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiStatus, setApiStatus] = useState('checking');
  const fileRef = useRef(null);

  useEffect(() => {
    Promise.all([
      fetch(apiUrl('/api/schema')).then((r) => {
        if (!r.ok) throw new Error('API unavailable');
        return r.json();
      }),
      fetch(apiUrl('/api/health')).then((r) => r.json()),
    ])
      .then(([s]) => {
        setSchema(s);
        setApiStatus('online');
      })
      .catch(() => setApiStatus('offline'));
  }, []);

  const populated = useMemo(() => {
    try {
      const p = JSON.parse(jsonText);
      const f = p.features ?? p;
      return Object.values(f).filter(
        (v) => (v !== null && typeof v === 'number' && Number.isFinite(v)) || typeof v === 'boolean'
      ).length;
    } catch {
      return 0;
    }
  }, [jsonText]);

  async function loadFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setJsonText(await file.text());
      setError('');
      setResult(null);
    } catch {
      setError('อ่านไฟล์ไม่สำเร็จ ลองเลือกไฟล์ JSON ใหม่อีกครั้ง');
    }
    event.target.value = '';
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setResult(null);
    let body;
    try {
      body = JSON.parse(jsonText);
    } catch {
      setError('รูปแบบ JSON ไม่ถูกต้อง กรุณาตรวจวงเล็บและเครื่องหมายคำพูด');
      return;
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      setError('ข้อมูลต้องเป็น JSON object');
      return;
    }
    setLoading(true);
    try {
      if (typeof body.image === 'string') {
        const extracted = await fetch(apiUrl('/api/extract-frame'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: body.image }),
        });
        const extractedData = await extracted.json();
        if (!extracted.ok) throw new Error(extractedData.detail || 'วิเคราะห์ภาพไม่สำเร็จ');
        setJsonText(JSON.stringify(extractedData, null, 2));
        setResult(extractedData);
      } else if (body.prediction && body.probabilities) {
        setResult(body);
      } else {
        throw new Error('โมเดล MobileNet รับภาพ JPEG ในช่อง image เท่านั้น ไม่รองรับ feature JSON');
      }
    } catch (e) {
      setError(e.message || 'เชื่อมต่อ API ไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  }

  function clear() {
    setJsonText('');
    setResult(null);
    setError('');
  }

  return (
    <PredictionConsolePage
      schema={schema}
      jsonText={jsonText}
      setJsonText={setJsonText}
      result={result}
      setResult={setResult}
      error={error}
      setError={setError}
      loading={loading}
      apiStatus={apiStatus}
      fileRef={fileRef}
      populated={populated}
      labelText={labelText}
      labelStyle={labelStyle}
      loadFile={loadFile}
      submit={submit}
      clear={clear}
    />
  );
}