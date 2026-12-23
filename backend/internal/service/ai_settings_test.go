package service

import (
	"encoding/json"
	a "go-fiber-starter/internal/model/assistant"
	"go-fiber-starter/pkg/config"
	"strings"
	"testing"
)

const testBase = "https://example.org/v1"

func setupAI(t *testing.T) (Library, Library) {
	l, b := libraries(t)
	if e := l.DB.AutoMigrate(&a.AppSetting{}, &a.ChatMessage{}); e != nil {
		t.Fatal(e)
	}
	old := config.Current.AI
	t.Cleanup(func() { config.Current.AI = old })
	config.Current.AI.MasterKey = master("a")
	config.Current.AI.AllowedBaseURLs = []string{testBase, testBase + "/other"}
	return l, b
}
func TestSettings(t *testing.T) {
	l, b := setupAI(t)
	secret := "sensitive-sentinel"
	in := SettingsWrite{0, testBase, "demo", "replace", &secret}
	s, e := l.SaveSettings(in)
	if e != nil || !s.HasAPIKey {
		t.Fatal(e)
	}
	raw, _ := json.Marshal(s)
	row, _ := l.setting()
	if strings.Contains(string(raw), secret) || strings.Contains(row.KeyCipher, secret) {
		t.Fatal("泄露")
	}
	if _, e = l.SaveSettings(in); e == nil {
		t.Fatal("冲突")
	}
	other, _ := b.Settings()
	if other.HasAPIKey {
		t.Fatal("越权")
	}
	in = SettingsWrite{1, testBase, "new", "keep", nil}
	if s, e = l.SaveSettings(in); e != nil || s.Version != 2 || s.ModelName != "new" {
		t.Fatal(e)
	}
	in.BaseURL += "/other"
	in.Version = 2
	if _, e = l.SaveSettings(in); e == nil {
		t.Fatal("换域")
	}
	config.Current.AI.MasterKey = ""
	in.KeyAction = "clear"
	if s, e = l.SaveSettings(in); e != nil || s.HasAPIKey {
		t.Fatal(e)
	}
}
