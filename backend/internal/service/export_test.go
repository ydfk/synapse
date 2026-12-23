package service

import (
	"github.com/google/uuid"
	"strings"
	"testing"
)

func TestDownloadName(t *testing.T) {
	for _, s := range []string{"a/b", "知识点", "\r\nX", "CON"} {
		name := DownloadName(s, uuid.New(), "md")
		if strings.ContainsAny(name, "/\r\n") || !strings.Contains(name, "filename*=") || strings.Contains(name, "CON.md") {
			t.Fatal(name)
		}
	}
}
