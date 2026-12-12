package view

import (
	"slices"

	"github.com/molnarroland/WorkLogger/internal/core"
)

// Day is one day of the month with its totals and states.
type Day struct {
	Day      string
	Expected int
	Label    string
	Absence  bool
	Logged   int
	// Short is the target left: Expected minus Logged, never below zero.
	Short int
	// Missing counts entries without a ticket; NoComment drafts still without their comment for Tempo.
	Missing, NoComment, Entries, Drafts int
	State                               DayState
	Progress                            Progress
	// AcceptsWork: entries may be dropped on it (not leave or a holiday). MoveTarget: it is offered in
	// "Move to…" (a workday that takes work).
	AcceptsWork, MoveTarget bool
	// PeriodIndex is the project period booking it, -1 for none.
	PeriodIndex int
	Parts       []Part
	// Sources is the logged time per source, largest first (no-ticket time counted with its source).
	Sources []SourceTotal
	// Next is the day after it in the review queue, wrapping; nil when nothing else is queued.
	Next *string
	// PrevDay and NextDay are the calendar neighbours.
	PrevDay, NextDay string
	// Top is the day's main work, for its card: the longest entry without a ticket when there is one, else the
	// ticket with the most time. Nil on a day without entries.
	Top *DayTop
}

// DayTop is a ticket (nil: none yet) with its time on the day and the text of its longest entry.
type DayTop struct {
	Key     *string
	Text    string
	Seconds int
}

// Summary is the month's totals.
type Summary struct {
	Logged, Expected int
	// Short is what is still to log this month: Expected minus Logged, never below zero.
	Short int
	// ToLog is logged but not in Tempo yet (drafts and reviewed).
	ToLog int
	// BarParts is the logged time per source, with the time without a ticket split off, last.
	BarParts []Part
}

// GroupKind is where a day stands on its way to Tempo.
type GroupKind string

const (
	// GroupInTempo: everything on the day is in Tempo. GroupReady: reviewed, but not all in Tempo yet.
	GroupInTempo GroupKind = "inTempo"
	GroupReady   GroupKind = "ready"
	// GroupDrafts: full, with drafts to review. GroupNoTicket: an entry has no ticket.
	GroupDrafts   GroupKind = "drafts"
	GroupNoTicket GroupKind = "noTicket"
	// GroupToFill: a past day short of time (empty or partly logged). GroupUpcoming: a day to come, not full yet.
	GroupToFill   GroupKind = "toFill"
	GroupUpcoming GroupKind = "upcoming"
)

// MonthGroup is the days that stand at the same point. Seconds is what the group is about: the time logged; for
// GroupNoTicket the time without a ticket; for GroupToFill and GroupUpcoming the time still to log.
type MonthGroup struct {
	Kind    GroupKind
	Days    []string
	Seconds int
}

// Month is everything the month's screens show.
type Month struct {
	Month, Today, CurrentMonth string
	From, To, Prev, Next       string
	// OpenDay is where the Days view opens: the first queued day, else today when it is in the month, else the
	// first. AnchorDay is the Week view's: today when in the month, else the first.
	OpenDay, AnchorDay string
	Weeks              [][]string
	Days               []Day
	Entries            []Entry
	Summary            Summary
	// Groups has every day with work, or that should have some, in exactly one group, in the order from done to
	// still to come; groups without days are left out.
	Groups []MonthGroup
	// Attention: past days short of time, and any day with an entry without a ticket. Drafts: full days with
	// drafts left. Queue: the order "Mark reviewed and go to next" walks, attention first.
	Attention, Drafts, Queue []string
	Tickets                  []TicketGroup
	TempoProgress            TempoProgress
	// Reports are the Totals page's groups for each period.
	Reports map[Period][]ReportGroup
	// Exports is what the export sheet sends for each setting of its switches.
	Exports     []ExportChoice
	NeedsTicket int
}

