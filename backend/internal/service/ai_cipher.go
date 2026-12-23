package service

import (
	"crypto/aes"
	"crypto/cipher"
	"encoding/base64"
	"github.com/google/uuid"
	"strings"
)

func unavailable() *Failure { return Fail(503, "ai_unavailable", "请检查服务端 AI 加密配置") }
func keyCipher(master string) (cipher.AEAD, error) {
	raw, e := base64.StdEncoding.Strict().DecodeString(master)
	if e != nil || len(raw) != 32 {
		return nil, unavailable()
	}
	block, e := aes.NewCipher(raw)
	if e != nil {
		return nil, unavailable()
	}
	return cipher.NewGCMWithRandomNonce(block)
}
func encryptKey(master string, id uuid.UUID, base, key string) (string, error) {
	a, e := keyCipher(master)
	if e != nil {
		return "", e
	}
	return "v1." + base64.StdEncoding.EncodeToString(a.Seal(nil, nil, []byte(key), []byte(id.String()+"|"+base))), nil
}
func decryptKey(master string, id uuid.UUID, base, sealed string) (string, error) {
	a, e := keyCipher(master)
	if e != nil {
		return "", e
	}
	s, ok := strings.CutPrefix(sealed, "v1.")
	if !ok {
		return "", unavailable()
	}
	raw, e := base64.StdEncoding.Strict().DecodeString(s)
	if e != nil {
		return "", unavailable()
	}
	key, e := a.Open(nil, nil, raw, []byte(id.String()+"|"+base))
	if e != nil {
		return "", unavailable()
	}
	return string(key), nil
}
