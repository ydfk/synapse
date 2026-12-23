package service

import (
	"bytes"
	"github.com/google/uuid"
	"image"
	"image/png"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestAsset(t *testing.T) {
	t.Chdir(t.TempDir())
	a, b := libraries(t)
	doc, e := a.CreateDocument(DocWrite{Title: "测试", TagNames: []string{}}, nil)
	if e != nil {
		t.Fatal(e)
	}
	id := doc.Document.Id
	var buf bytes.Buffer
	png.Encode(&buf, image.NewRGBA(image.Rect(0, 0, 2, 3)))
	store := func() bool { _, err := a.StoreImage(id, "image/png", bytes.NewReader(buf.Bytes())); return err == nil }
	os.WriteFile("data", nil, 0600)
	if store() {
		t.Fatal("目录不可写")
	}
	os.Remove("data")
	if _, e = a.StoreImage(id, "image/jpeg", bytes.NewReader(buf.Bytes())); e == nil {
		t.Fatal("伪造格式")
	}
	if _, e = a.StoreImage(id, "image/png", bytes.NewReader(buf.Bytes()[:10])); e == nil {
		t.Fatal("坏图")
	}
	if storageName("../x.png") {
		t.Fatal("路径越界")
	}
	asset, e := a.StoreImage(id, "image/png", bytes.NewReader(buf.Bytes()))
	if e != nil {
		t.Fatal(e)
	}
	if _, _, e = b.ReadImage(asset.Id); e == nil {
		t.Fatal("越权")
	}
	dir := filepath.Dir(assetPath(asset))
	orphan := filepath.Join(dir, uuid.NewString()+".jpg")
	os.WriteFile(orphan, nil, 0600)
	past := time.Now().Add(-25 * time.Hour)
	os.Chtimes(orphan, past, past)
	if e = CleanUploads(a.DB); e != nil {
		t.Fatal(e)
	}
	if _, e = os.Stat(orphan); !os.IsNotExist(e) {
		t.Fatal("孤儿文件")
	}
	if e = a.DB.Exec("CREATE TRIGGER broken BEFORE INSERT ON assets BEGIN SELECT RAISE(ABORT,'test'); END").Error; e != nil || store() {
		t.Fatal(e)
	}
	if e = a.DeleteDocument(id, 1); e != nil {
		t.Fatal(e)
	}
	if files, e := os.ReadDir(dir); e != nil || len(files) != 0 {
		t.Fatal(files, e)
	}
}