// MonthInput is what a month view is built from. Info has every day of the month; InTempo holds the
// "KEY|day" ticket-days Tempo already has.
type MonthInput struct {
	Month    string
	Today    string
	Days     core.Days
	Info     []DayInfo
	Worklogs []core.Worklog
	InTempo  map[string]bool
	Periods  []core.ProjectPeriod
	// Planned is Tempo Planner's time by "KEY|day" (seconds; may be nil).
	Planned map[string]int
}

// BuildMonth computes the month view.
func BuildMonth(in MonthInput) Month {
	from, to, _ := in.Days.Month(in.Month)
	m := Month{
		Month: in.Month, Today: in.Today, CurrentMonth: in.Today[:7], From: from, To: to,
		Prev: ShiftMonth(in.Days, in.Month, -1), Next: ShiftMonth(in.Days, in.Month, 1),
		Weeks: WeeksOfMonth(in.Days, in.Month), Days: []Day{}, Entries: []Entry{},
		Attention: []string{}, Drafts: []string{}, Queue: []string{},
	}
	logs := slices.Clone(in.Worklogs)
	slices.SortStableFunc(logs, func(a, b core.Worklog) int { return a.Start.Compare(b.Start) })
	for _, w := range logs {
		e := NewEntry(w, in.InTempo, in.Days)
		if e.NeedsIssue {
			m.NeedsTicket++
			e.PlanIssue = PlanIssue(in.Planned, w.Day)
		}
		m.Entries = append(m.Entries, e)
	}

	info := slices.Clone(in.Info)
	slices.SortFunc(info, func(a, b DayInfo) int { return compare(a.Day, b.Day) })
	byDay := ByDay(logs)
	for _, d := range info {
		day := TriageDay(d, byDay[d.Day], in.Today)
		day.PeriodIndex = PeriodIndex(in.Periods, d.Day)
		m.Days = append(m.Days, day)
		switch day.State {
		case StateEmpty, StatePartial, StateNoTicket:
			m.Attention = append(m.Attention, d.Day)
		case StateDraft:
			m.Drafts = append(m.Drafts, d.Day)
		}
	}
	m.Queue = append(append(m.Queue, m.Attention...), m.Drafts...)
	for i := range m.Days {
		m.Days[i].Next = NextInQueue(m.Queue, m.Days[i].Day)
		m.Days[i].PrevDay, m.Days[i].NextDay = in.Days.Shift(m.Days[i].Day, -1), in.Days.Shift(m.Days[i].Day, 1)
	}
	m.AnchorDay = from
	if from <= in.Today && in.Today <= to {
		m.AnchorDay = in.Today
	}
	m.OpenDay = m.AnchorDay
	if len(m.Queue) > 0 {
		m.OpenDay = m.Queue[0]
	}
	m.Summary = summarize(m.Days, logs, in.InTempo)
	m.Groups = monthGroups(m.Days, m.Entries)
	m.Tickets = TicketGroups(logs, in.InTempo, in.Planned)
	m.TempoProgress = TempoProgressOf(m.Tickets)
	m.Exports = ExportChoices(logs)
	m.Reports = map[Period][]ReportGroup{}
	for _, p := range []Period{PeriodDay, PeriodWeek, PeriodMonth} {
		m.Reports[p] = Report(in.Days, logs, p)
	}
	return m
}

// TriageDay totals one day's entries (sorted by start) against its target and classifies it.
func TriageDay(info DayInfo, logs []core.Worklog, today string) Day {
	d := Day{
		Day: info.Day, Expected: info.Expected, Label: info.Label, Absence: info.Absence,
		Logged: core.TotalDuration(logs), Entries: len(logs), AcceptsWork: !info.Absence, PeriodIndex: -1,
		Parts: BarParts(logs), Sources: TotalsBySource(logs),
	}
	if d.Sources == nil {
		d.Sources = []SourceTotal{}
	}
	d.Short = max(0, d.Expected-d.Logged)
	d.MoveTarget = d.AcceptsWork && d.Expected > 0
	d.Top = topOf(logs)
	for _, w := range logs {
		if w.NeedsIssue() {
			d.Missing++
		}
		if NeedsComment(w) {
			d.NoComment++
		}
		if w.Status == core.StatusDraft {
			d.Drafts++
		}
	}
	d.State = stateOf(d, today)
	d.Progress = DayProgress(d.Logged, d.Expected, d.Absence, d.Day > today)
	return d
}

