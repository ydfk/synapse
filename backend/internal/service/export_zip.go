package service

import (
	"archive/zip"
	"bytes"
	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/text"
	k "go-fiber-starter/internal/model/knowledge"
	"image"
	"io"
	"os"
	"path/filepath"
	"strings"
)

func offlineMarkdown(content string, paths map[string]string) (string, error) {
	raw := []byte(content)
	root := goldmark.DefaultParser().Parse(text.NewReader(raw))
	var out strings.Builder
	cursor := 0
	err := ast.Walk(root, func(node ast.Node, enter bool) (ast.WalkStatus, error) {
		img, ok := node.(*ast.Image)
		if !ok || !enter || img.Reference != nil {
			return ast.WalkContinue, nil
		}
		url := string(img.Destination)
		if !strings.HasPrefix(url, "/api/images/") {
			return ast.WalkContinue, nil
		}
		target, exists := paths[url]
		if !exists {
			return ast.WalkStop, Fail(409, "asset_missing", "图片不属于本文或已丢失")
		}
		pos := img.Pos()
		if pos < cursor || pos >= len(content) {
			return ast.WalkContinue, nil
		}
		index := strings.Index(content[pos:], "]("+url+")")
		if index >= 0 {
			start := pos + index + 2
			out.WriteString(content[cursor:start])
			out.WriteString(target)
			cursor = start + len(url)
		}
		return ast.WalkSkipChildren, nil
	})
	out.WriteString(content[cursor:])
	return out.String(), err
}

type Archive struct{ *os.File }

func (a Archive) Close() error { defer os.Remove(a.Name()); return a.File.Close() }
func (l Library) ExportZIP(doc k.Document) (file Archive, err error) {
	var assets []k.Asset
	if err = l.DB.Where("owner_id=? AND document_id=?", l.Owner, doc.Id).Find(&assets).Error; err != nil {
		return
	}
	paths := map[string]string{}
	for _, a := range assets {
		paths["/api/images/"+a.Id.String()] = "assets/" + a.Id.String() + filepath.Ext(a.StorageKey)
	}
	content, e := offlineMarkdown(doc.Content, paths)
	if e != nil {
		return file, e
	}
	file.File, err = os.CreateTemp("", "synapse-*.zip")
	if err != nil {
		return
	}
	defer func() {
		if err != nil {
			file.Close()
		}
	}()
	z := zip.NewWriter(file)
	w, e := z.Create("document.md")
	if e != nil {
		return file, e
	}
	if _, err = io.WriteString(w, content); err != nil {
		return
	}
	for _, a := range assets {
		_, buf, e := l.ReadImage(a.Id)
		if e != nil || int64(len(buf)) != a.SizeBytes {
			return file, Fail(409, "asset_missing", "附件不可读")
		}
		if _, _, e = image.Decode(bytes.NewReader(buf)); e != nil {
			return file, Fail(409, "asset_missing", "附件损坏")
		}
		w, e = z.Create(paths["/api/images/"+a.Id.String()])
		if e != nil {
			return file, e
		}
		if _, err = w.Write(buf); err != nil {
			return
		}
	}
	if err = z.Close(); err != nil {
		return
	}
	_, err = file.Seek(0, 0)
	return
}
