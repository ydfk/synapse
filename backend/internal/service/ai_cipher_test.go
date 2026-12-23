package service

import (
	"encoding/base64"
	"github.com/google/uuid"
	"strings"
	"testing"
)

func master(v string) string { return base64.StdEncoding.EncodeToString([]byte(strings.Repeat(v, 32))) }
func TestCipher(t *testing.T) {
	id := uuid.New()
	m := master("a")
	a, e := encryptKey(m, id, "url", "sample")
	if e != nil {
		t.Fatal(e)
	}
	b, _ := encryptKey(m, id, "url", "sample")
	if a == b {
		t.Fatal("随机数重复")
	}
	if s, e := decryptKey(m, id, "url", a); s != "sample" || e != nil {
		t.Fatal(e)
	}
	if _, err := keyCipher(""); err == nil {
		t.Fatal("空配置")
	}
	for _, x := range []struct {
		m      string
		id     uuid.UUID
		url, s string
	}{{m, id, "url", a + "A"}, {m, uuid.New(), "url", a}, {m, id, "other", a}, {master("b"), id, "url", a}} {
		if _, e := decryptKey(x.m, x.id, x.url, x.s); e == nil {
			t.Fatal("解密应失败")
		}
	}
}
