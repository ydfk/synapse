package study

import (
	"go-fiber-starter/internal/api/common"
	s "go-fiber-starter/internal/model/study"
	"go-fiber-starter/internal/service"
)

func (h handlers) due(l service.Library, in *common.Pagination) (*DueOutput, error) {
	page, e := l.Due(h.now(), h.zone, in.Page, in.PageSize)
	if e != nil {
		return nil, e
	}
	out := &DueOutput{}
	b := &out.Body
	b.Page = common.Page[DueItem]{Page: in.Page, PageSize: in.PageSize, Total: page.Total, Items: []DueItem{}}
	b.Today = page.Schedule.Day
	b.Timezone = h.zone.String()
	b.OverdueCount = page.Overdue
	for _, item := range page.Items {
		b.Items = append(b.Items, DueItem{common.Summarize(item), item.Document.NextReviewAt.Before(page.Schedule.Start)})
	}
	return out, nil
}
func entry(log s.ReviewLog) LogEntry {
	return LogEntry{log.Id, log.DocumentID, log.ReviewDay, log.ReviewedAt.UTC(), log.Mastery, log.IntervalDays, log.StepAfter, log.NextReviewAt.UTC()}
}
func (h handlers) mastery(l service.Library, in *ReviewInput) (*MasteryOutput, error) {
	d, _, e := l.Review(in.ID, in.Body, false, h.now(), h.zone)
	return &MasteryOutput{common.Summarize(service.DocumentView{Document: d}).ReviewState}, e
}
func (h handlers) complete(l service.Library, in *ReviewInput) (*CompleteOutput, error) {
	d, log, e := l.Review(in.ID, in.Body, true, h.now(), h.zone)
	out := &CompleteOutput{}
	out.Body.Review = common.Summarize(service.DocumentView{Document: d}).ReviewState
	out.Body.Log = entry(log)
	return out, e
}
func history(l service.Library, in *HistoryInput) (*HistoryOutput, error) {
	rows, n, e := l.ReviewHistory(in.ID, in.Page, in.PageSize)
	page := common.Page[LogEntry]{Page: in.Page, PageSize: in.PageSize, Total: n, Items: []LogEntry{}}
	for _, log := range rows {
		page.Items = append(page.Items, entry(log))
	}
	return &HistoryOutput{page}, e
}
