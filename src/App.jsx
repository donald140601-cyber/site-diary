import { useState, useEffect, useMemo } from "react";

// ─── 공사일보 × 사진대지 ────────────────────────────────────────────
// 일보를 쓰면서 사진에 공종·위치·내용을 달면, 그대로 사진대지 한 페이지가 된다.
// 시그니처: 무재해 전광판 / 어제처럼 복제 / 일보=사진대지 통합 / 인쇄·PDF.

const C = {
  ink: "#1c1917", concrete: "#57534e", faint: "#a8a29e",
  paper: "#eceae7", card: "#ffffff", line: "#dcd9d4",
  hivis: "#f5c518", safe: "#15803d", alert: "#c2410c", alertBg: "#fff1e9",
  board: "#121110", boardGlow: "#ffd21f",
};

const WEATHERS = ["맑음", "흐림", "비", "눈", "바람"];
const TRADES = ["보통인부", "특별인부", "철근공", "형틀목공", "콘크리트공", "조적공", "미장공", "방수공", "전기공", "설비공", "타일공", "도장공", "용접공", "기타"];
const EQUIP = ["굴착기", "지게차", "크레인", "펌프카", "덤프트럭", "롤러", "고소작업차", "발전기", "기타"];

const today = () => new Date().toISOString().slice(0, 10);
const blank = () => ({
  id: null, date: today(), weather: "맑음", tempLow: "", tempHigh: "",
  siteName: "", workType: "", progress: "",
  todayWork: "", tomorrowWork: "",
  labor: [{ trade: "보통인부", count: "" }], equipment: [],
  materials: "", safety: "", notes: "", manager: "",
  incident: false, photos: [],
});

// 사진 객체: { data, work, loc, desc }  — 옛 문자열 데이터도 흡수
const normPhoto = (p) => (typeof p === "string" ? { data: p, work: "", loc: "", desc: "" } : { work: "", loc: "", desc: "", ...p });

function fileToThumb(file) {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const max = 1100;
        let { width, height } = img;
        if (width > height && width > max) { height = (height * max) / width; width = max; }
        else if (height > max) { width = (width * max) / height; height = max; }
        const c = document.createElement("canvas");
        c.width = width; c.height = height;
        c.getContext("2d").drawImage(img, 0, 0, width, height);
        res(c.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = rej; img.src = e.target.result;
    };
    reader.onerror = rej; reader.readAsDataURL(file);
  });
}

export default function App() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("list"); // list | form | detail | album
  const [draft, setDraft] = useState(blank());
  const [activeId, setActiveId] = useState(null);
  const [albumData, setAlbumData] = useState(null); // {r, photos}
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get("site-diary:reports");
        if (r && r.value) setReports(JSON.parse(r.value));
      } catch (e) {}
      setLoading(false);
    })();
  }, []);

  const persist = async (next) => {
    setReports(next);
    try { await window.storage.set("site-diary:reports", JSON.stringify(next)); } catch (e) { console.error(e); }
  };

  const loadPhotos = async (r) => {
    if (!r.photoCount) return [];
    try {
      const p = await window.storage.get(`site-diary:photos:${r.id}`);
      if (p && p.value) return JSON.parse(p.value).map(normPhoto);
    } catch (e) {}
    return [];
  };

  const nextNo = useMemo(() => {
    const y = new Date(draft.date).getFullYear();
    const n = reports.filter((r) => new Date(r.date).getFullYear() === y).length;
    return `${y}-${String(n + 1).padStart(3, "0")}`;
  }, [reports, draft.date]);

  const startNew = () => { setDraft(blank()); setView("form"); };

  const dupLatest = () => {
    const latest = [...reports].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    if (!latest) return startNew();
    setDraft({
      ...blank(),
      siteName: latest.siteName, workType: latest.workType, progress: latest.progress,
      labor: latest.labor.map((l) => ({ ...l })), equipment: latest.equipment.map((e) => ({ ...e })),
      manager: latest.manager, todayWork: latest.tomorrowWork || "",
    });
    setView("form");
  };

  const edit = async (r) => { setDraft({ ...r, photos: await loadPhotos(r) }); setView("form"); };
  const open = (id) => { setActiveId(id); setView("detail"); };
  const openAlbum = async (r) => { setAlbumData({ r, photos: await loadPhotos(r) }); setView("album"); };

  const save = async () => {
    const { photos, ...rest } = draft;
    let rec;
    if (draft.id) {
      rec = { ...rest, photoCount: photos.length };
      persist(reports.map((r) => (r.id === draft.id ? rec : r)));
    } else {
      rec = { ...rest, id: Date.now(), reportNo: nextNo, createdAt: Date.now(), photoCount: photos.length };
      persist([rec, ...reports]);
    }
    try { await window.storage.set(`site-diary:photos:${rec.id}`, JSON.stringify(photos)); } catch (e) { console.error(e); }
    setActiveId(rec.id); setView("detail");
  };

  const remove = async (id) => {
    persist(reports.filter((r) => r.id !== id));
    try { await window.storage.delete(`site-diary:photos:${id}`); } catch (e) {}
    setView("list");
  };

  const active = reports.find((r) => r.id === activeId);
  const board = useMemo(() => computeBoard(reports), [reports]);

  return (
    <div style={S.shell}>
      <style>{CSS}</style>
      {view !== "album" && (
        <header style={S.header} className="screen">
          <div style={S.headerTop}>
            <div style={S.brandMark}>현장 기록부</div>
            <div style={S.brandTitle}>공사일보 · 사진대지</div>
          </div>
          <div style={S.tape} />
        </header>
      )}

      <main style={view === "album" ? S.albumMain : S.main}>
        {loading ? (
          <div style={S.empty}><span className="mono">불러오는 중…</span></div>
        ) : view === "list" ? (
          <ListView reports={reports} board={board} onOpen={open} onNew={startNew} onDup={dupLatest} />
        ) : view === "form" ? (
          <FormView draft={draft} setDraft={setDraft} no={draft.reportNo || nextNo}
            onSave={save} onCancel={() => setView(draft.id ? "detail" : "list")} />
        ) : view === "album" && albumData ? (
          <AlbumView r={albumData.r} photos={albumData.photos} onBack={() => setView("detail")} onZoom={setLightbox} />
        ) : active ? (
          <DetailView r={active} onBack={() => setView("list")} onEdit={() => edit(active)}
            onDelete={() => remove(active.id)} onDup={dupLatest} onAlbum={() => openAlbum(active)} onZoom={setLightbox} loadPhotos={loadPhotos} />
        ) : (
          <ListView reports={reports} board={board} onOpen={open} onNew={startNew} onDup={dupLatest} />
        )}
      </main>

      {lightbox && (
        <div style={S.lbWrap} className="screen" onClick={() => setLightbox(null)}><img src={lightbox} style={S.lbImg} alt="현장 사진" /></div>
      )}
    </div>
  );
}

