package service

import (
	"github.com/google/uuid"
	"strings"
	"testing"
)

func TestKnowledgeInput(t *testing.T) {
	for _, s := range []string{" ", "a\nb", strings.Repeat("中", 81)} {
		if _, e := cleanName(s, 80); e == nil {
			t.Fatal(s)
		}
	}
	tags, e := cleanTags([]string{" Vue ", "vue", "C#", "中文"})
	if e != nil || len(tags) != 3 {
		t.Fatal(tags)
	}
	if s, e := cleanContent("a\r\n"); s != "a\n" || e != nil {
		t.Fatal(s)
	}
	for _, s := range []string{"\x00", strings.Repeat("a", 524289)} {
		if _, e := cleanContent(s); e == nil {
			t.Fatal("正文")
		}
	}
	id := uuid.NewString()
	if _, e := ParseTags(id + "," + id); e == nil {
		t.Fatal("重复标签")
	}
	if _, e := PageOffset(0, 100); e == nil {
		t.Fatal("分页")
	}
}
