package db

import (
	"go-fiber-starter/internal/model/assistant"
	"go-fiber-starter/internal/model/knowledge"
	"go-fiber-starter/internal/model/study"
	model "go-fiber-starter/internal/model/user"
)

// autoMigrate 自动迁移数据库表
func autoMigrate() error {
	return DB.AutoMigrate(
		&model.User{},
		&knowledge.Folder{}, &knowledge.Tag{}, &knowledge.Document{}, &knowledge.DocumentTag{}, &knowledge.Asset{}, &knowledge.DocumentLink{}, &study.ReviewLog{}, &assistant.AppSetting{}, &assistant.ChatMessage{},
	)
}
