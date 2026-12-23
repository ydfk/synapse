package service

import (
	"testing"
	"time"
)

func TestSchedule(t *testing.T) {
	z, _ := time.LoadLocation("Asia/Shanghai")
	now := time.Date(2026, 12, 17, 10, 0, 0, 0, z)
	step := 0
	for _, want := range []string{"2026-12-18", "2026-12-21", "2026-12-28", "2027-01-12", "2027-01-27"} {
		s, e := ScheduleAt(now, z, step)
		if e != nil || s.Next.In(z).Format(time.DateOnly) != want || step == 0 && s.Next.Format(time.RFC3339) != "2026-12-17T16:00:00Z" {
			t.Fatal(s, e)
		}
		now = s.Next
		step = s.Step
	}
	s, _ := ScheduleAt(time.Date(2026, 12, 19, 16, 0, 0, 0, time.UTC), z, 1)
	if s.Day != "2026-12-20" || s.Next.In(z).Day() != 23 {
		t.Fatal(s)
	}
	for _, i := range []int{-1, 4} {
		if _, e := ScheduleAt(now, z, i); e == nil {
			t.Fatal(i)
		}
	}
}
