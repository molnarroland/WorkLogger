package app

import (
	"strings"
	"testing"

	"github.com/molnarroland/WorkLogger/internal/core"

	ts "github.com/molnarroland/WorkLogger/internal/testsupport"
)

// The backend enforces what the menus only hide (RELEASE_REVIEW B5).
func TestRulesTheBackendEnforces(t *testing.T) {
	s, _ := newService(t)
	add := func(day string, tempoID *int64, status core.Status) WorklogDTO {
		w := core.Worklog{Day: day, Start: ts.At(day, "09:00"), Duration: 3600, IssueKey: core.Ptr("PROJ-1"), Source: core.SourceManual, Status: status, TempoID: tempoID, Comment: "x"}
		id, err := s.Store.InsertWorklog(w)
		must(t, err)
		w.ID = id
		return s.worklogDTO(w)
	}
	sent := add("2026-03-03", core.Ptr[int64](42), core.StatusExported)
	byHand := add("2026-03-04", nil, core.StatusExported)
	draft := add("2026-03-05", nil, core.StatusDraft)

	t.Run("an entry sent to Tempo can't be deleted, alone or in a batch", func(t *testing.T) {
		if err := s.DeleteWorklog(sent.ID); err != errSent {
			t.Errorf("delete: %v", err)
		}
		if err := s.DeleteWorklogs([]int64{draft.ID, sent.ID}); err != errSent {
			t.Errorf("batch: %v", err)
		}
		if _, err := s.one(draft.ID); err != nil {
			t.Error("a refused batch removed nothing")
		}
	})
	t.Run("an entry sent to Tempo keeps its time, ticket and status", func(t *testing.T) {
		w := sent
		w.Duration = 1800
		if _, err := s.UpdateWorklog(w); err != errSent {
			t.Errorf("duration: %v", err)
		}
		w = sent
		w.Status = string(core.StatusReviewed)
		if _, err := s.UpdateWorklog(w); err != errSent {
			t.Errorf("status: %v", err)
		}
		w = sent
		w.Locked = !w.Locked
		w.Description = "note"
		if _, err := s.UpdateWorklog(w); err != nil {
			t.Errorf("lock and note may change: %v", err)
		}
	})
	t.Run("an entry ticked off by hand stays editable", func(t *testing.T) {
		w := byHand
		w.Status = string(core.StatusReviewed)
		if _, err := s.UpdateWorklog(w); err != nil {
			t.Error(err)
		}
	})
	t.Run("the start must be on the entry's day", func(t *testing.T) {
		w := draft
		w.Start = rfc(ts.At("2026-03-06", "09:00"))
		if _, err := s.UpdateWorklog(w); err == nil || !strings.Contains(err.Error(), "not on") {
			t.Errorf("got %v", err)
		}
	})
	t.Run("deleting a missing entry is an error", func(t *testing.T) {
		if err := s.DeleteWorklog(99999); err == nil {
			t.Error("no error")
		}
	})
	t.Run("a period can't end before it starts", func(t *testing.T) {
		st := s.Settings()
		st.Periods = []core.ProjectPeriod{{ID: "p", Title: "Backwards", IssueKey: "PROJ-1", From: "2026-03-10", To: "2026-03-01"}}
		if _, err := s.SaveSettings(st); err == nil {
			t.Error("saved")
		}
	})
}

func TestReviewedTakesTheDescriptionAsTheComment(t *testing.T) {
	s, _ := newService(t)
	day := "2026-03-03"
	ins := func(desc, comment string) int64 {
		id, err := s.Store.InsertWorklog(core.Worklog{Day: day, Start: ts.At(day, "09:00"), Duration: 600, Source: core.SourceManual, Status: core.StatusDraft, Description: desc, Comment: comment})
		must(t, err)
		return id
	}
	plain := ins(" Fix rounding ", "")
	kept := ins("Generated", "My own words")
	blank := ins("  ", "")
	check := func(when string, status core.Status, want map[int64]string) {
		t.Helper()
		for id, comment := range want {
			w, err := s.one(id)
			must(t, err)
			if w.Comment != comment || w.Status != status {
				t.Errorf("%s: %d is %s with comment %q, want %s with %q", when, id, w.Status, w.Comment, status, comment)
			}
		}
	}
	if err := s.SetStatus([]int64{plain, kept, blank}, "reviewed"); err == nil {
		t.Error("an entry with neither a comment nor a description was marked reviewed")
	}
	check("refused", core.StatusDraft, map[int64]string{plain: "", kept: "My own words", blank: ""})
	must(t, s.SetStatus([]int64{plain, blank}, "draft"))
	check("back to draft", core.StatusDraft, map[int64]string{plain: "", blank: ""})
	must(t, s.SetStatus([]int64{plain, kept}, "reviewed"))
	check("reviewed", core.StatusReviewed, map[int64]string{plain: "Fix rounding", kept: "My own words"})
	if w, _ := s.one(plain); !w.Locked {
		t.Error("a reviewed entry locks")
	}
}

