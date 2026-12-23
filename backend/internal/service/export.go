package service

import (
	"fmt"
	"github.com/google/uuid"
	"net/url"
	"strings"
	"unicode"
)

func DownloadName(title string, id uuid.UUID, ext string) string {
	safe := strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || strings.ContainsRune("/\\:*\"<>?|", r) {
			return '-'
		}
		return r
	}, title)
	safe = strings.Trim(safe, " .")
	base := strings.ToUpper(strings.Split(safe, ".")[0])
	if safe == "" || base == "CON" || base == "PRN" || base == "AUX" || base == "NUL" || strings.HasPrefix(base, "COM") || strings.HasPrefix(base, "LPT") {
		safe = id.String()
	}
	for len(safe) > 220 {
		r := []rune(safe)
		safe = string(r[:len(r)-1])
	}
	return fmt.Sprintf("attachment; filename=\"document-%s.%s\"; filename*=UTF-8''%s.%s", id, ext, url.PathEscape(safe), ext)
}
