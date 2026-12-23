package service

import (
	"testing"
	"time"
)

func TestReviewCAS(t *testing.T) {
	l, _, now := reviewSetup(t)
	v, _ := l.CreateDocument(DocWrite{Title: "A", TagNames: []string{}}, nil)
	d := v.Document
	first, _, e := l.Review(d.Id, ReviewInput{"mastered", 1}, false, now, time.UTC)
	if e != nil || first.ReviewVersion != 2 || first.LastReviewAt != nil || !first.NextReviewAt.Equal(d.NextReviewAt) {
		t.Fatal(e)
	}
	submit := func() error { _, _, err := l.Review(d.Id, ReviewInput{"fuzzy", 2}, true, now, time.UTC); return err }
	l.DB.Exec("CREATE TRIGGER broken BEFORE INSERT ON review_logs BEGIN SELECT RAISE(ABORT,'test'); END")
	if submit() == nil {
		t.Fatal("应回滚")
	}
	l.DB.Exec("DROP TRIGGER broken")
	after, _ := l.GetDocument(d.Id)
	if !after.Document.NextReviewAt.Equal(d.NextReviewAt) {
		t.Fatal("未回滚")
	}
	results := make(chan error, 2)
	for range 2 {
		go func() { results <- submit() }()
	}
	if (<-results == nil) == (<-results == nil) {
		t.Fatal("并发提交")
	}
	logs, count, e := l.ReviewHistory(d.Id, 1, 20)
	after, _ = l.GetDocument(d.Id)
	if e != nil || count != 1 || logs[0].IntervalDays != 1 || after.Document.Version != 1 || !after.Document.UpdatedAt.Equal(d.UpdatedAt) || after.Document.ReviewVersion != 3 {
		t.Fatal(count, e)
	}
}