func stateOf(d Day, today string) DayState {
	switch {
	case d.Absence:
		return StateAbsence
	case d.Missing > 0:
		return StateNoTicket
	case d.Expected == 0 && d.Logged == 0:
		return StateFree
	case d.Logged < d.Expected && d.Day > today:
		return StateUpcoming
	case d.Logged < d.Expected && d.Logged == 0:
		return StateEmpty
	case d.Logged < d.Expected:
		return StatePartial
	case d.Drafts > 0:
		return StateDraft
	}
	return StateDone
}

// NextInQueue is the day after day in the queue, wrapping; nil when the queue is empty or only holds day.
func NextInQueue(queue []string, day string) *string {
	var first *string
	for _, d := range queue {
		if d == day {
			continue
		}
		if first == nil {
			first = core.Ptr(d)
		}
		if d > day {
			return core.Ptr(d)
		}
	}
	return first
}

// topOf is a day's main work (Day.Top).
func topOf(logs []core.Worklog) *DayTop {
	byKey := map[string]*DayTop{}
	longest := map[string]int{}
	var top *DayTop
	for _, w := range logs {
		key := ""
		if !w.NeedsIssue() && w.IssueKey != nil {
			key = *w.IssueKey
		}
		t := byKey[key]
		if t == nil {
			t = &DayTop{}
			if key != "" {
				t.Key = core.Ptr(key)
			}
			byKey[key] = t
		}
		t.Seconds += w.Duration
		if t.Text == "" || w.Duration > longest[key] {
			longest[key], t.Text = w.Duration, w.TempoText()
		}
		if top == nil || (top.Key != nil && (t.Key == nil || t.Seconds > top.Seconds)) {
			top = t
		}
	}
	return top
}

func monthGroups(days []Day, entries []Entry) []MonthGroup {
	waiting := map[string]bool{} // days with an entry that isn't in Tempo
	for _, e := range entries {
		if !e.InTempo {
			waiting[e.Day] = true
		}
	}
	groups := []MonthGroup{
		{Kind: GroupInTempo},
		{Kind: GroupReady},
		{Kind: GroupDrafts},
		{Kind: GroupNoTicket},
		{Kind: GroupToFill},
		{Kind: GroupUpcoming},
	}
	for _, d := range days {
		kind, seconds := groupOf(d, waiting[d.Day])
		for i := range groups {
			if groups[i].Kind == kind {
				groups[i].Days = append(groups[i].Days, d.Day)
				groups[i].Seconds += seconds
			}
		}
	}
	return slices.DeleteFunc(groups, func(g MonthGroup) bool { return len(g.Days) == 0 })
}

// groupOf is a day's group and its share of the group's Seconds; none for a day with nothing to log.
func groupOf(d Day, waiting bool) (GroupKind, int) {
	switch {
	case d.Missing > 0:
		missing := 0
		for _, p := range d.Parts {
			if p.Kind == PartNoTicket {
				missing += p.Seconds
			}
		}
		return GroupNoTicket, missing
	case d.State == StateEmpty || d.State == StatePartial:
		return GroupToFill, d.Short
	case d.State == StateUpcoming:
		return GroupUpcoming, d.Short
	case d.Entries == 0:
		return "", 0
	case d.Drafts > 0:
		return GroupDrafts, d.Logged
	case waiting:
		return GroupReady, d.Logged
	}
	return GroupInTempo, d.Logged
}

func summarize(days []Day, logs []core.Worklog, inTempo map[string]bool) Summary {
	s := Summary{Logged: core.TotalDuration(logs), BarParts: BarParts(logs)}
	for _, d := range days {
		s.Expected += d.Expected
	}
	for _, w := range logs {
		if !isInTempo(w, inTempo) {
			s.ToLog += w.Duration
		}
	}
	s.Short = max(0, s.Expected-s.Logged)
	return s
}

func compare(a, b string) int {
	switch {
	case a < b:
		return -1
	case a > b:
		return 1
	}
	return 0
}
