package service

import (
	"github.com/google/uuid"
	"strings"
	"testing"
)

func TestChatContext(t *testing.T) {
	l, b := setupAI(t)
	v, e := l.CreateDocument(DocWrite{Title: "title", Content: "前文选区后文", TagNames: []string{}}, nil)
	if e != nil {
		t.Fatal(e)
	}
	d := v.Document
	if _, e = l.Source(d.Id, 2); e == nil {
		t.Fatal("旧版本")
	}
	if _, e = b.Source(d.Id, 1); e == nil {
		t.Fatal("其他账户")
	}
	ask := Ask{uuid.New(), 1, "问题", QuestionContext{"selection", "选区"}}
	messages, e := ChatPrompt(d, ask, [][2]string{{"secret", "answer"}})
	if e != nil || len(messages) != 2 || strings.Contains(messages[1].Content, "前文") {
		t.Fatal(e)
	}
	for _, s := range []string{"", "伪造"} {
		ask.Context.Text = s
		if _, e = ChatPrompt(d, ask, nil); e == nil {
			t.Fatal("假选区")
		}
	}
	ask.Context = QuestionContext{Mode: "document"}
	d.Content = strings.Repeat("字", 32001)
	if _, e = ChatPrompt(d, ask, nil); e == nil {
		t.Fatal("超长")
	}
	for _, action := range []string{"recommend", "draft"} {
		if _, e = GeneratePrompt(d, action, "x", [2]string{}); e == nil {
			t.Fatal("超长")
		}
	}
}
