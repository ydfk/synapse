package service

import (
	"errors"
	a "go-fiber-starter/internal/model/assistant"
	"go-fiber-starter/pkg/config"
	"gorm.io/gorm"
	"strings"
)

type Settings struct {
	Version         int64    `json:"version"`
	BaseURL         string   `json:"baseUrl"`
	ModelName       string   `json:"modelName"`
	HasAPIKey       bool     `json:"hasApiKey"`
	EncryptionReady bool     `json:"encryptionReady"`
	AllowedBaseURLs []string `json:"allowedBaseUrls"`
}
type SettingsWrite struct {
	Version   int64   `json:"version" minimum:"0"`
	BaseURL   string  `json:"baseUrl" maxLength:"512" minLength:"1"`
	ModelName string  `json:"modelName" minLength:"1" maxLength:"128"`
	KeyAction string  `json:"keyAction" enum:"keep,replace,clear"`
	APIKey    *string `json:"apiKey,omitempty" minLength:"1" maxLength:"4096" writeOnly:"true"`
}

func (l Library) setting() (a.AppSetting, error) {
	var row a.AppSetting
	e := l.DB.Where("owner_id=?", l.Owner).First(&row).Error
	if errors.Is(e, gorm.ErrRecordNotFound) {
		return a.AppSetting{OwnerID: l.Owner}, nil
	}
	return row, e
}
func (l Library) Settings() (Settings, error) {
	row, e := l.setting()
	if e != nil {
		return Settings{}, e
	}
	cfg := config.Current.AI
	_, err := keyCipher(cfg.MasterKey)
	allowed := []string{}
	for _, v := range cfg.AllowedBaseURLs {
		if url, e := allowedBase(v, cfg.AllowedBaseURLs); e == nil {
			allowed = append(allowed, url)
		}
	}
	return Settings{row.Version, row.BaseURL, row.ModelName, row.KeyCipher != "", err == nil, allowed}, nil
}
func (l Library) SaveSettings(in SettingsWrite) (Settings, error) {
	cfg := config.Current.AI
	base, e := allowedBase(in.BaseURL, cfg.AllowedBaseURLs)
	if e != nil {
		return Settings{}, e
	}
	model, e := cleanName(in.ModelName, 128)
	if e != nil {
		return Settings{}, e
	}
	row, e := l.setting()
	if e != nil {
		return Settings{}, e
	}
	if row.Version != in.Version {
		return Settings{}, conflict(row.Version)
	}
	if row.Version == 0 && in.KeyAction != "replace" || in.KeyAction != "replace" && in.APIKey != nil {
		return Settings{}, invalid()
	}
	switch in.KeyAction {
	case "replace":
		if in.APIKey == nil || strings.TrimSpace(*in.APIKey) == "" || strings.ContainsAny(*in.APIKey, "\r\n") || len(*in.APIKey) > 4096 {
			return Settings{}, invalid()
		}
		row.KeyCipher, e = encryptKey(cfg.MasterKey, l.Owner, base, *in.APIKey)
		if e != nil {
			return Settings{}, e
		}
	case "keep":
		if base != row.BaseURL {
			return Settings{}, invalid()
		}
		if _, e = keyCipher(cfg.MasterKey); e != nil {
			return Settings{}, e
		}
	case "clear":
		row.KeyCipher = ""
	default:
		return Settings{}, invalid()
	}
	row.BaseURL = base
	row.ModelName = model
	row.Version++
	if in.Version == 0 {
		e = l.DB.Create(&row).Error
		if errors.Is(e, gorm.ErrDuplicatedKey) {
			return Settings{}, conflict(1)
		}
	} else {
		r := l.DB.Model(&row).Where("owner_id=? AND version=?", l.Owner, in.Version).Select("BaseURL", "ModelName", "KeyCipher", "Version", "UpdatedAt").Updates(&row)
		e = r.Error
		if e == nil && r.RowsAffected != 1 {
			return Settings{}, conflict(row.Version)
		}
	}
	if e != nil {
		return Settings{}, e
	}
	return l.Settings()
}
