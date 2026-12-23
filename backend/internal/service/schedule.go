package service

import (
	"errors"
	"time"
)

type Schedule struct {
	Start, End, Next time.Time
	Day              string
	Days, Step       int
}

func ScheduleAt(now time.Time, zone *time.Location, step int) (Schedule, error) {
	if zone == nil || step < 0 || step > 3 {
		return Schedule{}, errors.New("复习参数无效")
	}
	y, m, d := now.In(zone).Date()
	start := time.Date(y, m, d, 0, 0, 0, 0, zone)
	days := [...]int{1, 3, 7, 15}[step]
	return Schedule{start.UTC(), start.AddDate(0, 0, 1).UTC(), start.AddDate(0, 0, days).UTC(), start.Format(time.DateOnly), days, min(step+1, 3)}, nil
}