function computeBoard(reports) {
  const manDays = reports.reduce((s, r) => s + r.labor.reduce((a, l) => a + (Number(l.count) || 0), 0), 0);
  if (reports.length === 0) return { days: null, manDays: 0, workDays: 0, lastIncident: null };
  const sorted = [...reports].sort((a, b) => (a.date < b.date ? -1 : 1));
  const incidents = sorted.filter((r) => r.incident);
  const base = incidents.length ? incidents[incidents.length - 1].date : sorted[0].date;
  const diff = Math.floor((new Date(today()) - new Date(base)) / 86400000);
  return { days: Math.max(0, diff), manDays, workDays: reports.length, lastIncident: incidents.length ? incidents[incidents.length - 1].date : null };
}

// ─── 전광판 ──
function Scoreboard({ board }) {
  const reset = board.days === 0 && board.lastIncident;
  const digits = board.days === null ? "—" : String(board.days);
  return (
    <div style={S.board}>
      <div style={S.boardLabel}><span style={S.boardLed} className={reset ? "" : "on"} /><span className="mono">{reset ? "재해 발생 · 카운트 재시작" : "무재해 연속"}</span></div>
      <div style={S.boardNumWrap}>
        <span className="mono" style={{ ...S.boardNum, color: reset ? "#ff5a3c" : C.boardGlow, textShadow: reset ? "0 0 18px rgba(255,90,60,.45)" : "0 0 18px rgba(255,210,31,.4)" }}>{digits}</span>
        <span style={S.boardUnit}>일</span>
      </div>
      <div style={S.boardStats}>
        <div style={S.boardStat}><span className="mono" style={S.bsNum}>{board.workDays}</span><span style={S.bsLab}>작업일</span></div>
        <div style={S.boardDiv} />
        <div style={S.boardStat}><span className="mono" style={S.bsNum}>{board.manDays}</span><span style={S.bsLab}>누적 연인원</span></div>
        {board.lastIncident && (<><div style={S.boardDiv} /><div style={S.boardStat}><span className="mono" style={{ ...S.bsNum, fontSize: 14, color: "#ff8a6a" }}>{board.lastIncident.replaceAll("-", ".")}</span><span style={S.bsLab}>최근 재해</span></div></>)}
      </div>
    </div>
  );
}

