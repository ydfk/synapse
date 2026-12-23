package service

import (
	"bytes"
	"errors"
	"github.com/google/uuid"
	k "go-fiber-starter/internal/model/knowledge"
	"go-fiber-starter/pkg/logger"
	"gorm.io/gorm"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const uploadRoot = "data/uploads"
const MaxImage = 5 << 20

func storageName(key string) bool {
	ext := filepath.Ext(key)
	if ext != ".png" && ext != ".jpg" {
		return false
	}
	id, e := uuid.Parse(strings.TrimSuffix(key, ext))
	return e == nil && key == id.String()+ext
}
func assetPath(a k.Asset) string { return filepath.Join(uploadRoot, a.OwnerID.String(), a.StorageKey) }
func removeAsset(a k.Asset) {
	if !storageName(a.StorageKey) {
		return
	}
	if e := os.Remove(assetPath(a)); e != nil && !os.IsNotExist(e) {
		logger.Warn("附件删除失败，将在启动时重试")
	}
}
func (l Library) StoreImage(doc uuid.UUID, mime string, src io.Reader) (k.Asset, error) {
	a := k.Asset{OwnerID: l.Owner, DocumentID: doc}
	if e := l.DB.Select("id").First(&k.Document{}, "id=? AND owner_id=?", doc, l.Owner).Error; e != nil {
		return a, e
	}
	raw, e := io.ReadAll(io.LimitReader(src, MaxImage+1))
	if e != nil {
		return a, e
	}
	if len(raw) > MaxImage {
		return a, Fail(413, "too_large", "图片不能超过 5 MiB")
	}
	if len(raw) == 0 {
		return a, invalid()
	}
	a.MimeType = http.DetectContentType(raw)
	ext := map[string]string{"image/png": ".png", "image/jpeg": ".jpg"}[a.MimeType]
	if ext == "" || mime != a.MimeType {
		return a, Fail(415, "unsupported_media", "请上传真实 PNG 或 JPEG 图片")
	}
	c, _, e := image.DecodeConfig(bytes.NewReader(raw))
	if e != nil || c.Width <= 0 || c.Height <= 0 || c.Width > 16000000/c.Height {
		return a, invalid()
	}
	if _, _, e = image.Decode(bytes.NewReader(raw)); e != nil {
		return a, invalid()
	}
	a.Width = c.Width
	a.Height = c.Height
	a.SizeBytes = int64(len(raw))
	a.StorageKey = uuid.NewString() + ext
	dir := filepath.Dir(assetPath(a))
	if e = os.MkdirAll(dir, 0700); e != nil {
		return a, e
	}
	f, e := os.CreateTemp(dir, ".upload-*")
	if e != nil {
		return a, e
	}
	defer os.Remove(f.Name())
	_, e = f.Write(raw)
	closeErr := f.Close()
	if e != nil {
		return a, e
	}
	if closeErr != nil {
		return a, closeErr
	}
	if e = os.Rename(f.Name(), assetPath(a)); e != nil {
		return a, e
	}
	if e = l.DB.Create(&a).Error; e != nil {
		removeAsset(a)
		return a, e
	}
	return a, nil
}
func (l Library) ReadImage(id uuid.UUID) (k.Asset, []byte, error) {
	var a k.Asset
	if e := l.DB.First(&a, "owner_id=? AND id=?", l.Owner, id).Error; e != nil {
		return a, nil, e
	}
	if !storageName(a.StorageKey) {
		return a, nil, gorm.ErrRecordNotFound
	}
	b, e := os.ReadFile(assetPath(a))
	if errors.Is(e, os.ErrNotExist) {
		e = gorm.ErrRecordNotFound
	}
	return a, b, e
}
func CleanUploads(db *gorm.DB) error {
	dirs, e := os.ReadDir(uploadRoot)
	if os.IsNotExist(e) {
		return nil
	}
	if e != nil {
		return e
	}
	for _, dir := range dirs {
		id, e := uuid.Parse(dir.Name())
		if e != nil || !dir.IsDir() || id.String() != dir.Name() {
			continue
		}
		files, e := os.ReadDir(filepath.Join(uploadRoot, dir.Name()))
		if e != nil {
			return e
		}
		for _, f := range files {
			if !f.Type().IsRegular() || !storageName(f.Name()) {
				continue
			}
			info, e := f.Info()
			if e != nil {
				return e
			}
			if time.Since(info.ModTime()) < 24*time.Hour {
				continue
			}
			var n int64
			if e = db.Model(&k.Asset{}).Where("owner_id=? AND storage_key=?", id, f.Name()).Count(&n).Error; e != nil {
				return e
			}
			if n == 0 {
				removeAsset(k.Asset{OwnerID: id, StorageKey: f.Name()})
			}
		}
	}
	return nil
}
