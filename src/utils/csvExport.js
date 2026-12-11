import { countryOf } from '../hooks/useGame.js';
import { JOURNEY_STOPS, getRatingLevel } from '../data/erasmusGames.js';
import { scheduleSlotKey } from '../firebase/schedule.js';
import { tally } from './oscar.js';

/**
 * Escapes a single CSV cell cleanly for Excel/Google Sheets, neutralizing
 * spreadsheet formula prefixes on non-numeric strings.
 */
function csvCell(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    return Number.isFinite(val) ? String(val) : '';
  }
  let s = String(val);
  // Protect against CSV formula injection on text values (keep plain negative numbers intact)
  if (/^[=+@]/.test(s) || (/^-/.test(s) && !/^-\d+(\.\d+)?$/.test(s))) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildCsvContent(headers = [], rows = []) {
  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((r) => r.map(csvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadCsv(filename, headers, rows) {
  const content = buildCsvContent(headers, rows);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 500);
}

const dateSlug = () => new Date().toISOString().slice(0, 10);

export function exportLeaderboardCsv(users = [], submissions = []) {
  const approvedByUser = new Map();
  (submissions || []).forEach((s) => {
    if (s?.status === 'approved' && s.userId) {
      approvedByUser.set(s.userId, (approvedByUser.get(s.userId) || 0) + 1);
    }
  });

  const headers = [
    'Rank',
    'Name',
    'Country',
    'Email',
    'Status',
    'Registered',
    'Hub Points (PTS)',
    'Outfit Coins',
    'Approved Missions',
    'Privacy Mode',
  ];

  const rows = (users || []).map((u, idx) => [
    idx + 1,
    u.name || '',
    countryOf(u) || '',
    u.email || '',
    u.isDemo ? 'Demo' : u.fromProject === false ? 'Outside Project' : 'Project Participant',
    u.registered ? 'Yes' : 'No',
    typeof u.score === 'number' && Number.isFinite(u.score) ? u.score : String(u.score ?? 0),
    typeof u.game2048Points === 'number' ? u.game2048Points : 0,
    approvedByUser.get(u.id) || 0,
    u.leaderboardBlur || 'none',
  ]);

  downloadCsv(`hub-leaderboard-${dateSlug()}.csv`, headers, rows);
}

export function exportScheduleAttendanceCsv(schedule, scheduleAttendance = {}, users = []) {
  const days = Array.isArray(schedule?.days) ? schedule.days : [];
  const trackedSlots = [];
  days.forEach((d) => {
    (d.slots || []).forEach((s) => {
      const key = scheduleSlotKey(d.id, s.id);
      const map = scheduleAttendance?.[key];
      const hasRecords = map && typeof map === 'object' && Object.keys(map).length > 0;
      if (s.attendanceEnabled || hasRecords) {
        trackedSlots.push({
          key,
          label: `${d.dayLabel || ''} (${d.dateLabel || ''}) ${s.time || ''} — ${s.title}`.trim(),
        });
      }
    });
  });

  const projectUsers = (users || []).filter((u) => !u.isDemo);
  const headers = [
    'Participant',
    'Country',
    'Email',
    'Present Count',
    'Late Count',
    'Absent Count',
    'Attendance Rate (%)',
    'Attendance PTS Earned',
    ...trackedSlots.map((s) => s.label),
  ];

  const rows = projectUsers.map((u) => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let pts = 0;
    const statuses = trackedSlots.map((slot) => {
      const rec = scheduleAttendance?.[slot.key]?.[u.id];
      if (!rec?.status) return '—';
      if (rec.status === 'present') {
        present += 1;
        pts += Number(rec.pts) || 0;
        return 'Present';
      }
      if (rec.status === 'late') {
        late += 1;
        return 'Late';
      }
      if (rec.status === 'absent') {
        absent += 1;
        return 'Absent';
      }
      return rec.status;
    });
    const denom = trackedSlots.length;
    const rate = denom > 0 ? Math.round((present / denom) * 100) : 0;
    return [
      u.name || '',
      countryOf(u) || '',
      u.email || '',
      present,
      late,
      absent,
      rate,
      pts,
      ...statuses,
    ];
  });

  downloadCsv(`schedule-attendance-${dateSlug()}.csv`, headers, rows);
}

export function exportOscarCsv({ questions = [], teams = [], votes = [], users = [] }) {
  const nameOf = (id) => users.find((u) => u.id === id)?.name || 'Unknown';
  const teamTitleById = new Map((teams || []).map((t) => [t.id, t.title || 'Untitled Film']));

  const optionLabel = (q, val) => {
    if (!val) return '';
    if (q.target === 'text') return String(val);
    if (String(val).includes('|')) {
      const [tid, uid] = String(val).split('|');
      return `${nameOf(uid)} (${teamTitleById.get(tid) || 'Crew'})`;
    }
    return teamTitleById.get(val) || String(val);
  };

  // Section 1: Summary tally
  const summaryResults = tally(questions, teams, votes, nameOf);
  const rows = [];
  rows.push(['=== SUMMARY RESULTS ===', '', '', '', '']);
  rows.push(['Question', 'Type', 'Winner / Candidate', 'Votes', 'Share (%)']);
  summaryResults.forEach(({ q, rows: optRows, texts }) => {
    if (q.target === 'text') {
      if (texts.length === 0) {
        rows.push([q.title, 'Text', '(no answers)', 0, '']);
      } else {
        texts.forEach((txt) => rows.push([q.title, 'Text', txt, 1, '']));
      }
    } else if (optRows.length === 0) {
      rows.push([q.title, q.target, '(no nominees)', 0, 0]);
    } else {
      optRows.forEach((r) => {
        rows.push([q.title, q.target, `${r.label}${r.sub ? ` (${r.sub})` : ''}`, r.count, r.pct]);
      });
    }
  });

  rows.push(['', '', '', '', '']);
  rows.push(['=== INDIVIDUAL BALLOTS ===', '', '', '', '']);
  const ballotHeader = ['Voter', 'Country', ...questions.map((q) => q.title)];
  rows.push(ballotHeader);

  (votes || []).forEach((v) => {
    const voter = users.find((u) => u.id === (v.userId || v.id));
    rows.push([
      voter?.name || v.userId || v.id || 'Participant',
      voter ? countryOf(voter) : '',
      ...questions.map((q) => optionLabel(q, v.answers?.[q.id])),
    ]);
  });

  downloadCsv(`oscar-night-results-${dateSlug()}.csv`, ['Section / Info', 'Detail 1', 'Detail 2', 'Detail 3', 'Detail 4'], rows);
}

export function exportYouthpassCsv(users = [], progressMap = new Map()) {
  const headers = [
    'Participant',
    'Country',
    'Email',
    'Status',
    'Youthpass Total (/100)',
    'Level',
    'Blocks Started (/9)',
    'Total Attempts',
    ...JOURNEY_STOPS.map((s) => `${s.id}. ${s.competenceLabel} — ${s.title} (/${s.maxPoints})`),
  ];

  const rows = (users || [])
    .filter((u) => !u.isDemo)
    .map((u) => {
      const p = progressMap instanceof Map ? progressMap.get(u.id) : progressMap?.[u.id];
      const games = p?.games || {};
      const totalEarned = Math.min(
        100,
        JOURNEY_STOPS.reduce((sum, s) => sum + (Number(games[s.id]?.best) || 0), 0) || Number(p?.totalEarned) || 0,
      );
      const playedStops = JOURNEY_STOPS.filter((s) => (Number(games[s.id]?.attempts) || 0) > 0).length;
      const totalAttempts = JOURNEY_STOPS.reduce((sum, s) => sum + (Number(games[s.id]?.attempts) || 0), 0);
      const level = getRatingLevel(totalEarned).title;
      return [
        u.name || '',
        countryOf(u) || '',
        u.email || '',
        u.fromProject === false ? 'Outside Project' : 'Project Participant',
        totalEarned,
        level,
        playedStops,
        totalAttempts,
        ...JOURNEY_STOPS.map((s) => Number(games[s.id]?.best) || 0),
      ];
    });

  downloadCsv(`youthpass-erasmus-results-${dateSlug()}.csv`, headers, rows);
}
