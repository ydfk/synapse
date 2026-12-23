package service

import (
	"github.com/google/uuid"
	"strings"
	"unicode"
	"unicode/utf8"
)

type Failure struct {
	Status         int
	Code, Detail   string
	CurrentVersion int64
}

func (f *Failure) Error() string { return f.Detail }
func Fail(status int, code, detail string) *Failure {
	return &Failure{Status: status, Code: code, Detail: detail}
}
func invalid() *Failure { return Fail(422, "validation_failed", "请检查输入内容与长度") }
func conflict(v int64) *Failure {
	return &Failure{409, "version_conflict", "内容已更新，请比较后再保存", v}
}
func cleanName(raw string, max int) (string, error) {
	s := strings.TrimSpace(raw)
	if s == "" || utf8.RuneCountInString(s) > max || strings.IndexFunc(raw, unicode.IsControl) >= 0 {
		return "", invalid()
	}
	return s, nil
}
func cleanContent(s string) (string, error) {
	s = strings.ReplaceAll(strings.ReplaceAll(s, "\r\n", "\n"), "\r", "\n")
	if len(s) > 512<<10 {
		return "", Fail(413, "too_large", "正文超过 512 KiB")
	}
	if strings.ContainsRune(s, 0) {
		return "", invalid()
	}
	return s, nil
}
func cleanTags(names []string) ([]string, error) {
	if names == nil || len(names) > 20 {
		return nil, invalid()
	}
	out := []string{}
	seen := map[string]bool{}
	for _, raw := range names {
		name, e := cleanName(raw, 32)
		if e != nil {
			return nil, e
		}
		key := strings.ToLower(name)
		if !seen[key] {
			seen[key] = true
			out = append(out, name)
		}
	}
	return out, nil
}
func PageOffset(page, size int) (int, error) {
	if size < 1 || size > 100 || page < 1 || page-1 > int(^uint(0)>>1)/size {
		return 0, invalid()
	}
	return (page - 1) * size, nil
}
func ParseTags(raw string) ([]uuid.UUID, error) {
	ids := []uuid.UUID{}
	if raw == "" {
		return ids, nil
	}
	seen := map[uuid.UUID]bool{}
	for _, s := range strings.Split(raw, ",") {
		id, e := uuid.Parse(s)
		if e != nil || len(s) != 36 || seen[id] || len(ids) == 20 {
			return nil, invalid()
		}
		seen[id] = true
		ids = append(ids, id)
	}
	return ids, nil
}
