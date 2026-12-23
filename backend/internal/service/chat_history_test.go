package service

import (
	"github.com/google/uuid"
	a "go-fiber-starter/internal/model/assistant"
	"testing"
)

func TestHistory(t *testing.T) {
	l, b := setupAI(t)
	v, _ := l.CreateDocument(DocWrite{Title: "test", TagNames: []string{}}, nil)
	id := v.Document.Id
	ask := Ask{uuid.New(), 1, "q", QuestionContext{Mode: "document"}}
	l.DB.Exec("CREATE TRIGGER broken BEFORE INSERT ON chat_messages WHEN new.role='assistant' BEGIN SELECT RAISE(ABORT,'test'); END")
	if _, e := l.SaveTurn(id, ask, "m", "answer"); e == nil {
		t.Fatal("应失败")
	}
	l.DB.Exec("DROP TRIGGER broken")
	if _, e := l.SaveTurn(id, ask, "m", "answer"); e != nil {
		t.Fatal(e)
	}
	if _, e := l.SaveTurn(id, ask, "m", "answer"); e == nil {
		t.Fatal("重复轮次")
	}
	ask.TurnID = uuid.New()
	l.SaveTurn(id, ask, "m", "2")
	turns, n, e := l.Turns(id, 2, 1, nil)
	if e != nil || n != 2 || len(turns) != 1 || turns[0].Answer.Content != "answer" {
		t.Fatal(n, e)
	}
	if _, _, e = b.Turns(id, 1, 1, nil); e == nil {
		t.Fatal("越权")
	}
	l.DeleteDocument(id, 1)
	var count int64
	l.DB.Model(&a.ChatMessage{}).Count(&count)
	if count != 0 {
		t.Fatal(count)
	}
}
