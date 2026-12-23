package service

import (
	"archive/zip"
	"bytes"
	"image"
	"image/png"
	"io"
	"os"
	"strings"
	"testing"
)

func TestZIP(t *testing.T) {
	t.Chdir(t.TempDir())
	a, _ := libraries(t)
	v, e := a.CreateDocument(DocWrite{Title: "中文", TagNames: []string{}}, nil)
	if e != nil {
		t.Fatal(e)
	}
	var buf bytes.Buffer
	png.Encode(&buf, image.NewRGBA(image.Rect(0, 0, 2, 3)))
	asset, e := a.StoreImage(v.Document.Id, "image/png", &buf)
	if e != nil {
		t.Fatal(e)
	}
	md := "![图片](/api/images/" + asset.Id.String() + ")"
	v.Document.Content = "~~~\n" + md + "\n~~~\n\n" + md
	f, e := a.ExportZIP(v.Document)
	if e != nil {
		t.Fatal(e)
	}
	z, e := zip.OpenReader(f.Name())
	if e != nil {
		t.Fatal(e)
	}
	if len(z.File) != 2 || z.File[1].Name != "assets/"+asset.Id.String()+".png" {
		t.Fatal(z.File)
	}
	reader, _ := z.File[0].Open()
	body, _ := io.ReadAll(reader)
	reader.Close()
	z.Close()
	f.Close()
	if !strings.Contains(string(body), "~~~\n"+md+"\n~~~") || !strings.Contains(string(body), "(assets/") {
		t.Fatal(string(body))
	}
	if _, e = os.Stat(f.Name()); !os.IsNotExist(e) {
		t.Fatal("临时文件残留")
	}
	os.Remove(assetPath(asset))
	if _, e = a.ExportZIP(v.Document); e == nil {
		t.Fatal("缺失附件")
	}
}
