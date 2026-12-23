package service

import (
	"github.com/google/uuid"
	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/extension"
	"github.com/yuin/goldmark/text"
	"regexp"
	"strings"
)

type WikiTarget struct{ Kind, Key, Label string }

var wikiPattern = regexp.MustCompile(`\[\[([^\[\]\r\n]+)\]\]`)
var wikiMarkdown = goldmark.New(goldmark.WithExtensions(extension.GFM))

func ParseWiki(source string) []WikiTarget {
	raw := []byte(source)
	root := wikiMarkdown.Parser().Parse(text.NewReader(raw))
	seen := map[[2]string]bool{}
	var out []WikiTarget
	_ = ast.Walk(root, func(n ast.Node, enter bool) (ast.WalkStatus, error) {
		if !enter {
			return ast.WalkContinue, nil
		}
		switch n.(type) {
		case *ast.Link, *ast.Image, *ast.CodeSpan, *ast.RawHTML, *ast.HTMLBlock, *ast.FencedCodeBlock, *ast.CodeBlock:
			return ast.WalkSkipChildren, nil
		}
		node, ok := n.(*ast.Text)
		if !ok {
			return ast.WalkContinue, nil
		}
		parent := node.Parent()
		for parent != nil && parent.Type() == ast.TypeInline {
			parent = parent.Parent()
		}
		switch parent.(type) {
		case *ast.Paragraph, *ast.Heading, *ast.TextBlock:
		default:
			return ast.WalkContinue, nil
		}
		if prev, ok := node.PreviousSibling().(*ast.Text); ok && prev.Segment.Stop == node.Segment.Start {
			return ast.WalkContinue, nil
		}
		stop := node.Segment.Stop
		for sibling := node.NextSibling(); sibling != nil; sibling = sibling.NextSibling() {
			part, ok := sibling.(*ast.Text)
			if !ok || part.Segment.Start != stop {
				break
			}
			stop = part.Segment.Stop
		}
		for _, match := range wikiPattern.FindAllSubmatchIndex(raw[node.Segment.Start:stop], -1) {
			pos := node.Segment.Start + match[0]
			start := pos
			for start > 0 && raw[start-1] == '\\' {
				start--
			}
			if (pos-start)%2 != 0 {
				continue
			}
			label, e := cleanName(source[node.Segment.Start+match[2]:node.Segment.Start+match[3]], 160)
			if e != nil {
				continue
			}
			kind, key := "title", strings.ToLower(label)
			if strings.HasPrefix(key, "id:") {
				id, e := uuid.Parse(key[3:])
				if e != nil || id.String() != key[3:] {
					continue
				}
				kind, key = "id", id.String()
			}
			tuple := [2]string{kind, key}
			if !seen[tuple] {
				seen[tuple] = true
				out = append(out, WikiTarget{kind, key, label})
			}
		}
		return ast.WalkContinue, nil
	})
	return out
}