func TestWeekCrossesTheMonthEnd(t *testing.T) {
	s, _ := newService(t)
	w, err := s.Week("2026-03-31") // Tuesday; the week runs to Sunday 5 April
	must(t, err)
	if len(w.Days) != 7 || w.Days[0].Day != "2026-03-30" || w.Days[6].Day != "2026-04-05" || w.Month != "2026-04" {
		t.Errorf("week: %s–%s, month %s", w.Days[0].Day, w.Days[6].Day, w.Month)
	}
}

func TestSetDurationParsesWhatWasTyped(t *testing.T) {
	s, _ := newService(t)
	w, err := s.AddWorklog("2026-03-03")
	must(t, err)
	got, err := s.SetDuration(w.ID, " 1,5h ")
	must(t, err)
	if got.Duration != 5400 || !got.Locked {
		t.Errorf("%+v", got)
	}
	if _, err := s.SetDuration(w.ID, "soon"); err == nil {
		t.Error("accepted")
	}
}

func TestLogMeeting(t *testing.T) {
	s, _ := newService(t)
	day := "2026-03-03"
	must(t, s.update(func(st *core.Settings) {
		st.Modules = append(st.Modules, core.ModuleCalendar)
		st.MeetingRules = []core.MeetingRule{{ID: "m", Contains: "planning", IssueKey: "TEAM-7"}}
	}))
	start, end := s.Days.Bounds(day)
	must(t, s.Store.SyncMeetings(start, end, map[string]bool{"c": true}, map[string]bool{"c": true}, []core.Meeting{
		{ID: "plan", CalendarID: "c", Title: "Sprint planning", Start: ts.At(day, "09:15"), End: ts.At(day, "10:15")},
		{ID: "off", CalendarID: "c", Title: "Optional", Start: ts.At(day, "12:00"), End: ts.At(day, "12:30"), Skipped: true},
	}))
	work, err := s.Store.InsertWorklog(core.Worklog{Day: day, Start: ts.At(day, "09:15"), Duration: 4 * 3600, Source: core.SourceGit, Status: core.StatusDraft})
	must(t, err)
	unlogged := func() map[string]bool {
		got, err := s.Meetings(day, day)
		must(t, err)
		out := map[string]bool{}
		for _, m := range got.Meetings {
			out[m.ID] = m.Unlogged
		}
		return out
	}
	if u := unlogged(); !u["plan"] || u["off"] {
		t.Errorf("before: %v", u)
	}
	// A day that is all in Tempo is closed.
	must(t, s.SetEntered([]int64{work}, true))
	if u := unlogged(); u["plan"] {
		t.Error("a day in Tempo offers its meeting")
	}
	must(t, s.SetEntered([]int64{work}, false))
	// Logging it twice makes one entry and takes its time once.
	must(t, s.LogMeeting("plan"))
	must(t, s.LogMeeting("plan"))
	if u := unlogged(); u["plan"] {
		t.Errorf("after: %v", u)
	}
	logs, err := s.Store.WorklogsOn(day)
	must(t, err)
	if len(logs) != 2 || core.TotalDuration(logs) != 4*3600 {
		t.Fatalf("%d entries, %d seconds", len(logs), core.TotalDuration(logs))
	}
	for _, w := range logs {
		if w.ID == work {
			if w.Duration != 3*3600 || !w.Start.Equal(ts.At(day, "10:15")) {
				t.Errorf("work: %+v", w)
			}
		} else if str(w.IssueKey) != "TEAM-7" || !w.Locked || w.Status != core.StatusDraft {
			t.Errorf("meeting: %+v", w)
		}
	}
	if err := s.LogMeeting("gone"); err == nil {
		t.Error("a missing meeting is logged")
	}
}
