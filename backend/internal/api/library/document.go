package library

import (
	"go-fiber-starter/internal/api/common"
	"go-fiber-starter/internal/service"
)

func (w DocWrite) input() service.DocWrite {
	return service.DocWrite{Title: w.Title, FolderID: w.FolderID, Content: w.Content, TagNames: w.TagNames}
}
func documentOutput(v service.DocumentView, e error) (*DocumentOutput, error) {
	if e != nil {
		return nil, e
	}
	out := &DocumentOutput{}
	out.Body.Summary = common.Summarize(v)
	out.Body.Content = v.Document.Content
	return out, nil
}
func CreateDocument(l service.Library, in *CreateDocumentInput) (*DocumentOutput, error) {
	return documentOutput(l.CreateDocument(in.Body.input(), in.Body.ParentID))
}
func ReplaceDocument(l service.Library, in *ReplaceDocumentInput) (*DocumentOutput, error) {
	return documentOutput(l.ReplaceDocument(in.ID, in.Body.Version, in.Body.input()))
}
func GetDocument(l service.Library, in *GetDocumentInput) (*DocumentOutput, error) {
	return documentOutput(l.GetDocument(in.ID))
}
func DeleteDocument(l service.Library, in *DeleteInput) (*struct{}, error) {
	return nil, l.DeleteDocument(in.ID, in.Version)
}
func ListDocuments(l service.Library, in *ListDocumentsInput) (*ListDocumentsOutput, error) {
	views, total, e := l.Search(service.Search{Page: in.Page, PageSize: in.PageSize, Q: in.Q, FolderID: in.FolderID, TagIDs: in.TagIDs, Mastery: in.Mastery})
	if e != nil {
		return nil, e
	}
	out := &ListDocumentsOutput{Body: common.Page[SearchHit]{Page: in.Page, PageSize: in.PageSize, Total: total, Items: []SearchHit{}}}
	for _, v := range views {
		out.Body.Items = append(out.Body.Items, SearchHit{common.Summarize(v), v.Snippet})
	}
	return out, nil
}