// ─── 목록 ──
function ListView({ reports, board, onOpen, onNew, onDup }) {
  return (
    <>
      <Scoreboard board={board} />
      <div style={S.actionRow}>
        <button style={S.primaryBtn} onClick={onNew}>+ 새 일보</button>
        {reports.length > 0 && <button style={S.ghostBtn} onClick={onDup}>어제처럼 작성</button>}
      </div>
      <div style={S.listHead}><span className="mono" style={S.listLabel}>일보 {reports.length}건</span></div>
      {reports.length === 0 ? (
        <div style={S.empty}><div style={S.emptyMark}>▦</div><p style={{ margin: "12px 0 4px", fontWeight: 700, color: C.ink }}>아직 작성된 일보가 없습니다</p><p style={{ margin: 0, color: C.concrete, fontSize: 14 }}>오늘 현장 작업을 기록해 보세요.</p></div>
      ) : (
        <div style={S.cardList}>
          {[...reports].sort((a, b) => (a.date < b.date ? 1 : -1)).map((r) => {
            const total = r.labor.reduce((s, l) => s + (Number(l.count) || 0), 0);
            return (
              <button key={r.id} style={{ ...S.recordCard, borderLeftColor: r.incident ? C.alert : C.hivis }} onClick={() => onOpen(r.id)} className="rec">
                <div style={S.recTop}><span className="mono" style={S.recNo}>No.{r.reportNo}</span><span style={S.recWeather}>{r.weather}{r.photoCount ? `  📷${r.photoCount}` : ""}</span></div>
                <div style={S.recDate}>{fmtDate(r.date)}</div>
                <div style={S.recSite}>{r.siteName || "현장명 미입력"}</div>
                <div style={S.recMeta}><span className="mono">인원 {total}명</span><span style={S.dot}>·</span><span className="mono">공정 {r.progress || 0}%</span>{r.incident && <span style={S.incTag}>재해</span>}</div>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

// ─── 작성 폼 ──
function FormView({ draft, setDraft, no, onSave, onCancel }) {
  const [busy, setBusy] = useState(false);
  const up = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const addLabor = () => up("labor", [...draft.labor, { trade: "보통인부", count: "" }]);
  const setLabor = (i, k, v) => up("labor", draft.labor.map((l, idx) => (idx === i ? { ...l, [k]: v } : l)));
  const delLabor = (i) => up("labor", draft.labor.filter((_, idx) => idx !== i));
  const addEquip = () => up("equipment", [...draft.equipment, { name: "굴착기", count: "" }]);
  const setEquip = (i, k, v) => up("equipment", draft.equipment.map((e, idx) => (idx === i ? { ...e, [k]: v } : e)));
  const delEquip = (i) => up("equipment", draft.equipment.filter((_, idx) => idx !== i));

  const onPick = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setBusy(true);
    try {
      const thumbs = await Promise.all(files.map(fileToThumb));
      up("photos", [...draft.photos, ...thumbs.map((d) => ({ data: d, work: draft.workType || "", loc: "", desc: "" }))]);
    } catch (err) { console.error(err); }
    setBusy(false); e.target.value = "";
  };
  const setPhoto = (i, k, v) => up("photos", draft.photos.map((p, idx) => (idx === i ? { ...p, [k]: v } : p)));
  const delPhoto = (i) => up("photos", draft.photos.filter((_, idx) => idx !== i));

  const totalLabor = draft.labor.reduce((s, l) => s + (Number(l.count) || 0), 0);

  return (
    <div style={S.form}>
      <div style={S.formStamp}><span className="mono" style={{ fontSize: 11, color: C.concrete }}>일보번호</span><span className="mono" style={S.stampNo}>No.{no}</span></div>

      <Section n="01" title="기본 정보">
        <Row>
          <Field label="작성일자"><input type="date" style={S.input} value={draft.date} onChange={(e) => up("date", e.target.value)} /></Field>
          <Field label="날씨"><select style={S.input} value={draft.weather} onChange={(e) => up("weather", e.target.value)}>{WEATHERS.map((w) => <option key={w}>{w}</option>)}</select></Field>
        </Row>
        <Row>
          <Field label="최저기온(℃)"><input type="number" inputMode="numeric" style={S.input} value={draft.tempLow} onChange={(e) => up("tempLow", e.target.value)} placeholder="–" /></Field>
          <Field label="최고기온(℃)"><input type="number" inputMode="numeric" style={S.input} value={draft.tempHigh} onChange={(e) => up("tempHigh", e.target.value)} placeholder="–" /></Field>
        </Row>
        <Field label="현장명"><input style={S.input} value={draft.siteName} onChange={(e) => up("siteName", e.target.value)} placeholder="예) ○○아파트 신축공사" /></Field>
        <Row>
          <Field label="공종"><input style={S.input} value={draft.workType} onChange={(e) => up("workType", e.target.value)} placeholder="예) 골조공사" /></Field>
          <Field label="공정률(%)"><input type="number" inputMode="numeric" style={S.input} value={draft.progress} onChange={(e) => up("progress", e.target.value)} placeholder="0" /></Field>
        </Row>
      </Section>

      <Section n="02" title="작업 현황">
        <Field label="금일 작업내용"><textarea style={S.textarea} rows={3} value={draft.todayWork} onChange={(e) => up("todayWork", e.target.value)} placeholder="오늘 진행한 작업" /></Field>
        <Field label="명일 작업예정"><textarea style={S.textarea} rows={2} value={draft.tomorrowWork} onChange={(e) => up("tomorrowWork", e.target.value)} placeholder="내일 예정 작업" /></Field>
      </Section>

      <Section n="03" title="투입 인력" badge={`${totalLabor}명`}>
        {draft.labor.map((l, i) => (
          <div key={i} style={S.lineItem}>
            <select style={{ ...S.input, flex: 1 }} value={l.trade} onChange={(e) => setLabor(i, "trade", e.target.value)}>{TRADES.map((t) => <option key={t}>{t}</option>)}</select>
            <input type="number" inputMode="numeric" style={{ ...S.input, width: 64 }} value={l.count} onChange={(e) => setLabor(i, "count", e.target.value)} placeholder="명" />
            <button style={S.delBtn} onClick={() => delLabor(i)} aria-label="삭제">×</button>
          </div>
        ))}
        <button style={S.addBtn} onClick={addLabor}>+ 직종 추가</button>
      </Section>

      <Section n="04" title="투입 장비">
        {draft.equipment.length === 0 && <p style={S.hint}>투입 장비가 있으면 추가하세요.</p>}
        {draft.equipment.map((e, i) => (
          <div key={i} style={S.lineItem}>
            <select style={{ ...S.input, flex: 1 }} value={e.name} onChange={(ev) => setEquip(i, "name", ev.target.value)}>{EQUIP.map((t) => <option key={t}>{t}</option>)}</select>
            <input type="number" inputMode="numeric" style={{ ...S.input, width: 64 }} value={e.count} onChange={(ev) => setEquip(i, "count", ev.target.value)} placeholder="대" />
            <button style={S.delBtn} onClick={() => delEquip(i)} aria-label="삭제">×</button>
          </div>
        ))}
        <button style={S.addBtn} onClick={addEquip}>+ 장비 추가</button>
      </Section>

      <Section n="05" title="현장 사진 · 사진대지" badge={draft.photos.length ? `${draft.photos.length}장` : ""}>
        <p style={S.hint}>사진에 공종·위치·내용을 적으면 그대로 사진대지가 됩니다. (촬영일자는 일보 날짜)</p>
        {draft.photos.map((p, i) => (
          <div key={i} style={S.photoEdit}>
            <div style={S.photoEditTop}>
              <img src={p.data} style={S.photoEditImg} alt={`현장 ${i + 1}`} />
              <button style={S.thumbDel} onClick={() => delPhoto(i)} aria-label="사진 삭제">×</button>
            </div>
            <div style={S.captionGrid}>
              <input style={S.capInput} value={p.work} onChange={(e) => setPhoto(i, "work", e.target.value)} placeholder="공종" />
              <input style={S.capInput} value={p.loc} onChange={(e) => setPhoto(i, "loc", e.target.value)} placeholder="촬영위치 / 부위" />
            </div>
            <input style={{ ...S.capInput, marginTop: 8 }} value={p.desc} onChange={(e) => setPhoto(i, "desc", e.target.value)} placeholder="작업내용 / 규격" />
          </div>
        ))}
        <label style={{ ...S.addBtn, display: "block", textAlign: "center", cursor: busy ? "wait" : "pointer" }}>
          {busy ? "사진 처리 중…" : "📷 사진 추가 (카메라 / 갤러리)"}
          <input type="file" accept="image/*" multiple capture="environment" style={{ display: "none" }} onChange={onPick} disabled={busy} />
        </label>
      </Section>

      <Section n="06" title="자재 · 안전 · 특이사항">
        <Field label="자재 반입"><textarea style={S.textarea} rows={2} value={draft.materials} onChange={(e) => up("materials", e.target.value)} placeholder="반입 자재 및 수량" /></Field>
        <Field label="안전 점검사항"><textarea style={S.textarea} rows={2} value={draft.safety} onChange={(e) => up("safety", e.target.value)} placeholder="안전교육 / 점검 내용" /></Field>
        <button style={{ ...S.incToggle, ...(draft.incident ? S.incOn : {}) }} onClick={() => up("incident", !draft.incident)}>
          <span style={{ ...S.incBox, ...(draft.incident ? S.incBoxOn : {}) }}>{draft.incident ? "✓" : ""}</span>오늘 재해(사고) 발생 — 무재해 카운터 초기화
        </button>
        <Field label="특이사항"><textarea style={S.textarea} rows={2} value={draft.notes} onChange={(e) => up("notes", e.target.value)} placeholder="민원, 사고 경위, 기타" /></Field>
        <Field label="작성자"><input style={S.input} value={draft.manager} onChange={(e) => up("manager", e.target.value)} placeholder="현장 관리자명" /></Field>
      </Section>

      <div style={S.formActions}>
        <button style={S.ghostBtn} onClick={onCancel}>취소</button>
        <button style={S.primaryBtn} onClick={onSave} disabled={busy}>일보 저장</button>
      </div>
    </div>
  );
}

// ─── 상세 ──
function DetailView({ r, onBack, onEdit, onDelete, onDup, onAlbum, onZoom }) {
  const total = r.labor.reduce((s, l) => s + (Number(l.count) || 0), 0);
  const [confirm, setConfirm] = useState(false);
  const [photos, setPhotos] = useState([]);

  useEffect(() => {
    (async () => {
      if (!r.photoCount) { setPhotos([]); return; }
      try { const p = await window.storage.get(`site-diary:photos:${r.id}`); if (p && p.value) setPhotos(JSON.parse(p.value).map(normPhoto)); }
      catch (e) { setPhotos([]); }
    })();
  }, [r.id, r.photoCount]);

  return (
    <div style={S.detail}>
      <button style={S.backBtn} onClick={onBack}>‹ 목록</button>
      <div style={{ ...S.docHead, borderTopColor: r.incident ? C.alert : C.hivis }}>
        <div style={S.docNoRow}><span className="mono" style={S.docNo}>No.{r.reportNo}</span><span style={S.docWeather}>{r.weather}{r.tempLow !== "" && r.tempHigh !== "" ? ` · ${r.tempLow}~${r.tempHigh}℃` : ""}</span></div>
        <div style={S.docDate}>{fmtDate(r.date)}</div>
        <div style={S.docSite}>{r.siteName || "현장명 미입력"}</div>
        <div style={S.docTags}>{r.workType && <span style={S.tag}>{r.workType}</span>}<span style={{ ...S.tag, background: C.ink, color: "#fff" }}>공정 {r.progress || 0}%</span>{r.incident && <span style={{ ...S.tag, background: C.alert, color: "#fff" }}>⚠ 재해 발생</span>}</div>
      </div>

      {photos.length > 0 && (
        <DBlock n="📷" title="현장 사진" badge={`${photos.length}장`}>
          <div style={S.thumbGrid}>
            {photos.map((p, i) => (
              <button key={i} style={S.thumbCellBtn} onClick={() => onZoom(p.data)}>
                <img src={p.data} style={S.thumb} alt={`현장 ${i + 1}`} />
                {(p.work || p.loc) && <span style={S.thumbCap}>{[p.work, p.loc].filter(Boolean).join(" · ")}</span>}
              </button>
            ))}
          </div>
          <button style={{ ...S.primaryBtn, width: "100%", marginTop: 4 }} onClick={onAlbum}>📋 사진대지 보기 · 인쇄</button>
        </DBlock>
      )}

      <DBlock n="02" title="작업 현황"><DText label="금일 작업" v={r.todayWork} /><DText label="명일 예정" v={r.tomorrowWork} /></DBlock>
      <DBlock n="03" title="투입 인력" badge={`총 ${total}명`}>
        {r.labor.filter((l) => l.count).length === 0 ? <p style={S.hint}>기록 없음</p> : (
          <table style={S.table}><tbody>{r.labor.filter((l) => l.count).map((l, i) => (<tr key={i}><td style={S.td}>{l.trade}</td><td style={{ ...S.td, ...S.tdNum }} className="mono">{l.count}명</td></tr>))}</tbody></table>
        )}
      </DBlock>
      {r.equipment.filter((e) => e.count).length > 0 && (
        <DBlock n="04" title="투입 장비"><table style={S.table}><tbody>{r.equipment.filter((e) => e.count).map((e, i) => (<tr key={i}><td style={S.td}>{e.name}</td><td style={{ ...S.td, ...S.tdNum }} className="mono">{e.count}대</td></tr>))}</tbody></table></DBlock>
      )}
      <DBlock n="05" title="자재 · 안전 · 특이사항"><DText label="자재 반입" v={r.materials} /><DText label="안전 점검" v={r.safety} /><DText label="특이사항" v={r.notes} alert={r.incident || !!r.notes} /></DBlock>
      {r.manager && (<div style={S.signRow}><span className="mono" style={{ color: C.concrete, fontSize: 12 }}>작성자</span><span style={S.signName}>{r.manager}</span></div>)}

      <button style={{ ...S.ghostBtn, width: "100%" }} onClick={onDup}>이 일보로 새로 작성</button>
      <div style={S.formActions}>
        {confirm ? (<><button style={S.ghostBtn} onClick={() => setConfirm(false)}>취소</button><button style={S.dangerBtn} onClick={onDelete}>삭제 확인</button></>)
          : (<><button style={S.dangerGhost} onClick={() => setConfirm(true)}>삭제</button><button style={S.primaryBtn} onClick={onEdit}>수정</button></>)}
      </div>
    </div>
  );
}

// ─── 사진대지 (인쇄용) ──
function AlbumView({ r, photos, onBack, onZoom }) {
  // 사진을 2장씩 묶어 페이지 구성
  const pages = [];
  for (let i = 0; i < photos.length; i += 2) pages.push(photos.slice(i, i + 2));
  return (
    <div style={S.album}>
      <div style={S.albumBar} className="screen">
        <button style={S.backBtn} onClick={onBack}>‹ 일보</button>
        <button style={S.printBtn} onClick={() => window.print()}>인쇄 / PDF 저장</button>
      </div>

      <div style={S.sheet} className="sheet">
        <div style={S.sheetHead}>
          <div style={S.sheetTitle}>사 진 대 지</div>
          <table style={S.sheetMeta}><tbody>
            <tr><th style={S.smTh}>공 사 명</th><td style={S.smTd}>{r.siteName || "—"}</td><th style={S.smTh}>일보번호</th><td style={S.smTd}>No.{r.reportNo}</td></tr>
            <tr><th style={S.smTh}>공      종</th><td style={S.smTd}>{r.workType || "—"}</td><th style={S.smTh}>작 성 일</th><td style={S.smTd}>{fmtDate(r.date)}</td></tr>
          </tbody></table>
        </div>

        {pages.map((pair, pi) => (
          <div key={pi} style={S.albumRow}>
            {pair.map((p, i) => (
              <div key={i} style={S.albumCell}>
                <button style={S.albumImgBtn} className="screen" onClick={() => onZoom(p.data)}><img src={p.data} style={S.albumImg} alt="현장" /></button>
                <img src={p.data} style={S.albumImgPrint} className="printonly" alt="현장" />
                <table style={S.capTable}><tbody>
                  <tr><th style={S.ctTh}>공 종</th><td style={S.ctTd}>{p.work || "—"}</td></tr>
                  <tr><th style={S.ctTh}>위 치</th><td style={S.ctTd}>{p.loc || "—"}</td></tr>
                  <tr><th style={S.ctTh}>촬영일</th><td style={S.ctTd}>{r.date.replaceAll("-", ".")}</td></tr>
                  <tr><th style={S.ctTh}>내 용</th><td style={S.ctTd}>{p.desc || "—"}</td></tr>
                </tbody></table>
              </div>
            ))}
            {pair.length === 1 && <div style={{ flex: 1 }} />}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── 소품 ──
function Section({ n, title, badge, children }) {
  return (<section style={S.section}><div style={S.secHead}><span className="mono" style={S.secNum}>{n}</span><span style={S.secTitle}>{title}</span>{badge && <span style={S.secBadge} className="mono">{badge}</span>}</div><div style={S.secBody}>{children}</div></section>);
}
function DBlock({ n, title, badge, children }) {
  return (<section style={S.dblock}><div style={S.secHead}><span className="mono" style={S.secNum}>{n}</span><span style={S.secTitle}>{title}</span>{badge && <span style={S.secBadge} className="mono">{badge}</span>}</div><div style={{ marginTop: 10 }}>{children}</div></section>);
}
function Field({ label, children }) { return <label style={S.fieldWrap}><span className="mono" style={S.fieldLabel}>{label}</span>{children}</label>; }
function Row({ children }) { return <div style={S.row}>{children}</div>; }
function DText({ label, v, alert }) {
  return (<div style={{ marginBottom: 12 }}><div className="mono" style={S.dLabel}>{label}</div><div style={{ ...S.dValue, ...(alert && v ? S.dAlert : {}) }}>{v || <span style={{ color: C.faint }}>—</span>}</div></div>);
}
function fmtDate(s) { const d = new Date(s); const days = ["일", "월", "화", "수", "목", "금", "토"]; return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()} (${days[d.getDay()]})`; }

// ─── styles ──
const S = {
  shell: { minHeight: "100vh", background: C.paper, fontFamily: "Pretendard, -apple-system, sans-serif", color: C.ink, maxWidth: 560, margin: "0 auto", paddingBottom: 40 },
  header: { position: "sticky", top: 0, zIndex: 10, background: C.ink },
  headerTop: { padding: "16px 20px 14px", display: "flex", alignItems: "baseline", gap: 12 },
  brandMark: { fontFamily: "'JetBrains Mono', monospace", fontSize: 11, letterSpacing: 2, color: C.hivis, textTransform: "uppercase" },
  brandTitle: { fontSize: 20, fontWeight: 800, color: "#fff", letterSpacing: -0.5 },
  tape: { height: 6, background: `repeating-linear-gradient(45deg, ${C.hivis} 0 14px, ${C.ink} 14px 28px)` },
  main: { padding: "20px 16px 0" },
  albumMain: { padding: 0 },

  board: { background: C.board, borderRadius: 8, padding: "20px 18px 16px", marginBottom: 16, border: "1px solid #2a2724", backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0)", backgroundSize: "6px 6px" },
  boardLabel: { display: "flex", alignItems: "center", gap: 7, fontSize: 11, letterSpacing: 2, color: "#9a948c", textTransform: "uppercase" },
  boardLed: { width: 8, height: 8, borderRadius: 999, background: "#3a3531", display: "inline-block" },
  boardNumWrap: { display: "flex", alignItems: "baseline", justifyContent: "center", gap: 8, padding: "6px 0 10px" },
  boardNum: { fontSize: 76, fontWeight: 700, lineHeight: 1, letterSpacing: 2, fontVariantNumeric: "tabular-nums" },
  boardUnit: { fontSize: 20, fontWeight: 700, color: "#7a746c" },
  boardStats: { display: "flex", alignItems: "center", justifyContent: "center", gap: 14, borderTop: "1px solid #2a2724", paddingTop: 12 },
  boardStat: { display: "flex", flexDirection: "column", alignItems: "center", gap: 2 },
  bsNum: { fontSize: 18, fontWeight: 700, color: "#e8e3da" },
  bsLab: { fontSize: 10, color: "#7a746c", letterSpacing: 1 },
  boardDiv: { width: 1, height: 24, background: "#2a2724" },

  actionRow: { display: "flex", gap: 10, marginBottom: 18 },
  listHead: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  listLabel: { fontSize: 12, color: C.concrete, letterSpacing: 1 },
  cardList: { display: "flex", flexDirection: "column", gap: 10 },
  recordCard: { textAlign: "left", background: C.card, border: `1px solid ${C.line}`, borderLeft: `4px solid ${C.hivis}`, borderRadius: 4, padding: "14px 16px", cursor: "pointer", width: "100%", font: "inherit", color: C.ink },
  recTop: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  recNo: { fontSize: 11, color: C.concrete, letterSpacing: 1 },
  recWeather: { fontSize: 12, color: C.concrete, fontWeight: 600 },
  recDate: { fontSize: 13, color: C.concrete, fontWeight: 600 },
  recSite: { fontSize: 17, fontWeight: 700, margin: "2px 0 8px", letterSpacing: -0.3 },
  recMeta: { display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.concrete },
  dot: { color: C.faint },
  incTag: { marginLeft: 4, fontSize: 10, fontWeight: 700, color: "#fff", background: C.alert, padding: "1px 6px", borderRadius: 3 },

  empty: { textAlign: "center", padding: "60px 20px", color: C.concrete },
  emptyMark: { fontSize: 40, color: C.line },

  form: { display: "flex", flexDirection: "column", gap: 14 },
  formStamp: { display: "flex", justifyContent: "space-between", alignItems: "center", border: `1.5px dashed ${C.concrete}`, borderRadius: 4, padding: "10px 14px", background: "#fffdf5" },
  stampNo: { fontSize: 16, fontWeight: 700, color: C.ink, letterSpacing: 1 },

  section: { background: C.card, border: `1px solid ${C.line}`, borderRadius: 6, overflow: "hidden" },
  secHead: { display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderBottom: `1px solid ${C.line}`, background: "#faf9f7" },
  secNum: { fontSize: 11, fontWeight: 700, color: C.ink, background: C.hivis, padding: "2px 6px", borderRadius: 3, letterSpacing: 0.5 },
  secTitle: { fontSize: 15, fontWeight: 700, letterSpacing: -0.3 },
  secBadge: { marginLeft: "auto", fontSize: 12, fontWeight: 700, color: C.concrete },
  secBody: { padding: 16, display: "flex", flexDirection: "column", gap: 12 },

  row: { display: "flex", gap: 10 },
  fieldWrap: { display: "flex", flexDirection: "column", gap: 5, flex: 1 },
  fieldLabel: { fontSize: 11, color: C.concrete, letterSpacing: 0.5, fontWeight: 600 },
  input: { border: `1px solid ${C.line}`, borderRadius: 4, padding: "9px 11px", fontSize: 15, fontFamily: "inherit", color: C.ink, background: "#fff", width: "100%", boxSizing: "border-box" },
  textarea: { border: `1px solid ${C.line}`, borderRadius: 4, padding: "9px 11px", fontSize: 15, fontFamily: "inherit", color: C.ink, background: "#fff", width: "100%", boxSizing: "border-box", resize: "vertical", lineHeight: 1.5 },

  lineItem: { display: "flex", gap: 8, alignItems: "center" },
  delBtn: { width: 32, height: 38, flexShrink: 0, border: `1px solid ${C.line}`, borderRadius: 4, background: "#fff", color: C.concrete, fontSize: 20, lineHeight: 1, cursor: "pointer" },
  addBtn: { border: `1.5px dashed ${C.line}`, borderRadius: 4, padding: "10px", background: "transparent", color: C.concrete, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" },
  hint: { fontSize: 13, color: C.faint, margin: 0, lineHeight: 1.5 },

  photoEdit: { border: `1px solid ${C.line}`, borderRadius: 6, padding: 10, background: "#fafaf9" },
  photoEditTop: { position: "relative", marginBottom: 10 },
  photoEditImg: { width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 4, display: "block" },
  captionGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 },
  capInput: { border: `1px solid ${C.line}`, borderRadius: 4, padding: "8px 10px", fontSize: 14, fontFamily: "inherit", color: C.ink, background: "#fff", width: "100%", boxSizing: "border-box" },

  thumbGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 12 },
  thumbCellBtn: { position: "relative", aspectRatio: "1", borderRadius: 4, overflow: "hidden", border: `1px solid ${C.line}`, padding: 0, cursor: "pointer", background: "none" },
  thumb: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  thumbCap: { position: "absolute", left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,.62)", color: "#fff", fontSize: 9, padding: "3px 4px", textAlign: "left", lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  thumbDel: { position: "absolute", top: 6, right: 6, width: 24, height: 24, borderRadius: 999, border: "none", background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 15, lineHeight: 1, cursor: "pointer" },

  incToggle: { display: "flex", alignItems: "center", gap: 10, padding: "11px 12px", border: `1px solid ${C.line}`, borderRadius: 4, background: "#fff", color: C.concrete, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", textAlign: "left" },
  incOn: { borderColor: C.alert, background: C.alertBg, color: C.alert },
  incBox: { width: 20, height: 20, flexShrink: 0, border: `1.5px solid ${C.line}`, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: "#fff", background: "#fff" },
  incBoxOn: { background: C.alert, borderColor: C.alert },

  formActions: { display: "flex", gap: 10, marginTop: 4 },
  primaryBtn: { flex: 1, background: C.ink, color: "#fff", border: "none", borderRadius: 4, padding: "12px 16px", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  ghostBtn: { flex: 1, background: "#fff", color: C.concrete, border: `1px solid ${C.line}`, borderRadius: 4, padding: "12px 16px", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  dangerBtn: { flex: 1, background: C.alert, color: "#fff", border: "none", borderRadius: 4, padding: "12px 16px", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  dangerGhost: { flex: 1, background: "#fff", color: C.alert, border: `1px solid ${C.alert}`, borderRadius: 4, padding: "12px 16px", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },

  detail: { display: "flex", flexDirection: "column", gap: 14, padding: "20px 16px 0" },
  backBtn: { alignSelf: "flex-start", background: "none", border: "none", color: C.concrete, fontSize: 14, fontWeight: 600, cursor: "pointer", padding: 0, fontFamily: "inherit" },
  docHead: { background: C.card, border: `1px solid ${C.line}`, borderTop: `4px solid ${C.hivis}`, borderRadius: 4, padding: "18px 18px 16px" },
  docNoRow: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  docNo: { fontSize: 13, fontWeight: 700, color: C.concrete, letterSpacing: 1 },
  docWeather: { fontSize: 13, color: C.concrete, fontWeight: 600 },
  docDate: { fontSize: 14, color: C.concrete, fontWeight: 600 },
  docSite: { fontSize: 22, fontWeight: 800, margin: "2px 0 12px", letterSpacing: -0.5 },
  docTags: { display: "flex", gap: 8, flexWrap: "wrap" },
  tag: { fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: C.paper, color: C.ink },

  dblock: { background: C.card, border: `1px solid ${C.line}`, borderRadius: 6, padding: 16 },
  dLabel: { fontSize: 11, color: C.concrete, letterSpacing: 0.5, fontWeight: 600, marginBottom: 3 },
  dValue: { fontSize: 15, lineHeight: 1.55, whiteSpace: "pre-wrap", color: C.ink },
  dAlert: { background: C.alertBg, color: C.alert, padding: "8px 10px", borderRadius: 4, borderLeft: `3px solid ${C.alert}` },

  table: { width: "100%", borderCollapse: "collapse" },
  td: { padding: "9px 4px", borderBottom: `1px solid ${C.line}`, fontSize: 14 },
  tdNum: { textAlign: "right", fontWeight: 700, width: 80, color: C.ink },
  signRow: { display: "flex", justifyContent: "flex-end", alignItems: "baseline", gap: 12, padding: "0 4px" },
  signName: { fontSize: 16, fontWeight: 700, borderBottom: `2px solid ${C.ink}`, paddingBottom: 2 },

  // 사진대지
  album: { background: "#5a5650", minHeight: "100vh" },
  albumBar: { position: "sticky", top: 0, zIndex: 10, background: C.ink, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px" },
  printBtn: { background: C.hivis, color: C.ink, border: "none", borderRadius: 4, padding: "9px 16px", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" },
  sheet: { background: "#fff", maxWidth: 800, margin: "16px auto", padding: "28px 26px", boxShadow: "0 4px 24px rgba(0,0,0,.3)" },
  sheetHead: { marginBottom: 18 },
  sheetTitle: { textAlign: "center", fontSize: 26, fontWeight: 800, letterSpacing: 8, marginBottom: 14, color: C.ink },
  sheetMeta: { width: "100%", borderCollapse: "collapse", border: `1px solid ${C.ink}` },
  smTh: { border: `1px solid ${C.ink}`, background: "#f0eeea", fontSize: 12, fontWeight: 700, padding: "7px 8px", width: "16%", whiteSpace: "nowrap", color: C.ink },
  smTd: { border: `1px solid ${C.ink}`, fontSize: 13, padding: "7px 10px", color: C.ink },
  albumRow: { display: "flex", gap: 16, marginBottom: 16 },
  albumCell: { flex: 1, minWidth: 0, border: `1px solid ${C.ink}`, padding: 8 },
  albumImgBtn: { display: "block", width: "100%", padding: 0, border: "none", background: "#eee", cursor: "zoom-in" },
  albumImg: { width: "100%", height: 220, objectFit: "cover", display: "block" },
  albumImgPrint: { width: "100%", height: 220, objectFit: "cover", display: "none" },
  capTable: { width: "100%", borderCollapse: "collapse", marginTop: 8 },
  ctTh: { border: `1px solid ${C.line}`, background: "#f6f5f2", fontSize: 11, fontWeight: 700, padding: "5px 6px", width: 48, whiteSpace: "nowrap", color: C.concrete, verticalAlign: "top" },
  ctTd: { border: `1px solid ${C.line}`, fontSize: 12, padding: "5px 8px", color: C.ink, lineHeight: 1.4 },

  lbWrap: { position: "fixed", inset: 0, background: "rgba(0,0,0,.9)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 20, cursor: "zoom-out" },
  lbImg: { maxWidth: "100%", maxHeight: "100%", borderRadius: 4 },
};

const CSS = `
@import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css');
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&display=swap');
* { -webkit-tap-highlight-color: transparent; }
.mono { font-family: 'JetBrains Mono', monospace; }
span.on { background: ${C.boardGlow} !important; box-shadow: 0 0 8px ${C.boardGlow}; animation: blink 2.4s infinite; }
@keyframes blink { 0%,92%,100% { opacity:1 } 95% { opacity:.35 } }
button.rec { transition: border-color .15s, transform .1s; }
button.rec:hover { border-left-color: ${C.ink}; }
button.rec:active { transform: scale(0.99); }
input:focus, select:focus, textarea:focus { outline: 2px solid ${C.hivis}; outline-offset: -1px; border-color: ${C.hivis}; }
button:focus-visible { outline: 2px solid ${C.hivis}; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { *, span.on { animation: none !important; transition: none !important; } }
@media print {
  .screen { display: none !important; }
  .printonly { display: block !important; }
  body { background: #fff !important; }
  .sheet { box-shadow: none !important; margin: 0 !important; max-width: none !important; padding: 0 !important; }
  .album { background: #fff !important; }
  .albumRow { page-break-inside: avoid; }
}
`;
