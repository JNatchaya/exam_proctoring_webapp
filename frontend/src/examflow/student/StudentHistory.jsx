'use client';
import { useState, useEffect } from 'react';
import { RotateCw } from 'lucide-react';
import { getStudentHistory } from '../api';
import '../examflow-theme.css';

function EmptyHistoryIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M11 8.5C11 6.567 12.567 5 14.5 5H33.5C35.433 5 37 6.567 37 8.5V39.5C37 41.433 35.433 43 33.5 43H14.5C12.567 43 11 41.433 11 39.5V8.5Z"
        fill="#f5efe2"
        stroke="#22324d"
        strokeWidth="2.1"
      />
      <path d="M16.5 5V43" stroke="#22324d" strokeWidth="2.1" />
      <path
        d="M21.5 14.5H31M21.5 20.5H28.5"
        stroke="#22324d"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M24.2 31.8L34.6 21.4C35.381 20.619 36.648 20.619 37.429 21.4L38.6 22.571C39.381 23.352 39.381 24.619 38.6 25.4L28.2 35.8L23.2 36.8L24.2 31.8Z"
        fill="#e6cfa3"
        stroke="#22324d"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M32.8 23.2L36.8 27.2" stroke="#22324d" strokeWidth="2" />
    </svg>
  );
}

function DateTimeTwoLines({ value }) {
  if (!value) return <span className="ef-history-empty-dash">—</span>;
  const dateObj = new Date(value);
  if (Number.isNaN(dateObj.getTime())) {
    return <span className="ef-history-empty-dash">—</span>;
  }

  const dateStr = dateObj.toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const timeStr = `${dateObj.toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })} น.`;

  return (
    <div className="ef-history-datetime">
      <span className="ef-history-date">{dateStr}</span>
      <span className="ef-history-time">{timeStr}</span>
    </div>
  );
}

export function StudentHistory() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      setItems(await getStudentHistory());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'โหลดประวัติไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <section className="ef-history-page" aria-label="ประวัติการสอบ">
      <div className="page-title ef-page-header">
        <div>
          <div className="eyebrow ef-eyebrow">EXAM HISTORY</div>
          <h1 className="ef-page-title">ประวัติการสอบ</h1>
          <p className="ef-page-subtitle">ข้อสอบที่คุณเคยเข้าสอบและผลคะแนน</p>
        </div>
        <button
          type="button"
          className="outline ef-btn-primary"
          disabled={loading}
          onClick={load}
        >
          <RotateCw size={15} className={loading ? 'ef-spin' : ''} aria-hidden="true" />
          <span>{loading ? 'กำลังโหลด…' : 'รีเฟรชประวัติ'}</span>
        </button>
      </div>

      {error && (
        <div className="error ef-alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="ef-card ef-history-loading" role="status">
          <p className="muted">กำลังโหลดประวัติการสอบ…</p>
        </div>
      ) : (
        !error && (
          <div className="table-wrap ef-card ef-history-card">
            <table className="ef-history-table">
              <thead>
                <tr>
                  <th>ชื่อสอบ</th>
                  <th>เริ่มสอบ</th>
                  <th>ส่งข้อสอบ</th>
                  <th>คะแนน</th>
                  <th>สถานะ</th>
                </tr>
              </thead>
              {items.length > 0 && (
                <tbody>
                  {items.map((a) => (
                    <tr key={a.id}>
                      <td className="ef-history-exam-cell">
                        <strong>{a.title}</strong>
                        <small>{a.subject}</small>
                      </td>
                      <td>
                        <DateTimeTwoLines value={a.started} />
                      </td>
                      <td>
                        <DateTimeTwoLines value={a.submitted} />
                      </td>
                      <td>
                        {a.submitted && a.score !== null ? `${a.score} / ${a.total ?? '—'}` : '—'}
                      </td>
                      <td>
                        <span className={`ef-history-status is-${a.status || 'pending'}`}>
                          {a.status === 'submitted'
                            ? 'ส่งข้อสอบแล้ว'
                            : a.status === 'expired'
                              ? 'หมดเวลา / ยังไม่ส่ง'
                              : 'ยังไม่ส่งข้อสอบ'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              )}
            </table>

            {!items.length && (
              <div className="empty ef-history-empty">
                <EmptyHistoryIcon />
                <h3>ยังไม่มีประวัติการสอบ</h3>
                <p>เมื่อเข้าสอบแล้ว ประวัติจะแสดงที่นี่</p>
              </div>
            )}
          </div>
        )
      )}
    </section>
  );
}
