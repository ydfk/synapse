package common

import (
	"context"
	"errors"
	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
	"go-fiber-starter/internal/api/auth"
	"go-fiber-starter/pkg/db"
	"gorm.io/gorm"
)

func OwnerID(ctx context.Context) (uuid.UUID, error) {
	raw, _ := auth.UserIDFromContext(ctx)
	return verifyOwner(raw)
}
func verifyOwner(raw string) (uuid.UUID, error) {
	id, err := uuid.Parse(raw)
	if err != nil {
		return uuid.Nil, huma.Error401Unauthorized("认证信息无效")
	}
	_, err = db.GetUserById(id.String())
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return uuid.Nil, huma.Error401Unauthorized("账户不存在")
	}
	if err != nil {
		return uuid.Nil, huma.Error500InternalServerError("查询账户失败")
	}
	return id, nil
}
