import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import Api from "../api/client";
import { toast, ToastContainer } from "../hooks/useToast.jsx";

/* ==========================================================
 * Страница анализа коммуникаций (изолированность пользователей)
 * Данные: GET /api/v1/analysis/isolation (доступно только админу)
 * ========================================================== */

const DEFAULT_DAYS = 30;
const DEFAULT_WINDOW = 7;

const CRITERIA = [
    ["criterion_c1", "К1", "Дефицит исходящей инициативы"],
    ["criterion_c2", "К2", "Асимметрия направленности контактов"],
    ["criterion_c3", "К3", "Временная фрагментация"],
    ["criterion_c4", "К4", "Периферийность в графе"],
];

const SORT_OPTIONS = [
    ["score-desc", "Риск: по убыванию"],
    ["score-asc", "Риск: по возрастанию"],
    ["silence-desc", "Пауза молчания: сначала большие"],
    ["name-asc", "ФИО: А → Я"],
];

const fmtDateTime = (raw) => {
    if (!raw) return "—";
    const d = new Date(raw);
    if (isNaN(d)) return String(raw);
    return d.toLocaleString("ru-RU", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const fmtDays = (value) => {
    const n = Number(value);
    if (!isFinite(n)) return "—";
    return `${n.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} дн.`;
};

const shortId = (id) => {
    const s = String(id || "");
    return s.length > 8 ? `${s.slice(0, 8)}…` : s || "—";
};

export default function AnalysisPage() {
    /* доступ: страница для администраторов */
    if (!Api.getAccessToken()) return <Navigate to="/login" replace />;
    const admin = Api.isAdmin();

    const [days, setDays] = useState(DEFAULT_DAYS);
    const [windowDays, setWindowDays] = useState(DEFAULT_WINDOW);

    const [state, setState] = useState(admin ? "loading" : "idle"); // loading | ready | error
    const [error, setError] = useState("");
    const [data, setData] = useState(null);

    const [query, setQuery] = useState("");
    const [onlyIsolated, setOnlyIsolated] = useState(false);
    const [sort, setSort] = useState("score-desc");
    const [expanded, setExpanded] = useState(null); // user_id раскрытой карточки

    const runAnalysis = useCallback(async () => {
        setState("loading");
        setError("");
        try {
            const payload = await Api.getCommunicationIsolation(days, windowDays);
            setData(payload);
            setState("ready");
        } catch (err) {
            setError(err?.message || "Не удалось выполнить анализ");
            setState("error");
        }
    }, [days, windowDays]);

    useEffect(() => {
        if (admin) runAnalysis();
    }, [admin]); // eslint-disable-line react-hooks/exhaustive-deps

    const users = data?.users || [];

    /* имена подтягиваем поиском по ФИО — здесь используем то, что отдаёт API */
    const visibleUsers = useMemo(() => {
        const needle = query.trim().toLowerCase();
        let list = users.filter((u) => {
            if (onlyIsolated && !u.isolated) return false;
            if (!needle) return true;
            const label = (u.name || u.full_name || u.user_id || "").toLowerCase();
            return label.includes(needle);
        });
        list = [...list].sort((a, b) => {
            switch (sort) {
                case "score-asc": return a.score - b.score;
                case "silence-desc": return (b.max_silence_days || 0) - (a.max_silence_days || 0);
                case "name-asc": return String(a.name || a.user_id).localeCompare(String(b.name || b.user_id), "ru");
                default: return b.score - a.score;
            }
        });
        return list;
    }, [users, query, onlyIsolated, sort]);

    const stats = useMemo(() => {
        const isolated = users.filter((u) => u.isolated);
        const bots = users.filter((u) => u.is_bot);
        const avg = users.length ? users.reduce((sum, u) => sum + u.score, 0) / users.length : 0;
        const critical = isolated.filter((u) => u.score > 0.74).length;
        return { total: users.length, isolated: isolated.length, bots: bots.length, avg, critical };
    }, [users]);

    const exportCsv = () => {
        if (!visibleUsers.length) {
            toast("Нечего выгружать — список пуст", "info");
            return;
        }
        const headers = [
            "user_id", "score", "isolated", "is_bot",
            "c1", "c2", "c3", "c4",
            "f1", "f2", "f3", "f4",
            "personal_in_weight", "personal_out_weight", "mutual_partners",
            "max_silence_days", "last_seen_gap_days", "reasons",
        ];
        const rows = visibleUsers.map((u) => headers.map((h) => {
            let value;
            if (h === "reasons") value = (u.reasons || []).join(" | ");
            else if (h.startsWith("criterion_")) value = u[h] ? 1 : 0;
            else value = u[h];
            const s = String(value ?? "");
            return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        }).join(";"));
        const blob = new Blob(["\uFEFF" + [headers.join(";"), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `isolation_${days}d.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleLogout = () => Api.redirectToLogin();

    const riskLevel = (user) => {
        if (user.isolated) return "high";
        if (user.score >= 0.5) return "medium";
        return "low";
    };

    return (
        <div className="analysis">
            <ToastContainer />
            <header className="analysis-topbar">
                <div className="brand">
                    <div className="brand-logo">A</div>
                    <span>Анализ коммуникаций</span>
                </div>
                <nav className="analysis-nav">
                    <Link className="analysis-nav-link" to="/">💬 Чаты</Link>
                    <button type="button" className="icon-btn icon-btn--ghost" title="Выйти" onClick={handleLogout}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                            <polyline points="16 17 21 12 16 7" />
                            <line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                    </button>
                </nav>
            </header>

            <main className="analysis-body">
                {!admin && (
                    <section className="analysis-card analysis-forbidden">
                        <h1>Требуется роль администратора</h1>
                        <p>Инструмент анализа коммуникаций доступен только администраторам.</p>
                        <Link className="btn btn-primary" to="/">Вернуться к чатам</Link>
                    </section>
                )}

                {admin && (
                    <>
                        <section className="analysis-card">
                            <form
                                className="analysis-filters"
                                onSubmit={(event) => { event.preventDefault(); runAnalysis(); }}
                            >
                                <div className="field">
                                    <label htmlFor="an-days">Период наблюдения</label>
                                    <select
                                        id="an-days"
                                        className="form-select"
                                        value={days}
                                        onChange={(e) => setDays(Number(e.target.value))}
                                    >
                                        {[7, 14, 30, 60, 90, 180, 365].map((d) => (
                                            <option key={d} value={d}>Последние {d} дн.</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="field">
                                    <label htmlFor="an-window">Скользящее окно</label>
                                    <select
                                        id="an-window"
                                        className="form-select"
                                        value={windowDays}
                                        onChange={(e) => setWindowDays(Number(e.target.value))}
                                    >
                                        {[3, 5, 7, 14, 30].map((d) => (
                                            <option key={d} value={d}>{d} дн.</option>
                                        ))}
                                    </select>
                                </div>
                                <button type="submit" className="btn btn-primary" disabled={state === "loading"}>
                                    {state === "loading" ? "Анализируем…" : "Проанализировать"}
                                </button>
                            </form>

                            {data && state === "ready" && (
                                <p className="analysis-period">
                                    Период: {fmtDateTime(data.period_start)} — {fmtDateTime(data.period_end)} · окно {data.window_days} дн.
                                </p>
                            )}
                        </section>

                        {state === "loading" && (
                            <section className="analysis-card analysis-status">
                                <span className="spinner"></span> Выполняется расчёт изолированности…
                            </section>
                        )}

                        {state === "error" && (
                            <section className="analysis-card analysis-status analysis-error">
                                <div>{error}</div>
                                <button type="button" className="btn btn-sm btn-outline-primary mt-2" onClick={runAnalysis}>
                                    Повторить
                                </button>
                            </section>
                        )}

                        {state === "ready" && (
                            <>
                                <section className="analysis-stats">
                                    <div className="stat">
                                        <span className="stat-value">{stats.total}</span>
                                        <span className="stat-label">Пользователей в графе</span>
                                    </div>
                                    <div className="stat stat--danger">
                                        <span className="stat-value">{stats.isolated}</span>
                                        <span className="stat-label">Признаки изоляции</span>
                                    </div>
                                    <div className="stat stat--warn">
                                        <span className="stat-value">{stats.critical}</span>
                                        <span className="stat-label">Высокий риск (≥ 0.75)</span>
                                    </div>
                                    <div className="stat">
                                        <span className="stat-value">{stats.avg.toFixed(2)}</span>
                                        <span className="stat-label">Средний индекс риска</span>
                                    </div>
                                    <div className="stat">
                                        <span className="stat-value">{stats.bots}</span>
                                        <span className="stat-label">Распознано ботов/каналов</span>
                                    </div>
                                </section>

                                <section className="analysis-card">
                                    <div className="analysis-toolbar">
                                        <input
                                            type="search"
                                            className="form-control"
                                            placeholder="Фильтр по имени или ID…"
                                            value={query}
                                            onChange={(e) => setQuery(e.target.value)}
                                        />
                                        <select className="form-select form-select--sm" value={sort} onChange={(e) => setSort(e.target.value)}>
                                            {SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                        </select>
                                        <label className="check">
                                            <input type="checkbox" checked={onlyIsolated} onChange={(e) => setOnlyIsolated(e.target.checked)} />
                                            Только изолированные
                                        </label>
                                        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={exportCsv}>
                                            ⤓ CSV
                                        </button>
                                    </div>

                                    {visibleUsers.length === 0 ? (
                                        <div className="analysis-empty">
                                            {users.length ? "Под текущие фильтры никто не подходит." : "За выбранный период коммуникаций не найдено."}
                                        </div>
                                    ) : (
                                        <div className="table-wrap">
                                            <table className="table analysis-table align-middle">
                                                <thead>
                                                    <tr>
                                                        <th>Пользователь</th>
                                                        <th>Риск</th>
                                                        <th>Критерии</th>
                                                        <th>Личные входящие / исходящие</th>
                                                        <th>Взаимные партнёры</th>
                                                        <th>Макс. пауза</th>
                                                        <th>Молчит с</th>
                                                        <th></th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {visibleUsers.map((user) => {
                                                        const level = riskLevel(user);
                                                        const open = expanded === user.user_id;
                                                        return (
                                                            <FragmentRow
                                                                key={user.user_id}
                                                                user={user}
                                                                level={level}
                                                                open={open}
                                                                onToggle={() => setExpanded(open ? null : user.user_id)}
                                                            />
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </section>
                            </>
                        )}
                    </>
                )}
            </main>
        </div>
    );
}

function FragmentRow({ user, level, open, onToggle }) {
    const name = user.name || user.full_name || `Пользователь ${shortId(user.user_id)}`;
    return (
        <>
            <tr className={"analysis-row" + (user.isolated ? " is-isolated" : "")}>
                <td>
                    <div className="cell-user">
                        <span className="cell-user-name">{name}</span>
                        <span className="cell-user-id" title={user.user_id}>{shortId(user.user_id)}</span>
                        {user.is_bot && <span className="badge bg-secondary">бот</span>}
                    </div>
                </td>
                <td>
                    <div className="risk">
                        <div className="risk-bar">
                            <div className={"risk-fill risk-fill--" + level} style={{ width: `${Math.round(Math.min(user.score, 1) * 100)}%` }} />
                        </div>
                        <span className="risk-value">{user.score.toFixed(2)}</span>
                    </div>
                </td>
                <td>
                    <div className="criteria">
                        {CRITERIA.map(([key, code, title]) => (
                            <span
                                key={key}
                                className={"crit" + (user[key] ? " crit--on" : "")}
                                title={`${code}: ${title}`}
                            >
                                {code}
                            </span>
                        ))}
                    </div>
                </td>
                <td className="mono">{user.personal_in_weight} / {user.personal_out_weight}</td>
                <td className="mono">{user.mutual_partners}</td>
                <td className="mono">{fmtDays(user.max_silence_days)}</td>
                <td className="mono">{fmtDays(user.last_seen_gap_days)}</td>
                <td className="text-end">
                    <button type="button" className="btn btn-sm btn-outline-primary" onClick={onToggle}>
                        {open ? "Свернуть" : "Детали"}
                    </button>
                </td>
            </tr>
            {open && (
                <tr className="analysis-details-row">
                    <td colSpan={8}>
                        <div className="analysis-details">
                            <div>
                                <h6>Выполнение критериев</h6>
                                <ul className="details-list">
                                    {CRITERIA.map(([key, code, title]) => (
                                        <li key={key}>
                                            <span className={user[key] ? "mark mark--bad" : "mark mark--ok"}>{user[key] ? "✕" : "✓"}</span>
                                            {" "}{code} · {title}
                                            <span className="muted"> — f = {(user["f" + code.slice(1)] ?? 0).toFixed(2)}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <div>
                                <h6>Интерпретация алгоритма</h6>
                                {user.reasons && user.reasons.length ? (
                                    <ul className="details-list">
                                        {user.reasons.map((reason, index) => <li key={index}>{reason}</li>)}
                                    </ul>
                                ) : (
                                    <p className="muted mb-0">Замечаний нет — паттернов изоляции не обнаружено.</p>
                                )}
                            </div>
                        </div>
                    </td>
                </tr>
            )}
        </>
    );
}
