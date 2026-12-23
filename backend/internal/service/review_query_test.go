package service

import (
	s "go-fiber-starter/internal/model/study"
	"testing"
	"time"
)

func reviewSetup(t *testing.T) (Library, Library, time.Time) {
	a, b := libraries(t)
	if e := a.DB.AutoMigrate(&s.ReviewLog{}); e != nil {
		t.Fatal(e)
	}
	return a, b, time.Date(2030, 12, 17, 0, 0, 0, 0, time.UTC)
}
func TestQueue(t *testing.T) {
	a, b, now := reviewSetup(t)
	for _, offset := range []int{-1, 0, 86399, 86400} {
		v, e := a.CreateDocument(DocWrite{Title: "A", TagNames: []string{}}, nil)
		if e != nil {
			t.Fatal(e)
		}
		a.DB.Model(&v.Document).UpdateColumn("next_review_at", now.Add(time.Duration(offset)*time.Second))
		if _, _, e = b.ReviewHistory(v.Document.Id, 1, 20); e == nil {
			t.Fatal("跨用户")
		}
	}
	out, e := a.Due(now, time.UTC, 3, 1)
	if e != nil || out.Total != 3 || out.Overdue != 1 || len(out.Items) != 1 || !out.Items[0].Document.NextReviewAt.Equal(now.Add(86399*time.Second)) {
		t.Fatal(out, e)
	}
	if p, e := b.Due(now, time.UTC, 1, 20); e != nil || p.Total != 0 {
		t.Fatal(e)
	}
}
